package com.nexora.browser.data.catalogremote

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

/**
 * The full staging pipeline over synthetic signed releases: sequence
 * rules, activation, rollback (and rollback-undo), fail-closed
 * rejection, removal-bearing handling, and checkNow.
 */
class CatalogStagingTest {

    @get:Rule
    val directory = TemporaryFolder()

    private fun store(name: String = "catalog-remote"): CatalogStore =
        CatalogStore(File(directory.root, name))

    private val bundledBaseline = CatalogBaseline("2026.12.02.1", 4, "bundled")

    private fun stage(
        store: CatalogStore,
        release: CatalogTestSupport.SyntheticRelease,
        baseline: CatalogBaseline,
    ): StageResult = CatalogStaging.stageCatalogUpdate(
        release.source(), release.releaseId, baseline, store, release.slots,
    )

    @Test
    fun unifiedReleaseActivatesAndResolves() {
        val store = store()
        val release = CatalogTestSupport.buildRelease(sequence = 5)
        val result = stage(store, release, bundledBaseline)
        assertTrue("got $result", result is StageResult.Activated)
        val resolved = StoredCatalogResolver.resolveStoredCatalog(store, release.slots)
        assertEquals(release.releaseId, resolved?.snapshot?.releaseId)
        assertEquals("current", resolved?.via)
    }

    @Test
    fun legacyReleaseActivates() {
        val store = store()
        val release = CatalogTestSupport.buildRelease(sequence = 5, unified = false)
        val result = stage(store, release, bundledBaseline)
        assertTrue("got $result", result is StageResult.Activated)
        val resolved = StoredCatalogResolver.resolveStoredCatalog(store, release.slots)
        assertEquals(release.releaseId, resolved?.snapshot?.releaseId)
        assertEquals(null, resolved?.snapshot?.artifacts?.get("uaCatalog"))
    }

    @Test
    fun sequenceRulesAreExact() {
        assertEquals(6L, CatalogStaging.expectedCandidateSequence("ordinary", 5))
        assertEquals(100L, CatalogStaging.expectedCandidateSequence("removal-bearing", 5))
        assertEquals(100L, CatalogStaging.expectedCandidateSequence("removal-bearing", 99))
        assertEquals(200L, CatalogStaging.expectedCandidateSequence("removal-bearing", 100))
        assertEquals(200L, CatalogStaging.expectedCandidateSequence("removal-bearing", 150))
    }

    @Test
    fun wrongSequenceIsRejected() {
        val store = store()
        val release = CatalogTestSupport.buildRelease(sequence = 7)
        val result = stage(store, release, bundledBaseline)
        assertTrue(result is StageResult.Rejected)
        assertEquals(null, store.readPointer())
    }

    @Test
    fun badSignatureIsRejected() {
        val store = store()
        val release = CatalogTestSupport.buildRelease(sequence = 5)
        val assets = release.assets.toMutableMap()
        val sig = assets.getValue("catalog-manifest.sig").copyOf()
        sig[sig.size / 2] = (sig[sig.size / 2] + 1).toByte()
        assets["catalog-manifest.sig"] = sig
        val result = CatalogStaging.stageCatalogUpdate(
            MapAssetSource(assets), release.releaseId, bundledBaseline, store, release.slots,
        )
        assertTrue(result is StageResult.Rejected)
        assertEquals(null, store.readPointer())
    }

    @Test
    fun untrustedKeyIsRejected() {
        val store = store()
        val release = CatalogTestSupport.buildRelease(sequence = 5)
        val otherSlots = CatalogTestSupport.slotsFor(CatalogTestSupport.generateKeyPair())
        val result = CatalogStaging.stageCatalogUpdate(
            release.source(), release.releaseId, bundledBaseline, store, otherSlots,
        )
        assertTrue(result is StageResult.Rejected)
    }

