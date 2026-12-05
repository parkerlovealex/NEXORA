package com.nexora.browser.data.catalogremote

/** Per-artifact summary of a validated snapshot. */
data class CatalogArtifactSummary(
    val dataVersion: String,
    val schemaVersion: Long,
    val datasetChecksum: String? = null,
    val verifiedTemplates: Long? = null,
    val candidateTemplates: Long? = null,
    val deferredTemplates: Long? = null,
)

/** A whole validated catalog snapshot: accepted whole or rejected whole. */
data class CatalogSnapshotSummary(
    val releaseId: String,
    val releaseSequence: Long,
    val signingStatus: String,
    val artifacts: Map<String, CatalogArtifactSummary>,
)

sealed interface SnapshotValidation {
    data class Ok(val snapshot: CatalogSnapshotSummary) : SnapshotValidation
    data class Failed(val error: String) : SnapshotValidation
}

/**
 * Whole-snapshot validation, a port of validateCatalogSnapshot /
 * validateUnifiedCatalog (catalogLoader.ts). Stored legacy artifacts
 * are held to the integrity contract — exact size and SHA-256 against
 * the signed manifest, and cross-file agreement of release id, data
 * version and schema version — while the unified dataset additionally
 * gets its full internal validation, including the three-way
 * datasetChecksum agreement (manifest entry == recorded checksum ==
 * recomputation over the canonical covered content). There is no
 * partial catalog.
 */
object SnapshotValidator {

    const val SUPPORTED_UA_CATALOG_SCHEMA_VERSION = 1L

    private fun parseJsonBytes(bytes: ByteArray, label: String): JsonValue? = try {
        // The reference decodes non-fatally here (TextDecoder default):
        // malformed sequences become U+FFFD and the JSON grammar decides.
        JsonParser.parseLenient(String(bytes, Charsets.UTF_8))
    } catch (e: Exception) {
        null
    }

    private fun declaredReleaseId(key: String, value: JsonValue?): String? {
        val obj = value.asObjectOrNull() ?: return null
        return if (key == "devices") {
            obj["meta"].asObjectOrNull()?.get("catalogReleaseId").asStringOrNull()
        } else {
            obj["catalogReleaseId"].asStringOrNull()
        }
    }

    private fun declaredDataVersion(key: String, value: JsonValue?): String? {
        val obj = value.asObjectOrNull() ?: return null
        return if (key == "devices") {
            obj["meta"].asObjectOrNull()?.get("dataVersion").asStringOrNull()
        } else {
            obj["dataVersion"].asStringOrNull()
        }
    }

    private fun declaredSchemaVersion(key: String, value: JsonValue?): Long? {
        val obj = value.asObjectOrNull() ?: return null
        val n = when (key) {
            "devices" -> obj["meta"].asObjectOrNull()?.get("schemaVersion").asNumberOrNull()
            "uaTemplates" -> obj["uaTemplatesSchema"].asNumberOrNull()
            else -> obj["schemaVersion"].asNumberOrNull()
        }
        return n?.takeIf { it.isInteger() }?.longValue()
    }

    private data class UnifiedInfo(
        val verifiedTemplates: Long,
        val candidateTemplates: Long,
        val deferredTemplates: Long,
    )

    private sealed interface UnifiedResult {
        data class Ok(val info: UnifiedInfo) : UnifiedResult
        data class Failed(val error: String) : UnifiedResult
    }

