package com.nexora.browser.data.catalogremote

/**
 * One artifact entry of a catalog manifest, in the loader's normalized
 * form (the port of parseManifest in catalogLoader.ts / the reference
 * consumer). datasetChecksum is set only for the uaCatalog entry.
 */
data class CatalogArtifactEntry(
    val file: String,
    val dataVersion: String,
    val schemaVersion: Long,
    val sha256: String,
    val sizeBytes: Long,
    val datasetChecksum: String? = null,
)

/** A catalog manifest in the loader's normalized form. */
data class CatalogManifest(
    val releaseId: String,
    val releaseSequence: Long,
    val signingStatus: String,
    val artifacts: Map<String, CatalogArtifactEntry>,
)

/**
 * The manifest structural contract (port of validateManifestSchema /
 * catalogSchema.ts): exact key sets, version-value shapes (a real
 * calendar date in YYYY.MM.DD.N form), hash shapes and the
 * releaseType / breakingChanges consistency rules. Returns null when
 * the manifest is valid, else the failure description.
 */
object ManifestSchema {

    private val VERSION_VALUE_RE = Regex("""^\d{4}\.\d{2}\.\d{2}\.\d+$""")
    private val SHA256_RE = Regex("^[0-9a-f]{64}$")

    private fun isCalendarDate(y: Int, m: Int, d: Int): Boolean {
        if (m < 1 || m > 12 || d < 1) return false
        val leap = (y % 4 == 0 && y % 100 != 0) || y % 400 == 0
        val days = intArrayOf(31, if (leap) 29 else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31)
        return d <= days[m - 1]
    }

    fun isVersionValue(v: Any?): Boolean {
        if (v !is String || !VERSION_VALUE_RE.matches(v)) return false
        val parts = v.split(".").map { it.toInt() }
        return isCalendarDate(parts[0], parts[1], parts[2])
    }

    private fun hasOnlyKeys(obj: JsonObject, allowed: List<String>): Boolean =
        obj.entries.keys.all { it in allowed }

    private fun hasKeys(obj: JsonObject, required: List<String>): Boolean =
        required.all { obj.has(it) }

    private val MANIFEST_KEYS = listOf("schemaVersion", "catalogReleaseId", "releaseSequence", "artifacts", "signing")
    private val MANIFEST_OPTIONAL_KEYS = listOf("releaseType", "breakingChanges")
    private val BREAKING_CHANGE_KEYS = listOf("removedDevices", "removedBrowserVersions", "removedTemplates")
    private val ARTIFACT_KEYS = listOf("desktop", "devices", "uaTemplates")
    private val ARTIFACT_ENTRY_KEYS = listOf("dataVersion", "schemaVersion", "file", "sha256", "sizeBytes")
    private val UA_CATALOG_ENTRY_KEYS = ARTIFACT_ENTRY_KEYS + "datasetChecksum"
    private val SIGNING_KEYS = listOf("status", "algorithm", "keyId", "signature", "note")

    private fun isIntAtLeast(v: JsonValue?, min: Long): Boolean {
        val n = v.asNumberOrNull() ?: return false
        return n.isInteger() && n.longValue() >= min
    }

