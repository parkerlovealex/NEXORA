package com.nexora.browser.data.catalogremote

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.security.KeyPair
import java.security.KeyPairGenerator
import java.security.Signature
import java.util.Base64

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

/** Shared fixtures and synthetic-release construction for the catalog
 *  consumer tests. Synthetic releases are signed with a throwaway JDK
 *  Ed25519 keypair whose public half is injected through the verifier's
 *  slot table — the shipped module contains no signing code at all. */
object CatalogTestSupport {

    val SEQ5_RELEASE_ID = "2026.12.05.1"
    val SEQ5_DATASET_CHECKSUM = "2cf96186c2ad1b6555fcda45ce0a71dd3165ddb536b0f795041da5dcb5e3e968"

    fun seq5Dir(): File {
        var dir: File? = File("").absoluteFile
        repeat(8) {
            val candidate = File(dir, "app/src/test/resources/catalog/seq5")
            if (candidate.isDirectory) return candidate
            dir = dir?.parentFile
        }
        throw IllegalStateException("seq5 fixture directory not found from ${File("").absolutePath}")
    }

    /** The real signed seq-5 package, keyed by asset file name. */
    fun seq5Assets(): Map<String, ByteArray> {
        val dir = seq5Dir()
        return CatalogStore.FILE_NAMES.associateWith { name -> File(dir, name).readBytes() }
    }

    /** The real seq-5 package, keyed by validator role. */
    fun seq5RoleFiles(): Map<String, ByteArray?> {
        val assets = seq5Assets()
        return mapOf(
            "manifest" to assets["catalog-manifest.json"],
            "desktop" to assets["desktop-catalog.json"],
            "devices" to assets["devices.json"],
            "uaTemplates" to assets["ua_templates.json"],
            "uaCatalog" to assets["unified-catalog.json"],
        )
    }

    class SyntheticRelease(
        val assets: Map<String, ByteArray>,
        val slots: List<CatalogKeySlot>,
        val releaseId: String,
        val sequence: Long,
    ) {
        fun roleFiles(): Map<String, ByteArray?> = mapOf(
            "manifest" to assets["catalog-manifest.json"],
            "desktop" to assets["desktop-catalog.json"],
            "devices" to assets["devices.json"],
            "uaTemplates" to assets["ua_templates.json"],
            "uaCatalog" to assets["unified-catalog.json"],
        )

        fun source(): MapAssetSource = MapAssetSource(assets)
    }

    private fun jsonText(value: JsonValue): ByteArray =
        CanonicalJson.canonicalizeToUtf8(value)

    private fun obj(vararg pairs: Pair<String, JsonValue>): JsonObject =
        JsonObject(linkedMapOf(*pairs))

    private fun str(v: String): JsonString = JsonString(v)
    private fun num(v: Long): JsonNumber = JsonNumber(v.toDouble())

    fun generateKeyPair(): KeyPair = KeyPairGenerator.getInstance("Ed25519").generateKeyPair()

    fun rawPublicKey(keyPair: KeyPair): ByteArray {
        val encoded = keyPair.public.encoded
        return encoded.copyOfRange(encoded.size - 32, encoded.size)
    }

    fun slotsFor(keyPair: KeyPair, keyId: String = "test-key-1"): List<CatalogKeySlot> =
        listOf(
            CatalogKeySlot(
                1, keyId,
                Base64.getEncoder().encodeToString(rawPublicKey(keyPair)),
            )
        )

    fun signWithJdk(keyPair: KeyPair, message: ByteArray): ByteArray {
        val sig = Signature.getInstance("Ed25519")
        sig.initSign(keyPair.private)
        sig.update(message)
        return sig.sign()
    }