    @Test
    fun failedUpdateNeverReplacesActiveCatalog() {
        val store = store()
        val keyPair = CatalogTestSupport.generateKeyPair()
        val seq5 = CatalogTestSupport.buildRelease(
            releaseId = "2027.01.01.1", sequence = 5, keyPair = keyPair,
        )
        assertTrue(stage(store, seq5, bundledBaseline) is StageResult.Activated)
        val remoteBaseline = CatalogBaseline(seq5.releaseId, 5, "remote")

        // A candidate whose artifact was tampered with after signing.
        val seq6 = CatalogTestSupport.buildRelease(
            releaseId = "2027.01.02.1", sequence = 6, keyPair = keyPair,
        )
        val tampered = seq6.assets.toMutableMap()
        val devices = tampered.getValue("devices.json").copyOf()
        devices[devices.size / 2] = (devices[devices.size / 2] + 1).toByte()
        tampered["devices.json"] = devices
        val result = CatalogStaging.stageCatalogUpdate(
            MapAssetSource(tampered), seq6.releaseId, remoteBaseline, store, seq6.slots,
        )
        assertTrue("got $result", result is StageResult.Rejected)

        // Active catalog and pointer are exactly as before.
        val pointer = store.readPointer()
        assertEquals(seq5.releaseId, pointer?.activeReleaseId)
        assertEquals(5L, pointer?.releaseSequence)
        val resolved = StoredCatalogResolver.resolveStoredCatalog(store, seq5.slots)
        assertEquals(seq5.releaseId, resolved?.snapshot?.releaseId)
        // The failed candidate left no snapshot behind.
        assertTrue(!store.listSnapshotIds().contains(seq6.releaseId))
    }

    @Test
    fun activationThenRollbackThenRollbackAgain() {
        val store = store()
        val keyPair = CatalogTestSupport.generateKeyPair()
        val seq5 = CatalogTestSupport.buildRelease(
            releaseId = "2027.01.01.1", sequence = 5, keyPair = keyPair,
        )
        val seq6 = CatalogTestSupport.buildRelease(
            releaseId = "2027.01.02.1", sequence = 6, keyPair = keyPair,
        )
        assertTrue(stage(store, seq5, bundledBaseline) is StageResult.Activated)
        assertTrue(
            stage(store, seq6, CatalogBaseline(seq5.releaseId, 5, "remote")) is StageResult.Activated
        )
        assertEquals(seq5.releaseId, store.readPointer()?.previousReleaseId)

        val first = CatalogStaging.rollBackCatalog(store, seq5.slots)
        assertTrue("got $first", first is RollbackResult.RolledBack)
        assertEquals(seq5.releaseId, (first as RollbackResult.RolledBack).releaseId)
        var resolved = StoredCatalogResolver.resolveStoredCatalog(store, seq5.slots)
        assertEquals(seq5.releaseId, resolved?.snapshot?.releaseId)
        assertEquals(seq6.releaseId, store.readPointer()?.previousReleaseId)

        // A second rollback undoes the first.
        val second = CatalogStaging.rollBackCatalog(store, seq5.slots)
        assertTrue(second is RollbackResult.RolledBack)
        assertEquals(seq6.releaseId, (second as RollbackResult.RolledBack).releaseId)
        resolved = StoredCatalogResolver.resolveStoredCatalog(store, seq5.slots)
        assertEquals(seq6.releaseId, resolved?.snapshot?.releaseId)
    }

    @Test
    fun rollbackWithoutPreviousIsUnavailable() {
        val store = store()
        assertTrue(CatalogStaging.rollBackCatalog(store) is RollbackResult.Unavailable)
    }

    @Test
    fun removalBearingRequiresConfirmationAndStoresNothing() {
        val store = store()
        val keyPair = CatalogTestSupport.generateKeyPair()
        val seq5 = CatalogTestSupport.buildRelease(
            releaseId = "2027.01.01.1", sequence = 5, keyPair = keyPair,
        )
        assertTrue(stage(store, seq5, bundledBaseline) is StageResult.Activated)

        val removal = CatalogTestSupport.buildRelease(
            releaseId = "2027.02.01.1", sequence = 100, releaseType = "removal-bearing",
            keyPair = keyPair, removedDevices = listOf("galaxy-s24"),
        )
        val result = stage(store, removal, CatalogBaseline(seq5.releaseId, 5, "remote"))
        assertTrue("got $result", result is StageResult.ConfirmationRequired)
        val confirmation = result as StageResult.ConfirmationRequired
        assertEquals(listOf("galaxy-s24"), confirmation.breakingChanges?.removedDevices)
        // Nothing stored, active untouched.
        assertTrue(!store.listSnapshotIds().contains(removal.releaseId))
        assertEquals(seq5.releaseId, store.readPointer()?.activeReleaseId)
    }