    fun validateManifestSchema(raw: JsonValue?): String? {
        fun bad(detail: String) = "catalog: catalog-manifest.json fails schema validation: $detail"
        val root = raw.asObjectOrNull() ?: return bad("root must be an object")
        if (!hasKeys(root, MANIFEST_KEYS)) return bad("a required top-level field is missing")
        if (!hasOnlyKeys(root, MANIFEST_KEYS + MANIFEST_OPTIONAL_KEYS)) {
            return bad("an unexpected top-level field is present")
        }
        if (root["schemaVersion"].asNumberOrNull()?.value != 1.0) return bad("schemaVersion must be 1")
        if (!isVersionValue(root["catalogReleaseId"].asStringOrNull())) {
            return bad("catalogReleaseId must be a YYYY.MM.DD.N version value")
        }
        if (!isIntAtLeast(root["releaseSequence"], 1)) return bad("releaseSequence must be an integer >= 1")
        val artifacts = root["artifacts"].asObjectOrNull() ?: return bad("artifacts must be an object")
        if (!hasKeys(artifacts, ARTIFACT_KEYS)) return bad("artifacts must list desktop, devices and uaTemplates")
        if (!hasOnlyKeys(artifacts, ARTIFACT_KEYS + "uaCatalog")) return bad("an unexpected artifact entry is present")
        for (key in ARTIFACT_KEYS) {
            val a = artifacts[key].asObjectOrNull() ?: return bad("artifacts.$key must be an object")
            if (!hasKeys(a, ARTIFACT_ENTRY_KEYS)) return bad("artifacts.$key is missing a required field")
            if (!hasOnlyKeys(a, ARTIFACT_ENTRY_KEYS)) return bad("artifacts.$key has an unexpected field")
            if (!isVersionValue(a["dataVersion"].asStringOrNull())) {
                return bad("artifacts.$key.dataVersion must be a YYYY.MM.DD.N version value")
            }
            if (!isIntAtLeast(a["schemaVersion"], 1)) return bad("artifacts.$key.schemaVersion must be an integer >= 1")
            val file = a["file"].asStringOrNull()
            if (file == null || !file.endsWith(".json")) return bad("artifacts.$key.file must name a .json file")
            val sha = a["sha256"].asStringOrNull()
            if (sha == null || !SHA256_RE.matches(sha)) return bad("artifacts.$key.sha256 must be 64 lowercase hex characters")
            if (!isIntAtLeast(a["sizeBytes"], 0)) return bad("artifacts.$key.sizeBytes must be an integer >= 0")
        }
        val ua = artifacts["uaCatalog"]
        if (ua != null) {
            val entry = ua.asObjectOrNull() ?: return bad("artifacts.uaCatalog must be an object")
            if (!hasKeys(entry, UA_CATALOG_ENTRY_KEYS)) return bad("artifacts.uaCatalog is missing a required field")
            if (!hasOnlyKeys(entry, UA_CATALOG_ENTRY_KEYS)) return bad("artifacts.uaCatalog has an unexpected field")
            if (!isVersionValue(entry["dataVersion"].asStringOrNull())) {
                return bad("artifacts.uaCatalog.dataVersion must be a YYYY.MM.DD.N version value")
            }
            if (!isIntAtLeast(entry["schemaVersion"], 1)) return bad("artifacts.uaCatalog.schemaVersion must be an integer >= 1")
            if (entry["file"].asStringOrNull() != "unified-catalog.json") {
                return bad("artifacts.uaCatalog.file must name unified-catalog.json")
            }
            val sha = entry["sha256"].asStringOrNull()
            if (sha == null || !SHA256_RE.matches(sha)) return bad("artifacts.uaCatalog.sha256 must be 64 lowercase hex characters")
            if (!isIntAtLeast(entry["sizeBytes"], 0)) return bad("artifacts.uaCatalog.sizeBytes must be an integer >= 0")
            val checksum = entry["datasetChecksum"].asStringOrNull()
            if (checksum == null || !SHA256_RE.matches(checksum)) {
                return bad("artifacts.uaCatalog.datasetChecksum must be 64 lowercase hex characters")
            }
        }
        val signing = root["signing"].asObjectOrNull() ?: return bad("signing must be an object")
        if (!hasKeys(signing, SIGNING_KEYS)) return bad("signing is missing a required field")
        if (!hasOnlyKeys(signing, SIGNING_KEYS)) return bad("signing has an unexpected field")
        val status = signing["status"].asStringOrNull()
        if (status != "unsigned" && status != "signed") return bad("signing.status must be \"unsigned\" or \"signed\"")
        for (k in listOf("algorithm", "keyId", "signature")) {
            val v = signing[k]
            if (v != null && v != JsonNull && v !is JsonString) return bad("signing.$k must be a string or null")
        }
        if (signing["note"] !is JsonString) return bad("signing.note must be a string")

        fun isStrArrLoose(v: JsonValue?): Boolean =
            v is JsonArray && v.items.all { it is JsonString }

        val rt = root["releaseType"]
        if (rt != null && rt.asStringOrNull() != "ordinary" && rt.asStringOrNull() != "removal-bearing") {
            return bad("releaseType must be \"ordinary\" or \"removal-bearing\"")
        }
        val bc = root["breakingChanges"]
        var removals = 0
        if (bc != null) {
            val bcObj = bc.asObjectOrNull() ?: return bad("breakingChanges must be an object")
            if (!hasOnlyKeys(bcObj, BREAKING_CHANGE_KEYS)) return bad("breakingChanges has an unexpected field")
            for (bk in BREAKING_CHANGE_KEYS) {
                val list = bcObj[bk]
                if (list != null && !isStrArrLoose(list)) {
                    return bad("breakingChanges.$bk must be an array of strings")
                }
                if (list is JsonArray) removals += list.items.size
            }
        }
        if (rt.asStringOrNull() == "removal-bearing") {
            val bcObj = bc.asObjectOrNull()
                ?: return bad("a removal-bearing manifest must carry breakingChanges")
            for (bk in BREAKING_CHANGE_KEYS) {
                if (!isStrArrLoose(bcObj[bk])) {
                    return bad("breakingChanges.$bk must be an array of strings")
                }
            }
            if (removals == 0) return bad("a removal-bearing manifest must list at least one removal")
        } else if (removals > 0) {
            return bad("an ordinary manifest must not list removals")
        }
        return null
    }