    /**
     * The unified dataset's internal validation (spec §3.1): beyond the
     * size/SHA-256 anchor every artifact gets, the dataset carries an
     * internal checksum over its own canonical content — the dataset
     * envelope fields plus all sections, the checksum itself excluded.
     * Accepted only when the recomputed checksum, the recorded
     * checksum and the signed manifest entry all three agree.
     */
    private fun validateUnifiedCatalog(
        manifest: CatalogManifest,
        entry: CatalogArtifactEntry,
        bytes: ByteArray,
    ): UnifiedResult {
        fun bad(error: String) = UnifiedResult.Failed(error)
        if (entry.schemaVersion != SUPPORTED_UA_CATALOG_SCHEMA_VERSION) {
            return bad("catalog: ${entry.file} schema version ${entry.schemaVersion} is not supported by this build")
        }
        if (bytes.size.toLong() != entry.sizeBytes) {
            return bad("catalog: ${entry.file} size does not match the manifest")
        }
        if (sha256Hex(bytes) != entry.sha256) {
            return bad("catalog: ${entry.file} hash does not match the manifest")
        }
        val root = try {
            JsonParser.parseStrict(JsonParser.decodeUtf8Fatal(bytes))
        } catch (e: Exception) {
            return bad("catalog: ${entry.file} is not valid JSON")
        }
        val rootObj = root.asObjectOrNull() ?: return bad("catalog: ${entry.file} does not match the expected schema")
        val dataset = rootObj["dataset"].asObjectOrNull()
            ?: return bad("catalog: ${entry.file} does not match the expected schema")
        val sections = rootObj["sections"].asObjectOrNull()
            ?: return bad("catalog: ${entry.file} does not match the expected schema")
        if (dataset["catalog_version"].asStringOrNull() != manifest.releaseId) {
            return bad("catalog: ${entry.file} belongs to a different catalog release")
        }
        if (dataset["catalog_version"].asStringOrNull() != entry.dataVersion) {
            return bad("catalog: ${entry.file} data version does not match the manifest")
        }
        val datasetSchema = dataset["schema_version"].asNumberOrNull()
        if (datasetSchema == null || !datasetSchema.isInteger() ||
            datasetSchema.longValue() != entry.schemaVersion
        ) {
            return bad("catalog: ${entry.file} schema version does not match the manifest")
        }
        fun isCount(v: JsonValue?): Boolean {
            val n = v.asNumberOrNull() ?: return false
            return n.isInteger() && n.longValue() >= 0
        }
        if (dataset["generated_from"].asStringOrNull().isNullOrEmpty() ||
            !isCount(dataset["verified_template_count"]) ||
            !isCount(dataset["candidate_count"]) ||
            !isCount(dataset["deferred_template_count"]) ||
            !isCount(dataset["total_known_combinations"])
        ) {
            return bad("catalog: ${entry.file} does not match the expected schema")
        }
        val checksum = dataset["checksum"].asObjectOrNull()
            ?: return bad("catalog: ${entry.file} does not match the expected schema")
        if (checksum["algorithm"].asStringOrNull() != "SHA-256" ||
            !ManifestSchema.isHex64(checksum["value"].asStringOrNull())
        ) {
            return bad("catalog: ${entry.file} does not match the expected schema")
        }
        val recordedChecksum = checksum["value"].asStringOrNull()!!
        if (entry.datasetChecksum != recordedChecksum) {
            return bad("catalog: ${entry.file} dataset checksum does not match the manifest")
        }
        val covered = JsonObject(
            linkedMapOf(
                "catalog_version" to dataset["catalog_version"]!!,
                "schema_version" to dataset["schema_version"]!!,
                "generated_from" to dataset["generated_from"]!!,
                "verified_template_count" to dataset["verified_template_count"]!!,
                "candidate_count" to dataset["candidate_count"]!!,
                "deferred_template_count" to dataset["deferred_template_count"]!!,
                "total_known_combinations" to dataset["total_known_combinations"]!!,
                "sections" to sections,
            )
        )
        val recomputed = try {
            sha256Hex(CanonicalJson.canonicalizeToUtf8(covered))
        } catch (e: Exception) {
            return bad("catalog: could not calculate the dataset checksum of ${entry.file}")
        }
        if (recomputed != recordedChecksum) {
            return bad("catalog: ${entry.file} dataset checksum does not recompute")
        }
        return UnifiedResult.Ok(
            UnifiedInfo(
                verifiedTemplates = dataset["verified_template_count"].asNumberOrNull()!!.longValue(),
                candidateTemplates = dataset["candidate_count"].asNumberOrNull()!!.longValue(),
                deferredTemplates = dataset["deferred_template_count"].asNumberOrNull()!!.longValue(),
            )
        )
    }

