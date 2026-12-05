package com.nexora.browser.data.catalogremote

import java.io.File

/** The activation pointer: which stored snapshot is active, and which
 *  one a rollback returns to. Mirrors the reference's pointer record. */
data class CatalogPointer(
    val activeReleaseId: String,
    val releaseSequence: Long,
    val previousReleaseId: String?,
)

/** A stored snapshot that re-verified end to end on load. */
data class ResolvedCatalog(
    val snapshot: CatalogSnapshotSummary,
    val pointer: CatalogPointer,
    /** "current" when the pointed snapshot verified, "previous" when
     *  resolution fell back to the last-known-good snapshot. */
    val via: String,
)

/**
 * File-backed catalog store: the Android counterpart of the
 * reference's localStorage store, kept under an app-private root
 * directory the caller supplies (e.g. filesDir/catalog-remote).
 *
 * Snapshots are stored as the exact artifact bytes under
 * per-release directories, so sequences can never mix artifacts;
 * activation is a single pointer write (temp file + rename, atomic
 * on the filesystem) made only after every artifact of the new
 * sequence is durably stored, and the previously active sequence's
 * files are kept whole for rollback. Any storage failure fails
 * closed: the active pointer is never moved by a partial write.
 */
class CatalogStore(private val rootDir: File) {

    companion object {
        val RELEASE_ID_PATTERN = Regex("""^\d{4}\.\d{2}\.\d{2}\.\d+$""")
        val FILE_NAMES: List<String> = listOf(
            "catalog-manifest.json",
            "catalog-manifest.sig",
            "desktop-catalog.json",
            "devices.json",
            "ua_templates.json",
            "unified-catalog.json",
        )
    }

    private val pointerFile = File(rootDir, "pointer.json")
    private val snapRoot = File(rootDir, "snap")

    private fun snapshotDir(releaseId: String): File {
        require(RELEASE_ID_PATTERN.matches(releaseId)) { "invalid release id: $releaseId" }
        return File(snapRoot, releaseId)
    }

    /**
     * Store one snapshot's files whole. Each file lands via a temp
     * file renamed into place; on any failure the files written by
     * this call are removed again and the exception propagates.
     */
    fun writeSnapshot(releaseId: String, filesByName: Map<String, ByteArray>) {
        val dir = snapshotDir(releaseId)
        if (!dir.exists()) dir.mkdirs()
        val written = ArrayList<File>()
        try {
            for ((name, bytes) in filesByName) {
                require(name in FILE_NAMES) { "unexpected catalog file name: $name" }
                val target = File(dir, name)
                val tmp = File(dir, "$name.tmp-${System.nanoTime()}")
                tmp.writeBytes(bytes)
                if (!tmp.renameTo(target)) {
                    tmp.delete()
                    throw IllegalStateException("could not move $name into place")
                }
                written.add(target)
            }
        } catch (e: Exception) {
            for (f in written) {
                try {
                    f.delete()
                } catch (ignored: Exception) {
                    // best effort, like the reference
                }
            }
            throw e
        }
    }

    fun discardSnapshot(releaseId: String) {
        if (!RELEASE_ID_PATTERN.matches(releaseId)) return
        val dir = File(snapRoot, releaseId)
        for (name in FILE_NAMES) {
            try {
                File(dir, name).delete()
            } catch (e: Exception) {
                // best effort
            }
        }
        try {
            dir.delete()
        } catch (e: Exception) {
            // best effort
        }
    }

    fun listSnapshotIds(): List<String> {
        val dirs = snapRoot.listFiles() ?: return emptyList()
        return dirs.filter { it.isDirectory && RELEASE_ID_PATTERN.matches(it.name) }
            .map { it.name }
    }

    /** Read one snapshot's files as bytes; null when any file is missing. */
    fun readSnapshotFiles(releaseId: String, fileNames: List<String>): Map<String, ByteArray>? {
        if (!RELEASE_ID_PATTERN.matches(releaseId)) return null
        val dir = File(snapRoot, releaseId)
        val out = LinkedHashMap<String, ByteArray>()
        for (name in fileNames) {
            val file = File(dir, name)
            if (!file.isFile) return null
            out[name] = try {
                file.readBytes()
            } catch (e: Exception) {
                return null
            }
        }
        return out
    }

    fun readPointer(): CatalogPointer? {
        val raw = try {
            if (!pointerFile.isFile) return null
            String(pointerFile.readBytes(), Charsets.UTF_8)
        } catch (e: Exception) {
            return null
        }
        return parsePointer(raw)
    }

    /** The single-write activation step: temp file, then rename over
     *  the live pointer so a crash can never leave a torn pointer. */
    fun writePointer(pointer: CatalogPointer) {
        if (!rootDir.exists()) rootDir.mkdirs()
        val tmp = File(rootDir, "pointer.json.tmp-${System.nanoTime()}")
        tmp.writeText(pointerToJson(pointer), Charsets.UTF_8)
        if (!tmp.renameTo(pointerFile)) {
            tmp.delete()
            throw IllegalStateException("could not commit the catalog pointer")
        }
    }

