package com.nexora.browser.data.catalogremote

import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Validator-level cases built from synthetic releases. The snapshot
 * validator does not check signatures (that is the verifier's job),
 * so these construct manifest + artifact sets directly; the staging
 * tests cover the signed path end to end.
 */
class SnapshotValidatorTest {

    private fun roleFilesOf(release: CatalogTestSupport.SyntheticRelease): MutableMap<String, ByteArray?> =
        release.roleFiles().toMutableMap()

    /** Rebuild a release's manifest entry for one artifact after
     *  mutating the artifact bytes, so size/hash agree again and the
     *  deeper semantic checks are what fire. */
    private fun remanifest(
        release: CatalogTestSupport.SyntheticRelease,
        roleFiles: Map<String, ByteArray?>,
        mutateManifest: (JsonObject) -> JsonObject,
    ): Map<String, ByteArray?> {
        val manifest = JsonParser.parseStrict(
            String(release.assets.getValue("catalog-manifest.json"), Charsets.UTF_8)
        ) as JsonObject
        val out = roleFiles.toMutableMap()
        out["manifest"] = CanonicalJson.canonicalizeToUtf8(mutateManifest(manifest))
        return out
    }

    private fun replaceArtifactEntry(
        manifest: JsonObject,
        key: String,
        entry: JsonObject,
    ): JsonObject {
        val artifacts = LinkedHashMap((manifest["artifacts"] as JsonObject).entries)
        artifacts[key] = entry
        val copy = LinkedHashMap(manifest.entries)
        copy["artifacts"] = JsonObject(artifacts)
        return JsonObject(copy)
    }

    private fun entryWith(entry: JsonObject, vararg changes: Pair<String, JsonValue>): JsonObject {
        val copy = LinkedHashMap(entry.entries)
        for ((k, v) in changes) copy[k] = v
        return JsonObject(copy)
    }

    @Test
    fun syntheticUnifiedReleaseValidates() {
        val release = CatalogTestSupport.buildRelease()
        val result = SnapshotValidator.validateCatalogSnapshot(release.roleFiles())
        assertTrue("got $result", result is SnapshotValidation.Ok)
    }

    @Test
    fun syntheticLegacyReleaseValidates() {
        val release = CatalogTestSupport.buildRelease(unified = false)
        val files = release.roleFiles().toMutableMap()
        files.remove("uaCatalog")
        val result = SnapshotValidator.validateCatalogSnapshot(files)
        assertTrue("got $result", result is SnapshotValidation.Ok)
    }

    @Test
    fun missingArtifactIsRejected() {
        val release = CatalogTestSupport.buildRelease()
        val files = roleFilesOf(release)
        files["devices"] = null
        val result = SnapshotValidator.validateCatalogSnapshot(files)
        assertTrue(result is SnapshotValidation.Failed)
    }

    @Test
    fun unsupportedUaCatalogSchemaIsRejected() {
        val release = CatalogTestSupport.buildRelease(uaCatalogSchemaVersion = 2)
        val result = SnapshotValidator.validateCatalogSnapshot(release.roleFiles())
        assertTrue(result is SnapshotValidation.Failed)
        assertTrue(
            (result as SnapshotValidation.Failed).error.contains("not supported by this build"),
        )
    }

    @Test
    fun datasetChecksumManifestDisagreementIsRejected() {
        val release = CatalogTestSupport.buildRelease()
        val files = roleFilesOf(release)
        val remanifested = remanifest(release, files) { manifest ->
            val ua = (manifest["artifacts"] as JsonObject)["uaCatalog"] as JsonObject
            replaceArtifactEntry(
                manifest, "uaCatalog",
                entryWith(ua, "datasetChecksum" to JsonString("0".repeat(64))),
            )
        }
        val result = SnapshotValidator.validateCatalogSnapshot(remanifested)
        assertTrue(result is SnapshotValidation.Failed)
        assertTrue(
            (result as SnapshotValidation.Failed).error.contains("dataset checksum does not match the manifest"),
        )
    }

    @Test
    fun datasetContentTamperBreaksRecomputation() {
        val release = CatalogTestSupport.buildRelease()
        val files = roleFilesOf(release)
        // Change a covered field inside the dataset, then repair the
        // artifact size/hash in the manifest so only the internal
        // checksum recomputation can catch it.
        val unified = JsonParser.parseStrict(
            String(release.assets.getValue("unified-catalog.json"), Charsets.UTF_8)
        ) as JsonObject
        val dataset = LinkedHashMap((unified["dataset"] as JsonObject).entries)
        dataset["verified_template_count"] = JsonNumber(99.0)
        val tamperedRoot = LinkedHashMap(unified.entries)
        tamperedRoot["dataset"] = JsonObject(dataset)
        val tamperedBytes = CanonicalJson.canonicalizeToUtf8(JsonObject(tamperedRoot))
        files["uaCatalog"] = tamperedBytes
        val remanifested = remanifest(release, files) { manifest ->
            val ua = (manifest["artifacts"] as JsonObject)["uaCatalog"] as JsonObject
            replaceArtifactEntry(
                manifest, "uaCatalog",
                entryWith(
                    ua,
                    "sha256" to JsonString(sha256Hex(tamperedBytes)),
                    "sizeBytes" to JsonNumber(tamperedBytes.size.toDouble()),
                ),
            )
        }
        val result = SnapshotValidator.validateCatalogSnapshot(remanifested)
        assertTrue(result is SnapshotValidation.Failed)
        assertTrue(
            (result as SnapshotValidation.Failed).error.contains("dataset checksum does not recompute"),
        )
    }

    @Test
    fun declaredDataVersionMismatchIsRejected() {
        val release = CatalogTestSupport.buildRelease()
        val files = roleFilesOf(release)
        // Rewrite devices.json with a different meta.dataVersion and
        // repair size/hash in the manifest.
        val devices = JsonParser.parseStrict(
            String(release.assets.getValue("devices.json"), Charsets.UTF_8)
        ) as JsonObject
        val meta = LinkedHashMap((devices["meta"] as JsonObject).entries)
        meta["dataVersion"] = JsonString("1999.01.01.1")
        val devicesCopy = LinkedHashMap(devices.entries)
        devicesCopy["meta"] = JsonObject(meta)
        val devicesBytes = CanonicalJson.canonicalizeToUtf8(JsonObject(devicesCopy))
        files["devices"] = devicesBytes
        val remanifested = remanifest(release, files) { manifest ->
            val entry = (manifest["artifacts"] as JsonObject)["devices"] as JsonObject
            replaceArtifactEntry(
                manifest, "devices",
                entryWith(
                    entry,
                    "sha256" to JsonString(sha256Hex(devicesBytes)),
                    "sizeBytes" to JsonNumber(devicesBytes.size.toDouble()),
                ),
            )
        }
        val result = SnapshotValidator.validateCatalogSnapshot(remanifested)
        assertTrue(result is SnapshotValidation.Failed)
        assertTrue(
            (result as SnapshotValidation.Failed).error.contains("data version does not match the manifest"),
        )
    }

    @Test
    fun duplicateTemplateIdsAreRejected() {
        val release = CatalogTestSupport.buildRelease()
        val files = roleFilesOf(release)
        val uaTemplates = JsonParser.parseStrict(
            String(release.assets.getValue("ua_templates.json"), Charsets.UTF_8)
        ) as JsonObject
        val copy = LinkedHashMap(uaTemplates.entries)
        copy["records"] = JsonArray(
            listOf(
                JsonObject(linkedMapOf("id" to JsonString("tpl-a"))),
                JsonObject(linkedMapOf("id" to JsonString("tpl-a"))),
            )
        )
        val bytes = CanonicalJson.canonicalizeToUtf8(JsonObject(copy))
        files["uaTemplates"] = bytes
        val remanifested = remanifest(release, files) { manifest ->
            val entry = (manifest["artifacts"] as JsonObject)["uaTemplates"] as JsonObject
            replaceArtifactEntry(
                manifest, "uaTemplates",
                entryWith(
                    entry,
                    "sha256" to JsonString(sha256Hex(bytes)),
                    "sizeBytes" to JsonNumber(bytes.size.toDouble()),
                ),
            )
        }
        val result = SnapshotValidator.validateCatalogSnapshot(remanifested)
        assertTrue(result is SnapshotValidation.Failed)
        assertTrue(
            (result as SnapshotValidation.Failed).error.contains("duplicate template id"),
        )
    }

    @Test
    fun unifiedPresenceMustAgreeBothWays() {
        val release = CatalogTestSupport.buildRelease(unified = true)
        // File present, manifest silent: rebuild a legacy manifest
        // over the same artifacts.
        val legacy = CatalogTestSupport.buildRelease(
            releaseId = release.releaseId, sequence = release.sequence, unified = false,
        )
        val mixed = roleFilesOf(release)
        mixed["manifest"] = legacy.assets.getValue("catalog-manifest.json")
        // The legacy manifest's hashes cover the legacy artifacts,
        // which are byte-identical synthetic artifacts only if the
        // builder inputs match; they do (same parameters), except the
        // manifest itself. The unified file remains unexplained.
        val result = SnapshotValidator.validateCatalogSnapshot(mixed)
        assertTrue(result is SnapshotValidation.Failed)
        assertTrue(
            (result as SnapshotValidation.Failed).error.contains("does not list it"),
        )
    }

    @Test
    fun manifestListedUnifiedMissingFileIsRejected() {
        val release = CatalogTestSupport.buildRelease(unified = true)
        val files = roleFilesOf(release)
        files.remove("uaCatalog")
        val result = SnapshotValidator.validateCatalogSnapshot(files)
        assertTrue(result is SnapshotValidation.Failed)
    }

    @Test
    fun manifestSchemaViolationsAreRejected() {
        val release = CatalogTestSupport.buildRelease()
        val files = roleFilesOf(release)
        val remanifested = remanifest(release, files) { manifest ->
            val copy = LinkedHashMap(manifest.entries)
            copy["unexpected"] = JsonBool(true)
            JsonObject(copy)
        }
        val result = SnapshotValidator.validateCatalogSnapshot(remanifested)
        assertTrue(result is SnapshotValidation.Failed)
        assertTrue(
            (result as SnapshotValidation.Failed).error.contains("fails schema validation"),
        )
    }
}
