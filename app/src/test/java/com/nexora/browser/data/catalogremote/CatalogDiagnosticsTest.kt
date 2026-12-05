package com.nexora.browser.data.catalogremote

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

/**
 * The diagnostic export (ChatGPT Item A ruling, 2026-12-05): the
 * catalog-remote module persists a sanitized record of its last
 * check inside its own storage, and a manually triggered export
 * renders that record — plus device/app metadata — as a JSON report
 * for the native share sheet. Diagnostics are observational only:
 * they must never overwrite the last-known-good verification
 * summary, never carry secrets or personal data, never fault the
 * check they describe, and never alter activation or rollback.
 */
class CatalogDiagnosticsTest {

    @get:Rule
    val directory = TemporaryFolder()

    private fun root(name: String = "catalog-remote") = File(directory.root, name)

    /** Serves one GitHub "latest release" document plus its assets. */
    private class FakeGitHubFetcher(
        private val releaseId: String,
        private val assets: Map<String, ByteArray>,
    ) : CatalogHttpFetcher {
        override fun fetch(url: String, accept: String, maxBytes: Int): CatalogHttpResponse {
            if (url == CatalogDiscovery.RELEASES_ENDPOINT) {
                val entries = assets.entries.joinToString(",") { (name, bytes) ->
                    "{\"name\":\"$name\",\"size\":${bytes.size}," +
                        "\"browser_download_url\":\"https://github.com/dl/$name\"}"
                }
                val json = "{\"tag_name\":\"catalog-$releaseId\",\"draft\":false," +
                    "\"prerelease\":false,\"assets\":[$entries]}"
                return CatalogHttpResponse(200, url, json.toByteArray(Charsets.UTF_8))
            }
            val name = url.substringAfterLast('/')
            val bytes = assets[name] ?: return CatalogHttpResponse(404, url, ByteArray(0))
            return CatalogHttpResponse(200, url, bytes)
        }
    }

    private fun core(
        store: CatalogStore,
        diagnostics: CatalogDiagnosticsStore,
        fetcher: CatalogHttpFetcher,
        slots: List<CatalogKeySlot> = CatalogKeys.PUBLIC_KEY_SLOTS,
        atMs: Long,
    ) = CatalogRemoteSyncCore(
        store = store,
        slots = slots,
        fetcher = fetcher,
        diagnosticsStore = diagnostics,
        clock = { atMs },
    )

    @Test
    fun successfulCheckPersistsStatusAndReloads() {
        val root = root()
        val store = CatalogStore(root)
        val diagnostics = CatalogDiagnosticsStore(root)
        val at = 1_700_000_000_000L
        val status = core(
            store, diagnostics,
            FakeGitHubFetcher(
                CatalogTestSupport.SEQ5_RELEASE_ID, CatalogTestSupport.seq5Assets(),
            ),
            atMs = at,
        ).runOnce()
        assertTrue("got $status", status is CatalogCheckStatus.Staged)

        // A fresh store instance over the same directory simulates a
        // process restart: the record must come back from disk.
        val state = CatalogDiagnosticsStore(root).load()
        assertNotNull(state)
        val attempt = state!!.lastCheck
        assertNotNull(attempt)
        assertEquals(at, attempt!!.atEpochMs)
        assertEquals("updated", attempt.outcome)
        assertEquals(200, attempt.httpStatus)
        assertNull(attempt.networkFailure)
        assertEquals("verified", attempt.signatureVerification)
        assertNull(attempt.reason)
        assertEquals(CatalogTestSupport.SEQ5_RELEASE_ID, attempt.offeredReleaseId)

        val verified = state.lastVerified
        assertNotNull(verified)
        assertEquals(CatalogTestSupport.SEQ5_RELEASE_ID, verified!!.releaseId)
        assertEquals(5L, verified.releaseSequence)
        assertEquals(1L, verified.datasetSchemaVersion)
        assertEquals(CatalogTestSupport.SEQ5_DATASET_CHECKSUM, verified.datasetChecksum)
        assertEquals(15L, verified.verifiedTemplates)
        assertEquals(7L, verified.candidateTemplates)
        assertEquals(2L, verified.deferredTemplates)

        assertEquals(CatalogTestSupport.SEQ5_RELEASE_ID, state.active.releaseId)
        assertEquals(5L, state.active.releaseSequence)
        assertEquals("remote", state.active.source)
        assertEquals("verified", state.active.integrity)
        assertEquals("current", state.active.via)
    }

