package com.nexora.browser.data.catalogremote

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

/**
 * Ground truth: the REAL signed catalog release 2026.12.05.1
 * (sequence 5), copied byte-for-byte from the release candidate into
 * the test fixtures. The module must verify it end to end with the
 * compiled-in trusted key — and must reject one-byte tampers.
 */
class GroundTruthPackageTest {

    @get:Rule
    val directory = TemporaryFolder()

    private val assets get() = CatalogTestSupport.seq5Assets()

    @Test
    fun fixtureManifestIsTheRealSignedManifest() {
        assertEquals(
            "993cc457c6791e3f1034bd388799f203086d54aac8182a2a76d89aea46722f9d",
            sha256Hex(assets.getValue("catalog-manifest.json")),
        )
    }

    @Test
    fun manifestBytesAreTheirOwnCanonicalForm() {
        val manifestBytes = assets.getValue("catalog-manifest.json")
        val parsed = JsonParser.parseStrict(String(manifestBytes, Charsets.UTF_8))
        assertTrue(CanonicalJson.canonicalizeToUtf8(parsed).contentEquals(manifestBytes))
    }

    @Test
    fun realManifestVerifiesAgainstTrustedKey() {
        val result = SignedManifestVerifier.verifySignedCatalogManifest(
            assets.getValue("catalog-manifest.json"),
            assets.getValue("catalog-manifest.sig"),
        )
        if (result !is ManifestVerification.Ok) {
            fail("expected Ok, got ${(result as ManifestVerification.Failed).error}")
        }
        val ok = result as ManifestVerification.Ok
        assertEquals("nexora-catalog-1", ok.keyId)
        assertEquals(1, ok.slot)
        assertEquals("ordinary", ok.releaseType)
        assertEquals(
            CatalogTestSupport.SEQ5_RELEASE_ID,
            ok.manifest["catalogReleaseId"].asStringOrNull(),
        )
        assertEquals(5L, ok.manifest["releaseSequence"].asNumberOrNull()?.longValue())
    }

    @Test
    fun realPackageValidatesAsSnapshot() {
        val result = SnapshotValidator.validateCatalogSnapshot(CatalogTestSupport.seq5RoleFiles())
        if (result !is SnapshotValidation.Ok) {
            fail("expected Ok, got ${(result as SnapshotValidation.Failed).error}")
        }
        val snapshot = (result as SnapshotValidation.Ok).snapshot
        assertEquals(CatalogTestSupport.SEQ5_RELEASE_ID, snapshot.releaseId)
        assertEquals(5L, snapshot.releaseSequence)
        assertEquals("signed", snapshot.signingStatus)
        val ua = snapshot.artifacts["uaCatalog"]
        assertTrue(ua != null)
        assertEquals(CatalogTestSupport.SEQ5_DATASET_CHECKSUM, ua!!.datasetChecksum)
        assertEquals(15L, ua.verifiedTemplates)
        assertEquals(7L, ua.candidateTemplates)
        assertEquals(2L, ua.deferredTemplates)
    }

    @Test
    fun datasetChecksumRecomputesFromCoveredContent() {
        val unified = JsonParser.parseStrict(
            String(assets.getValue("unified-catalog.json"), Charsets.UTF_8)
        ) as JsonObject
        val dataset = unified["dataset"] as JsonObject
        val covered = JsonObject(
            linkedMapOf(
                "catalog_version" to dataset["catalog_version"]!!,
                "schema_version" to dataset["schema_version"]!!,
                "generated_from" to dataset["generated_from"]!!,
                "verified_template_count" to dataset["verified_template_count"]!!,
                "candidate_count" to dataset["candidate_count"]!!,
                "deferred_template_count" to dataset["deferred_template_count"]!!,
                "total_known_combinations" to dataset["total_known_combinations"]!!,
                "sections" to unified["sections"]!!,
            )
        )
        assertEquals(
            CatalogTestSupport.SEQ5_DATASET_CHECKSUM,
            sha256Hex(CanonicalJson.canonicalizeToUtf8(covered)),
        )
    }

    @Test
    fun oneByteTamperOfManifestFailsVerification() {
        val manifest = assets.getValue("catalog-manifest.json").copyOf()
        manifest[manifest.size / 2] = (manifest[manifest.size / 2] + 1).toByte()
        val result = SignedManifestVerifier.verifySignedCatalogManifest(
            manifest, assets.getValue("catalog-manifest.sig"),
        )
        assertTrue(result is ManifestVerification.Failed)
    }