    /**
     * Build a complete, validly signed synthetic catalog release.
     * The manifest is canonicalized with the module's own
     * canonicalizer (as a real publisher would emit it) and signed
     * with the JDK; verification under test is always the module's
     * pure-Kotlin path.
     */
    fun buildRelease(
        releaseId: String = "2027.01.01.1",
        sequence: Long = 5,
        releaseType: String = "ordinary",
        unified: Boolean = true,
        uaCatalogSchemaVersion: Long = 1,
        keyPair: KeyPair = generateKeyPair(),
        keyId: String = "test-key-1",
        removedDevices: List<String> = emptyList(),
        dataVersion: String = "2027.01.01.1",
    ): SyntheticRelease {
        val desktop = jsonText(
            obj(
                "catalogReleaseId" to str(releaseId),
                "dataVersion" to str(dataVersion),
                "schemaVersion" to num(1),
            )
        )
        val devices = jsonText(
            obj(
                "meta" to obj(
                    "catalogReleaseId" to str(releaseId),
                    "dataVersion" to str(dataVersion),
                    "schemaVersion" to num(2),
                ),
                "android" to JsonArray(emptyList()),
            )
        )
        val uaTemplates = jsonText(
            obj(
                "catalogReleaseId" to str(releaseId),
                "dataVersion" to str(dataVersion),
                "uaTemplatesSchema" to num(1),
                "records" to JsonArray(listOf(obj("id" to str("tpl-a")))),
            )
        )

        var datasetChecksum: String? = null
        var unifiedBytes: ByteArray? = null
        if (unified) {
            val sections = obj("ua_templates" to JsonArray(emptyList()))
            val covered = obj(
                "catalog_version" to str(releaseId),
                "schema_version" to num(uaCatalogSchemaVersion),
                "generated_from" to str("synthetic test fixture"),
                "verified_template_count" to num(1),
                "candidate_count" to num(0),
                "deferred_template_count" to num(0),
                "total_known_combinations" to num(1),
                "sections" to sections,
            )
            datasetChecksum = sha256Hex(CanonicalJson.canonicalizeToUtf8(covered))
            val dataset = obj(
                "catalog_version" to str(releaseId),
                "schema_version" to num(uaCatalogSchemaVersion),
                "generated_from" to str("synthetic test fixture"),
                "verified_template_count" to num(1),
                "candidate_count" to num(0),
                "deferred_template_count" to num(0),
                "total_known_combinations" to num(1),
                "checksum" to obj(
                    "algorithm" to str("SHA-256"),
                    "value" to str(datasetChecksum),
                ),
            )
            unifiedBytes = jsonText(obj("dataset" to dataset, "sections" to sections))
        }

        fun artifactEntry(file: String, bytes: ByteArray, schema: Long, version: String): JsonObject =
            obj(
                "dataVersion" to str(version),
                "schemaVersion" to num(schema),
                "file" to str(file),
                "sha256" to str(sha256Hex(bytes)),
                "sizeBytes" to num(bytes.size.toLong()),
            )

        val artifacts = linkedMapOf<String, JsonValue>(
            "desktop" to artifactEntry("desktop-catalog.json", desktop, 1, dataVersion),
            "devices" to artifactEntry("devices.json", devices, 2, dataVersion),
            "uaTemplates" to artifactEntry("ua_templates.json", uaTemplates, 1, dataVersion),
        )
        if (unified) {
            val entry = artifactEntry(
                "unified-catalog.json", unifiedBytes!!, uaCatalogSchemaVersion, releaseId,
            )
            artifacts["uaCatalog"] = JsonObject(
                LinkedHashMap(entry.entries).apply {
                    put("datasetChecksum", str(datasetChecksum!!))
                }
            )
        }

        val manifestPairs = mutableListOf<Pair<String, JsonValue>>(
            "schemaVersion" to num(1),
            "catalogReleaseId" to str(releaseId),
            "releaseSequence" to num(sequence),
            "releaseType" to str(releaseType),
            "artifacts" to JsonObject(artifacts),
            "signing" to obj(
                "status" to str("signed"),
                "algorithm" to str("ed25519"),
                "keyId" to str(keyId),
                "signature" to JsonNull,
                "note" to str("synthetic test release"),
            ),
        )
        if (releaseType == "removal-bearing") {
            manifestPairs.add(
                "breakingChanges" to obj(
                    "removedDevices" to JsonArray(removedDevices.map { str(it) }),
                    "removedBrowserVersions" to JsonArray(emptyList()),
                    "removedTemplates" to JsonArray(emptyList()),
                )
            )
        }
        val manifestBytes = jsonText(JsonObject(linkedMapOf(*manifestPairs.toTypedArray())))
        val domain = SignedManifestVerifier.DOMAIN_SEPARATOR.toByteArray(Charsets.US_ASCII)
        val message = domain + byteArrayOf(0) + manifestBytes
        val signature = signWithJdk(keyPair, message)
        val envelope = "{\"algorithm\":\"ed25519\",\"key_id\":\"$keyId\"," +
            "\"signature\":\"${Base64.getEncoder().encodeToString(signature)}\"}"

        val assets = LinkedHashMap<String, ByteArray>()
        assets["catalog-manifest.json"] = manifestBytes
        assets["catalog-manifest.sig"] = envelope.toByteArray(Charsets.UTF_8)
        assets["desktop-catalog.json"] = desktop
        assets["devices.json"] = devices
        assets["ua_templates.json"] = uaTemplates
        if (unifiedBytes != null) assets["unified-catalog.json"] = unifiedBytes
        return SyntheticRelease(assets, slotsFor(keyPair, keyId), releaseId, sequence)
    }
}