    @Test
    fun networkFailureIsRecordedSanitized() {
        val root = root()
        val store = CatalogStore(root)
        val diagnostics = CatalogDiagnosticsStore(root)
        val failing = object : CatalogHttpFetcher {
            override fun fetch(url: String, accept: String, maxBytes: Int): CatalogHttpResponse {
                throw RuntimeException("simulated network failure")
            }
        }
        val status = core(store, diagnostics, failing, atMs = 42L).runOnce()
        assertTrue("got $status", status is CatalogCheckStatus.None)

        val state = diagnostics.load()
        assertNotNull(state)
        val attempt = state!!.lastCheck!!
        assertEquals(42L, attempt.atEpochMs)
        assertEquals("no_release_offered", attempt.outcome)
        assertNull(attempt.httpStatus)
        // Only the exception's class name is recorded — never its
        // message, which may carry URLs or other detail.
        assertEquals("RuntimeException", attempt.networkFailure)
        assertEquals("discovery request failed", attempt.reason)
        assertNull(state.lastVerified)
        // Nothing was ever stored: the active catalog is the bundled
        // baseline, with no stored snapshot to verify.
        assertEquals("2026.12.02.1", state.active.releaseId)
        assertEquals(4L, state.active.releaseSequence)
        assertEquals("bundled", state.active.source)
        assertEquals("not_stored", state.active.integrity)
    }

    @Test
    fun httpErrorStatusIsRecorded() {
        val root = root()
        val store = CatalogStore(root)
        val diagnostics = CatalogDiagnosticsStore(root)
        val forbidden = object : CatalogHttpFetcher {
            override fun fetch(url: String, accept: String, maxBytes: Int): CatalogHttpResponse =
                CatalogHttpResponse(403, url, ByteArray(0))
        }
        core(store, diagnostics, forbidden, atMs = 7L).runOnce()

        val attempt = diagnostics.load()!!.lastCheck!!
        assertEquals("no_release_offered", attempt.outcome)
        assertEquals(403, attempt.httpStatus)
        assertNull(attempt.networkFailure)
        assertEquals("unexpected HTTP status 403", attempt.reason)
        assertEquals("not_attempted", attempt.signatureVerification)
    }

    @Test
    fun signatureRejectionIsRecorded() {
        val root = root()
        val store = CatalogStore(root)
        val diagnostics = CatalogDiagnosticsStore(root)
        val keyPair = CatalogTestSupport.generateKeyPair()
        val release = CatalogTestSupport.buildRelease(
            releaseId = "2026.12.05.2", sequence = 5, keyPair = keyPair,
        )
        val tampered = LinkedHashMap(release.assets)
        val sig = tampered.getValue("catalog-manifest.sig").copyOf()
        sig[sig.size - 1] = (sig[sig.size - 1] + 1).toByte()
        tampered["catalog-manifest.sig"] = sig

        val status = core(
            store, diagnostics,
            FakeGitHubFetcher(release.releaseId, tampered),
            slots = release.slots,
            atMs = 99L,
        ).runOnce()
        assertTrue("got $status", status is CatalogCheckStatus.Staged)
        assertTrue(
            "got ${(status as CatalogCheckStatus.Staged).result}",
            status.result is StageResult.Rejected,
        )

        val state = diagnostics.load()!!
        val attempt = state.lastCheck!!
        assertEquals("rejected", attempt.outcome)
        assertEquals("failed", attempt.signatureVerification)
        assertTrue(
            "reason was ${attempt.reason}",
            attempt.reason!!.startsWith("signature verification failed"),
        )
        assertNull(state.lastVerified)
        assertEquals("bundled", state.active.source)
    }