    @Test
    fun oneByteTamperOfSignatureFailsVerification() {
        val sig = assets.getValue("catalog-manifest.sig").copyOf()
        sig[sig.size / 2] = (sig[sig.size / 2] + 1).toByte()
        val result = SignedManifestVerifier.verifySignedCatalogManifest(
            assets.getValue("catalog-manifest.json"), sig,
        )
        assertTrue(result is ManifestVerification.Failed)
    }

    @Test
    fun nonCanonicalManifestFailsVerification() {
        // Same content, pretty-printed: valid JSON, valid signature
        // over the canonical form — but the bytes are not canonical,
        // so the reference (and this port) refuse them.
        val parsed = JsonParser.parseStrict(
            String(assets.getValue("catalog-manifest.json"), Charsets.UTF_8)
        )
        val pretty = String(CanonicalJson.canonicalizeToUtf8(parsed), Charsets.UTF_8)
            .replace(":", ": ")
        assertNotEquals(
            String(assets.getValue("catalog-manifest.json"), Charsets.UTF_8), pretty,
        )
        val result = SignedManifestVerifier.verifySignedCatalogManifest(
            pretty.toByteArray(Charsets.UTF_8), assets.getValue("catalog-manifest.sig"),
        )
        assertTrue(result is ManifestVerification.Failed)
        assertEquals(
            "manifest bytes are not the canonical form of their content",
            (result as ManifestVerification.Failed).error,
        )
    }

    @Test
    fun oneByteTamperOfAnyArtifactFailsSnapshotValidation() {
        for (name in listOf("desktop-catalog.json", "devices.json", "ua_templates.json", "unified-catalog.json")) {
            val tampered = CatalogTestSupport.seq5RoleFiles().toMutableMap()
            val role = when (name) {
                "desktop-catalog.json" -> "desktop"
                "devices.json" -> "devices"
                "ua_templates.json" -> "uaTemplates"
                else -> "uaCatalog"
            }
            val bytes = tampered.getValue(role)!!.copyOf()
            bytes[bytes.size / 2] = (bytes[bytes.size / 2] + 1).toByte()
            tampered[role] = bytes
            val result = SnapshotValidator.validateCatalogSnapshot(tampered)
            assertTrue("$name tamper must fail validation", result is SnapshotValidation.Failed)
        }
    }

    @Test
    fun realPackageStagesActivatesAndReloads() {
        val store = CatalogStore(File(directory.root, "catalog-remote"))
        val baseline = CatalogBaseline("2026.12.02.1", 4, "bundled")
        val result = CatalogStaging.stageCatalogUpdate(
            MapAssetSource(assets), CatalogTestSupport.SEQ5_RELEASE_ID, baseline, store,
        )
        assertTrue("expected Activated, got $result", result is StageResult.Activated)
        val activated = result as StageResult.Activated
        assertEquals(5L, activated.releaseSequence)

        val resolved = StoredCatalogResolver.resolveStoredCatalog(store)
        assertTrue(resolved != null)
        assertEquals("current", resolved!!.via)
        assertEquals(CatalogTestSupport.SEQ5_RELEASE_ID, resolved.snapshot.releaseId)
        assertEquals(15L, resolved.snapshot.artifacts["uaCatalog"]?.verifiedTemplates)

        // The stored bytes are the fixture bytes, byte for byte.
        val stored = store.readSnapshotFiles(
            CatalogTestSupport.SEQ5_RELEASE_ID, CatalogStore.FILE_NAMES,
        )
        assertTrue(stored != null)
        for ((name, bytes) in assets) {
            assertTrue("stored $name differs", stored!!.getValue(name).contentEquals(bytes))
        }
        // No rollback target exists yet: the baseline was bundled.
        assertEquals(null, store.readPointer()?.previousReleaseId)
        assertTrue(CatalogStaging.rollBackCatalog(store) is RollbackResult.Unavailable)
    }

    @Test
    fun realPackageWithWrongBaselineSequenceIsRejected() {
        val store = CatalogStore(File(directory.root, "catalog-remote"))
        val baseline = CatalogBaseline("2026.12.02.1", 3, "bundled")
        val result = CatalogStaging.stageCatalogUpdate(
            MapAssetSource(assets), CatalogTestSupport.SEQ5_RELEASE_ID, baseline, store,
        )
        assertTrue(result is StageResult.Rejected)
        assertEquals(null, store.readPointer())
    }
}