    private fun pointerToJson(pointer: CatalogPointer): String {
        val previous = pointer.previousReleaseId?.let { "\"$it\"" } ?: "null"
        return "{\"activeReleaseId\":\"${pointer.activeReleaseId}\"," +
            "\"previousReleaseId\":$previous," +
            "\"releaseSequence\":${pointer.releaseSequence}}"
    }

    private fun parsePointer(rawText: String): CatalogPointer? {
        return try {
            val p = JsonParser.parseStrict(rawText).asObjectOrNull() ?: return null
            val active = p["activeReleaseId"].asStringOrNull() ?: return null
            if (!RELEASE_ID_PATTERN.matches(active)) return null
            val sequence = p["releaseSequence"].asNumberOrNull() ?: return null
            if (!sequence.isSafeInteger() || sequence.longValue() < 0) return null
            val previousValue = p["previousReleaseId"]
            val previous: String? = when {
                previousValue == null || previousValue == JsonNull -> null
                previousValue is JsonString -> {
                    if (!RELEASE_ID_PATTERN.matches(previousValue.value)) return null
                    previousValue.value
                }
                else -> return null
            }
            CatalogPointer(active, sequence.longValue(), previous)
        } catch (e: Exception) {
            null
        }
    }
}

/**
 * Stored-snapshot resolution, a port of the reference's resolver. It
 * trusts nothing it reads: a pointed snapshot is re-verified end to
 * end (signature, artifact hashes, whole-snapshot validation,
 * identity and sequence agreement with the pointer) before it is
 * reported, and any failure walks the recovery chain — current
 * pointer, last-known-good previous, none.
 */
object StoredCatalogResolver {

    private val HEAD_FILES = listOf("catalog-manifest.json", "catalog-manifest.sig")
    private val DATA_FILES = listOf(
        "catalog-manifest.json",
        "desktop-catalog.json",
        "devices.json",
        "ua_templates.json",
    )

    fun loadStoredSnapshot(
        store: CatalogStore,
        releaseId: String,
        expectedSequence: Long,
        slots: List<CatalogKeySlot> = CatalogKeys.PUBLIC_KEY_SLOTS,
    ): CatalogSnapshotSummary? {
        return try {
            val head = store.readSnapshotFiles(releaseId, HEAD_FILES) ?: return null
            val verified = SignedManifestVerifier.verifySignedCatalogManifest(
                head.getValue("catalog-manifest.json"),
                head.getValue("catalog-manifest.sig"),
                slots,
            )
            if (verified !is ManifestVerification.Ok) return null
            if (verified.manifest["catalogReleaseId"].asStringOrNull() != releaseId) return null
            val sequence = verified.manifest["releaseSequence"].asNumberOrNull()?.longValue()
            if (sequence != expectedSequence) return null
            val artifactsObj = verified.manifest["artifacts"].asObjectOrNull()
            val manifestUnified = artifactsObj != null && artifactsObj.has("uaCatalog")
            val names = if (manifestUnified) DATA_FILES + "unified-catalog.json" else DATA_FILES
            val files = store.readSnapshotFiles(releaseId, names) ?: return null
            val roleFiles = HashMap<String, ByteArray?>()
            roleFiles["manifest"] = files["catalog-manifest.json"]
            roleFiles["desktop"] = files["desktop-catalog.json"]
            roleFiles["devices"] = files["devices.json"]
            roleFiles["uaTemplates"] = files["ua_templates.json"]
            if (manifestUnified) roleFiles["uaCatalog"] = files["unified-catalog.json"]
            val validated = SnapshotValidator.validateCatalogSnapshot(roleFiles)
            if (validated !is SnapshotValidation.Ok) return null
            if (validated.snapshot.releaseId != releaseId) return null
            if (validated.snapshot.releaseSequence != expectedSequence) return null
            validated.snapshot
        } catch (e: Exception) {
            null
        }
    }

    /** Resolve the stored catalog: current pointer, then previous. */
    fun resolveStoredCatalog(
        store: CatalogStore,
        slots: List<CatalogKeySlot> = CatalogKeys.PUBLIC_KEY_SLOTS,
    ): ResolvedCatalog? {
        val pointer = store.readPointer() ?: return null
        val current = loadStoredSnapshot(store, pointer.activeReleaseId, pointer.releaseSequence, slots)
        if (current != null) return ResolvedCatalog(current, pointer, "current")
        val previousId = pointer.previousReleaseId ?: return null
        // The previous entry's sequence is not recorded in the pointer;
        // it is taken from its own verified manifest.
        val head = store.readSnapshotFiles(previousId, HEAD_FILES) ?: return null
        val verified = SignedManifestVerifier.verifySignedCatalogManifest(
            head.getValue("catalog-manifest.json"),
            head.getValue("catalog-manifest.sig"),
            slots,
        )
        if (verified !is ManifestVerification.Ok) return null
        if (verified.manifest["catalogReleaseId"].asStringOrNull() != previousId) return null
        val previousSequence = verified.manifest["releaseSequence"].asNumberOrNull()?.longValue()
            ?: return null
        val previous = loadStoredSnapshot(store, previousId, previousSequence, slots)
            ?: return null
        return ResolvedCatalog(previous, pointer, "previous")
    }
}