    /**
     * files: artifact bytes keyed by role — "manifest", "desktop",
     * "devices", "uaTemplates", and optionally "uaCatalog".
     */
    fun validateCatalogSnapshot(files: Map<String, ByteArray?>): SnapshotValidation {
        fun fail(error: String) = SnapshotValidation.Failed(error)
        for (key in listOf("manifest", "desktop", "devices", "uaTemplates")) {
            val bytes = files[key]
            if (bytes == null || bytes.isEmpty()) return fail("catalog: missing artifact \"$key\"")
        }
        val manifestJson = parseJsonBytes(files["manifest"]!!, "catalog-manifest.json")
            ?: return fail("catalog: catalog-manifest.json is not valid JSON")
        ManifestSchema.validateManifestSchema(manifestJson)?.let { return fail(it) }
        val manifest = ManifestSchema.parseManifest(manifestJson)
            ?: return fail("catalog: manifest does not match the expected schema")

        val parsed = HashMap<String, JsonValue>()
        for (key in listOf("desktop", "devices", "uaTemplates")) {
            val entry = manifest.artifacts.getValue(key)
            val bytes = files[key]!!
            if (bytes.size.toLong() != entry.sizeBytes) {
                return fail("catalog: ${entry.file} size does not match the manifest")
            }
            if (sha256Hex(bytes) != entry.sha256) {
                return fail("catalog: ${entry.file} hash does not match the manifest")
            }
            val json = parseJsonBytes(bytes, entry.file)
                ?: return fail("catalog: ${entry.file} is not valid JSON")
            parsed[key] = json
            if (declaredReleaseId(key, json) != manifest.releaseId) {
                return fail("catalog: ${entry.file} belongs to a different catalog release")
            }
            if (declaredDataVersion(key, json) != entry.dataVersion) {
                return fail("catalog: ${entry.file} data version does not match the manifest")
            }
            if (declaredSchemaVersion(key, json) != entry.schemaVersion) {
                return fail("catalog: ${entry.file} schema version does not match the manifest")
            }
        }
        // Template record-ID uniqueness is not expressible in the JSON
        // Schema; the loader checks it, and so does this port.
        val uaTemplates = parsed["uaTemplates"]
        val records = uaTemplates.asObjectOrNull()?.get("records").asArrayOrNull()
        if (records != null) {
            val seen = HashSet<String>()
            for (rec in records.items) {
                val id = rec.asObjectOrNull()?.get("id").asStringOrNull()
                if (id != null && !seen.add(id)) {
                    return fail("catalog: duplicate template id \"$id\"")
                }
            }
        }

        // The unified artifact: manifest and supplied files must agree
        // about its presence in BOTH directions.
        val uaEntry = manifest.artifacts["uaCatalog"]
        val uaBytes = files["uaCatalog"]
        if (uaEntry == null && uaBytes != null && uaBytes.isNotEmpty()) {
            return fail("catalog: unified-catalog.json is present but the manifest does not list it")
        }
        var unifiedInfo: UnifiedInfo? = null
        if (uaEntry != null) {
            if (uaBytes == null || uaBytes.isEmpty()) {
                return fail("catalog: missing artifact \"uaCatalog\"")
            }
            when (val unified = validateUnifiedCatalog(manifest, uaEntry, uaBytes)) {
                is UnifiedResult.Failed -> return fail(unified.error)
                is UnifiedResult.Ok -> unifiedInfo = unified.info
            }
        }

        val artifacts = LinkedHashMap<String, CatalogArtifactSummary>()
        for (key in listOf("desktop", "devices", "uaTemplates")) {
            val e = manifest.artifacts.getValue(key)
            artifacts[key] = CatalogArtifactSummary(e.dataVersion, e.schemaVersion)
        }
        if (uaEntry != null && unifiedInfo != null) {
            artifacts["uaCatalog"] = CatalogArtifactSummary(
                dataVersion = uaEntry.dataVersion,
                schemaVersion = uaEntry.schemaVersion,
                datasetChecksum = uaEntry.datasetChecksum,
                verifiedTemplates = unifiedInfo.verifiedTemplates,
                candidateTemplates = unifiedInfo.candidateTemplates,
                deferredTemplates = unifiedInfo.deferredTemplates,
            )
        }
        return SnapshotValidation.Ok(
            CatalogSnapshotSummary(manifest.releaseId, manifest.releaseSequence, manifest.signingStatus, artifacts)
        )
    }
}