    @Test
    fun failedCheckPreservesLastKnownGood() {
        val root = root()
        val store = CatalogStore(root)
        val diagnostics = CatalogDiagnosticsStore(root)
        val t1 = 1_700_000_000_000L
        val t2 = t1 + 60_000L

        // Phase 1: the real seq-5 package activates through the hook.
        core(
            store, diagnostics,
            FakeGitHubFetcher(
                CatalogTestSupport.SEQ5_RELEASE_ID, CatalogTestSupport.seq5Assets(),
            ),
            atMs = t1,
        ).runOnce()
        val pointerBytesBefore = File(root, "pointer.json").readBytes()
        val snapshotBefore = store.readSnapshotFiles(
            CatalogTestSupport.SEQ5_RELEASE_ID, CatalogStore.FILE_NAMES,
        )!!

        // Phase 2: a validly signed seq-6 candidate with one artifact
        // byte flipped after signing — integrity rejection.
        val keyPair = CatalogTestSupport.generateKeyPair()
        val release = CatalogTestSupport.buildRelease(
            releaseId = "2026.12.06.1", sequence = 6, keyPair = keyPair,
        )
        val tampered = LinkedHashMap(release.assets)
        val devices = tampered.getValue("devices.json").copyOf()
        devices[devices.size / 2] = (devices[devices.size / 2] + 1).toByte()
        tampered["devices.json"] = devices
        val status = core(
            store, diagnostics,
            FakeGitHubFetcher(release.releaseId, tampered),
            // Both slot sets: the candidate verifies against its own
            // key, and the stored seq-5 snapshot must still re-verify
            // against the production key during diagnostics recording.
            slots = CatalogKeys.PUBLIC_KEY_SLOTS + release.slots,
            atMs = t2,
        ).runOnce()
        assertTrue("got $status", status is CatalogCheckStatus.Staged)
        assertTrue(
            "got ${(status as CatalogCheckStatus.Staged).result}",
            status.result is StageResult.Rejected,
        )

        val state = diagnostics.load()!!
        // The failed attempt is recorded as the last attempt…
        assertEquals(t2, state.lastCheck!!.atEpochMs)
        assertEquals("rejected", state.lastCheck!!.outcome)
        // …but the last-known-good summary is the phase-1 one,
        // untouched, including its original timestamp.
        val verified = state.lastVerified!!
        assertEquals(t1, verified.atEpochMs)
        assertEquals(CatalogTestSupport.SEQ5_RELEASE_ID, verified.releaseId)
        assertEquals(CatalogTestSupport.SEQ5_DATASET_CHECKSUM, verified.datasetChecksum)
        // And the stored catalog itself is byte-identical.
        assertEquals(CatalogTestSupport.SEQ5_RELEASE_ID, state.active.releaseId)
        assertEquals("verified", state.active.integrity)
        assertTrue(
            File(root, "pointer.json").readBytes().contentEquals(pointerBytesBefore),
        )
        val snapshotAfter = store.readSnapshotFiles(
            CatalogTestSupport.SEQ5_RELEASE_ID, CatalogStore.FILE_NAMES,
        )!!
        for ((name, bytes) in snapshotBefore) {
            assertTrue("active $name changed", snapshotAfter.getValue(name).contentEquals(bytes))
        }
    }

    @Test
    fun diagnosticsDoNotAlterActivationOrRollback() {
        val root = root()
        val store = CatalogStore(root)
        val diagnostics = CatalogDiagnosticsStore(root)
        val keyPair = CatalogTestSupport.generateKeyPair()
        val slots = CatalogTestSupport.slotsFor(keyPair)

        val first = CatalogTestSupport.buildRelease(
            releaseId = "2026.12.05.2", sequence = 5, keyPair = keyPair,
        )
        core(
            store, diagnostics,
            FakeGitHubFetcher(first.releaseId, first.assets),
            slots = slots, atMs = 1L,
        ).runOnce()
        val second = CatalogTestSupport.buildRelease(
            releaseId = "2026.12.06.1", sequence = 6, keyPair = keyPair,
        )
        core(
            store, diagnostics,
            FakeGitHubFetcher(second.releaseId, second.assets),
            slots = slots, atMs = 2L,
        ).runOnce()

        assertEquals(second.releaseId, store.readPointer()!!.activeReleaseId)
        assertEquals(first.releaseId, store.readPointer()!!.previousReleaseId)
        assertEquals(second.releaseId, diagnostics.load()!!.active.releaseId)
        // The diagnostics record lives beside the pointer, never
        // inside a snapshot, and snapshot bookkeeping is unaffected.
        assertTrue(File(root, "diagnostics.json").isFile)
        assertEquals(
            setOf(first.releaseId, second.releaseId),
            store.listSnapshotIds().toSet(),
        )
        // Rollback still works exactly as before.
        val rolled = CatalogStaging.rollBackCatalog(store, slots)
        assertTrue("got $rolled", rolled is RollbackResult.RolledBack)
        assertEquals(first.releaseId, store.readPointer()!!.activeReleaseId)
    }