    /**
     * The loader's normalized reading of a manifest (port of
     * parseManifest): exact expected artifact file names, positive
     * sizes, hex hashes. Returns null on any deviation. Run after
     * [validateManifestSchema]; this is the form the snapshot
     * validator and the store work with.
     */
    fun parseManifest(raw: JsonValue?): CatalogManifest? {
        val root = raw.asObjectOrNull() ?: return null
        if (root["schemaVersion"].asNumberOrNull()?.value != 1.0) return null
        val releaseId = root["catalogReleaseId"].asStringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
        val sequence = root["releaseSequence"].asNumberOrNull()
            ?.takeIf { it.isInteger() }?.longValue() ?: return null
        val signing = root["signing"].asObjectOrNull() ?: return null
        val signingStatus = signing["status"].asStringOrNull() ?: return null
        val artifactsObj = root["artifacts"].asObjectOrNull() ?: return null

        val expectedFiles = mapOf(
            "desktop" to "desktop-catalog.json",
            "devices" to "devices.json",
            "uaTemplates" to "ua_templates.json",
        )
        val artifacts = LinkedHashMap<String, CatalogArtifactEntry>()
        for ((key, expectedFile) in expectedFiles) {
            val a = artifactsObj[key].asObjectOrNull() ?: return null
            if (a["file"].asStringOrNull() != expectedFile) return null
            val dataVersion = a["dataVersion"].asStringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
            val schemaVersion = a["schemaVersion"].asNumberOrNull()
                ?.takeIf { it.isInteger() }?.longValue() ?: return null
            val sha = a["sha256"].asStringOrNull()?.takeIf { isHex64(it) } ?: return null
            val size = a["sizeBytes"].asNumberOrNull()
                ?.takeIf { it.isInteger() && it.longValue() > 0 }?.longValue() ?: return null
            artifacts[key] = CatalogArtifactEntry(expectedFile, dataVersion, schemaVersion, sha, size)
        }
        val ua = artifactsObj["uaCatalog"]
        if (ua != null) {
            val entry = ua.asObjectOrNull() ?: return null
            if (entry["file"].asStringOrNull() != "unified-catalog.json") return null
            val dataVersion = entry["dataVersion"].asStringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
            val schemaVersion = entry["schemaVersion"].asNumberOrNull()
                ?.takeIf { it.isInteger() }?.longValue() ?: return null
            val sha = entry["sha256"].asStringOrNull()?.takeIf { isHex64(it) } ?: return null
            val size = entry["sizeBytes"].asNumberOrNull()
                ?.takeIf { it.isInteger() && it.longValue() > 0 }?.longValue() ?: return null
            val checksum = entry["datasetChecksum"].asStringOrNull()?.takeIf { isHex64(it) } ?: return null
            artifacts["uaCatalog"] = CatalogArtifactEntry(
                "unified-catalog.json", dataVersion, schemaVersion, sha, size, checksum,
            )
        }
        return CatalogManifest(releaseId, sequence, signingStatus, artifacts)
    }

    fun isHex64(v: String?): Boolean =
        v != null && v.length == 64 && v.all { it in '0'..'9' || it in 'a'..'f' }
}