    @Test
    fun removalBearingAtWrongSequenceIsRejected() {
        val store = store()
        val removal = CatalogTestSupport.buildRelease(
            releaseId = "2027.02.01.1", sequence = 101, releaseType = "removal-bearing",
            removedDevices = listOf("galaxy-s24"),
        )
        val result = stage(store, removal, CatalogBaseline("2027.01.01.1", 5, "remote"))
        assertTrue(result is StageResult.Rejected)
    }

    @Test
    fun shapeMismatchBetweenOfferAndManifestIsRejected() {
        val store = store()
        // Manifest lists uaCatalog, but the offered asset set lacks it.
        val release = CatalogTestSupport.buildRelease(sequence = 5, unified = true)
        val assets = release.assets.toMutableMap()
        assets.remove("unified-catalog.json")
        val result = CatalogStaging.stageCatalogUpdate(
            MapAssetSource(assets), release.releaseId, bundledBaseline, store, release.slots,
        )
        assertTrue(result is StageResult.Rejected)
    }

    @Test
    fun unexpectedExtraAssetIsRejected() {
        val store = store()
        val release = CatalogTestSupport.buildRelease(sequence = 5)
        val assets = release.assets.toMutableMap()
        assets["release-report.json"] = "{}".toByteArray()
        val result = CatalogStaging.stageCatalogUpdate(
            MapAssetSource(assets), release.releaseId, bundledBaseline, store, release.slots,
        )
        assertTrue(result is StageResult.Rejected)
    }

    @Test
    fun checkNowStagesDiscoversAndReportsCurrent() {
        val store = store()
        val keyPair = CatalogTestSupport.generateKeyPair()
        val release = CatalogTestSupport.buildRelease(sequence = 5, keyPair = keyPair)
        val assetBytes = release.assets
        val fetcher = object : CatalogHttpFetcher {
            override fun fetch(url: String, accept: String, maxBytes: Int): CatalogHttpResponse {
                if (url == CatalogDiscovery.RELEASES_ENDPOINT) {
                    val names = assetBytes.keys.joinToString(",") { name ->
                        "{\"name\":\"$name\",\"size\":${assetBytes.getValue(name).size}," +
                            "\"browser_download_url\":\"https://github.com/dl/$name\"}"
                    }
                    val json = "{\"tag_name\":\"catalog-${release.releaseId}\",\"draft\":false," +
                        "\"prerelease\":false,\"assets\":[$names]}"
                    return CatalogHttpResponse(200, url, json.toByteArray(Charsets.UTF_8))
                }
                val name = url.substringAfterLast('/')
                val bytes = assetBytes[name] ?: return CatalogHttpResponse(404, url, ByteArray(0))
                return CatalogHttpResponse(200, url, bytes)
            }
        }
        val checker = CatalogUpdateChecker(
            store = store,
            slots = release.slots,
            fetcher = fetcher,
            bundledBaseline = bundledBaseline,
        )
        val first = checker.checkNow()
        assertTrue("got $first", first is CatalogCheckStatus.Staged)
        assertTrue((first as CatalogCheckStatus.Staged).result is StageResult.Activated)

        val second = checker.checkNow()
        assertTrue("got $second", second is CatalogCheckStatus.Current)
        assertEquals(release.releaseId, (second as CatalogCheckStatus.Current).releaseId)
    }

    @Test
    fun checkNowWithNoOfferReportsNone() {
        val store = store()
        val fetcher = object : CatalogHttpFetcher {
            override fun fetch(url: String, accept: String, maxBytes: Int): CatalogHttpResponse =
                CatalogHttpResponse(404, url, ByteArray(0))
        }
        val checker = CatalogUpdateChecker(
            store = store,
            fetcher = fetcher,
            bundledBaseline = bundledBaseline,
        )
        val status = checker.checkNow()
        assertTrue(status is CatalogCheckStatus.None)
    }
}