    @Test
    fun diagnosticsWriteFailureCannotBreakTheCheck() {
        // The diagnostics store is rooted at a path that is a regular
        // file: every diagnostics write fails, and the check itself
        // must still run to completion and activate the catalog.
        val blocker = File(directory.root, "blocker")
        blocker.writeText("not a directory")
        val store = CatalogStore(root())
        val diagnostics = CatalogDiagnosticsStore(blocker)
        val status = core(
            store, diagnostics,
            FakeGitHubFetcher(
                CatalogTestSupport.SEQ5_RELEASE_ID, CatalogTestSupport.seq5Assets(),
            ),
            atMs = 5L,
        ).runOnce()
        assertTrue("got $status", status is CatalogCheckStatus.Staged)
        assertTrue(
            "got ${(status as CatalogCheckStatus.Staged).result}",
            status.result is StageResult.Activated,
        )
        assertEquals(
            CatalogTestSupport.SEQ5_RELEASE_ID, store.readPointer()!!.activeReleaseId,
        )
        assertNull(diagnostics.load())
    }

    @Test
    fun corruptDiagnosticsFileLoadsAsNoRecord() {
        val root = root()
        root.mkdirs()
        File(root, "diagnostics.json").writeBytes(byteArrayOf(0x7B, 0x00, -1, 0x41))
        assertNull(CatalogDiagnosticsStore(root).load())
    }

    private fun sampleState(): CatalogDiagnosticsState = CatalogDiagnosticsState(
        lastCheck = CatalogAttemptRecord(
            atEpochMs = 1_700_000_000_000L,
            outcome = "updated",
            httpStatus = 200,
            networkFailure = null,
            signatureVerification = "verified",
            reason = null,
            offeredReleaseId = "2026.12.05.1",
        ),
        lastVerified = CatalogVerifiedSummary(
            atEpochMs = 1_700_000_000_000L,
            releaseId = "2026.12.05.1",
            releaseSequence = 5L,
            signingStatus = "signed",
            datasetSchemaVersion = 1L,
            datasetChecksum = CatalogTestSupport.SEQ5_DATASET_CHECKSUM,
            verifiedTemplates = 15L,
            candidateTemplates = 7L,
            deferredTemplates = 2L,
        ),
        active = CatalogActiveState(
            releaseId = "2026.12.05.1",
            releaseSequence = 5L,
            source = "remote",
            integrity = "verified",
            via = "current",
        ),
    )

    private fun sampleReport(state: CatalogDiagnosticsState?): String =
        CatalogDiagnosticsReport.build(
            state = state,
            device = CatalogDeviceInfo("TestMaker", "Test Model 1", "14", 34),
            app = CatalogAppInfo("0.4.0-alpha30", 34L, "a".repeat(64)),
            catalogSource = CatalogSource.KIND,
            generatedAtEpochMs = 1_700_000_100_000L,
        )

    @Test
    fun exportReportContainsAllRequiredFields() {
        val parsed = JsonParser.parseStrict(sampleReport(sampleState())).asObjectOrNull()!!
        assertEquals("nexora-catalog-diagnostics", parsed["report"].asStringOrNull())
        assertEquals(1L, parsed["reportVersion"].asNumberOrNull()!!.longValue())
        assertEquals(1_700_000_100_000L, parsed["generatedAtEpochMs"].asNumberOrNull()!!.longValue())

        val device = parsed["device"].asObjectOrNull()!!
        assertEquals("TestMaker", device["manufacturer"].asStringOrNull())
        assertEquals("Test Model 1", device["model"].asStringOrNull())
        assertEquals("14", device["androidVersion"].asStringOrNull())
        assertEquals(34L, device["apiLevel"].asNumberOrNull()!!.longValue())

        val app = parsed["app"].asObjectOrNull()!!
        assertEquals("0.4.0-alpha30", app["versionName"].asStringOrNull())
        assertEquals(34L, app["versionCode"].asNumberOrNull()!!.longValue())
        assertEquals("a".repeat(64), app["baseApkSha256"].asStringOrNull())

        assertEquals("production", parsed["catalogSource"].asStringOrNull())

        val catalog = parsed["catalog"].asObjectOrNull()!!
        val lastCheck = catalog["lastCheck"].asObjectOrNull()!!
        assertEquals("updated", lastCheck["outcome"].asStringOrNull())
        assertEquals(200L, lastCheck["httpStatus"].asNumberOrNull()!!.longValue())
        assertEquals("verified", lastCheck["signatureVerification"].asStringOrNull())
        assertEquals("2026.12.05.1", lastCheck["offeredReleaseId"].asStringOrNull())
        val lastVerified = catalog["lastVerified"].asObjectOrNull()!!
        assertEquals("2026.12.05.1", lastVerified["releaseId"].asStringOrNull())
        assertEquals(5L, lastVerified["releaseSequence"].asNumberOrNull()!!.longValue())
        assertEquals(
            CatalogTestSupport.SEQ5_DATASET_CHECKSUM,
            lastVerified["datasetChecksum"].asStringOrNull(),
        )
        assertEquals(15L, lastVerified["verifiedTemplates"].asNumberOrNull()!!.longValue())
        assertEquals(7L, lastVerified["candidateTemplates"].asNumberOrNull()!!.longValue())
        assertEquals(2L, lastVerified["deferredTemplates"].asNumberOrNull()!!.longValue())
        val active = catalog["active"].asObjectOrNull()!!
        assertEquals("2026.12.05.1", active["releaseId"].asStringOrNull())
        assertEquals("verified", active["integrity"].asStringOrNull())

        // Honesty: no on-device tamper test has been performed, and
        // preservation was inspected manually — the report must say
        // exactly that, never claim automated verification.
        val onDevice = parsed["onDeviceVerification"].asObjectOrNull()!!
        assertEquals("not_run", onDevice["tamperTest"].asStringOrNull())
        assertEquals(
            "manual_inspection_only", onDevice["snapshotPreservation"].asStringOrNull(),
        )
    }

    @Test
    fun exportReportWithoutAnyCheckIsHonest() {
        val parsed = JsonParser.parseStrict(sampleReport(null)).asObjectOrNull()!!
        val catalog = parsed["catalog"].asObjectOrNull()!!
        assertEquals(JsonNull, catalog["lastCheck"])
        assertEquals(JsonNull, catalog["lastVerified"])
        val active = catalog["active"].asObjectOrNull()!!
        assertEquals(JsonNull, active["releaseId"])
        assertEquals("none", active["source"].asStringOrNull())
        val onDevice = parsed["onDeviceVerification"].asObjectOrNull()!!
        assertEquals("not_run", onDevice["tamperTest"].asStringOrNull())
    }

    @Test
    fun exportReportExcludesSecretsAndPersonalData() {
        val text = sampleReport(sampleState())
        val allowedKeys = setOf(
            "report", "reportVersion", "generatedAtEpochMs",
            "device", "manufacturer", "model", "androidVersion", "apiLevel",
            "app", "versionName", "versionCode", "baseApkSha256",
            "catalogSource", "catalog", "lastCheck", "lastVerified", "active",
            "atEpochMs", "outcome", "httpStatus", "networkFailure",
            "signatureVerification", "reason", "offeredReleaseId",
            "releaseId", "releaseSequence", "signingStatus",
            "datasetSchemaVersion", "datasetChecksum",
            "verifiedTemplates", "candidateTemplates", "deferredTemplates",
            "source", "integrity", "via",
            "onDeviceVerification", "tamperTest", "snapshotPreservation",
        )
        val seen = HashSet<String>()
        fun walk(value: JsonValue) {
            when (value) {
                is JsonObject -> {
                    seen.addAll(value.entries.keys)
                    value.entries.values.forEach(::walk)
                }
                is JsonArray -> value.items.forEach(::walk)
                else -> Unit
            }
        }
        walk(JsonParser.parseStrict(text))
        assertTrue("unexpected keys: ${seen - allowedKeys}", seen.all { it in allowedKeys })

        val lower = text.lowercase()
        for (forbidden in listOf(
            "authorization", "bearer", "password", "secret", "jwt",
            "android_id", "serial", "settings.json", "profile", "cookie",
            "exception", "stacktrace",
        )) {
            assertFalse("report leaks \"$forbidden\"", lower.contains(forbidden))
        }
    }

    @Test
    fun catalogSourceIsProductionAndDrivesDiscoveryEndpoint() {
        // The compile-time source configuration: production builds
        // report production, and discovery reads its endpoint from
        // the same single definition.
        assertEquals("production", CatalogSource.KIND)
        assertEquals("parkerlovealex/NEXORA", CatalogSource.REPOSITORY)
        assertEquals(CatalogSource.releasesLatestEndpoint, CatalogDiscovery.RELEASES_ENDPOINT)
        assertTrue(CatalogDiscovery.RELEASES_ENDPOINT.contains(CatalogSource.REPOSITORY))
    }
}
