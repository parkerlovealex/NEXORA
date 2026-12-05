package com.nexora.browser.data.catalogremote

/** The baseline a candidate release is sequenced against: the stored
 *  active snapshot, or the bundled catalog the build shipped with. */
data class CatalogBaseline(
    val releaseId: String,
    val releaseSequence: Long,
    /** "remote" for a stored snapshot, "bundled" for the shipped catalog. */
    val source: String,
)

sealed interface StageResult {
    data class Activated(val releaseId: String, val releaseSequence: Long) : StageResult
    data class Rejected(val reason: String) : StageResult
    data class ConfirmationRequired(
        val releaseId: String,
        val releaseSequence: Long,
        val breakingChanges: BreakingChanges?,
    ) : StageResult
}

sealed interface RollbackResult {
    data class RolledBack(val releaseId: String, val releaseSequence: Long) : RollbackResult
    data class Unavailable(val reason: String) : RollbackResult
}

sealed interface CatalogCheckStatus {
    object Idle : CatalogCheckStatus
    data class Unavailable(val reason: String) : CatalogCheckStatus
    data class None(val reason: String, val baseline: CatalogBaseline?) : CatalogCheckStatus
    data class Current(
        val releaseId: String,
        val releaseSequence: Long,
        val baseline: CatalogBaseline,
    ) : CatalogCheckStatus

    data class Staged(val result: StageResult, val baseline: CatalogBaseline) : CatalogCheckStatus
    data class Error(val reason: String) : CatalogCheckStatus
}

/**
 * The staging pipeline, a port of catalogStaging.ts stageCatalogUpdate
 * adapted to the asset-source abstraction: classify the offered asset
 * set -> verify the signature -> verify hashes, sizes and the whole
 * snapshot -> store the snapshot -> preserve the previous pointer ->
 * flip the pointer (one write) -> collect garbage. A removal-bearing
 * release is never auto-activated (the app has no confirmation
 * surface in this module): it is reported as confirmation-required
 * and the active catalog is left untouched. Any failure before the
 * pointer write leaves the active catalog exactly as it was.
 */
object CatalogStaging {

    /** Exact sequence semantics: an ordinary release is the active
     *  sequence + 1; a removal-bearing release lands on the next
     *  multiple of 100. */
    fun expectedCandidateSequence(releaseType: String, activeSequence: Long): Long {
        return if (releaseType == "removal-bearing") {
            (Math.floorDiv(activeSequence, 100) + 1) * 100
        } else {
            activeSequence + 1
        }
    }

    private fun fetchCapped(source: CatalogAssetSource, name: String): ByteArray? {
        val spec = CatalogDiscovery.specForName(name) ?: return null
        val bytes = source.fetchAsset(name) ?: return null
        return if (bytes.size > spec.maxBytes) null else bytes
    }

    fun stageCatalogUpdate(
        source: CatalogAssetSource,
        expectedReleaseId: String,
        baseline: CatalogBaseline,
        store: CatalogStore,
        slots: List<CatalogKeySlot> = CatalogKeys.PUBLIC_KEY_SLOTS,
    ): StageResult {
        fun reject(reason: String): StageResult {
            try {
                store.discardSnapshot(expectedReleaseId)
            } catch (e: Exception) {
                // best effort
            }
            return StageResult.Rejected(reason)
        }

        // Step 1 — the offered asset set must be exactly one of the
        // two known shapes; anything else is not a catalog release.
        val shape = CatalogDiscovery.classifyAssetShape(source.assetNames())
            ?: return reject("catalog release does not carry exactly the expected assets")

        // Step 2 — manifest and signature first.
        val manifestBytes = fetchCapped(source, "catalog-manifest.json")
            ?: return reject("manifest download failed")
        val sigBytes = fetchCapped(source, "catalog-manifest.sig")
            ?: return reject("manifest download failed")

        // Step 3 — signature verification.
        val verified = when (val v = SignedManifestVerifier.verifySignedCatalogManifest(manifestBytes, sigBytes, slots)) {
            is ManifestVerification.Failed -> return reject("signature verification failed: ${v.error}")
            is ManifestVerification.Ok -> v
        }
        val manifest = verified.manifest

        // Three-way identity: discovery tag == signed manifest.
        if (manifest["catalogReleaseId"].asStringOrNull() != expectedReleaseId) {
            return reject("signed manifest release id does not match the discovery tag")
        }

        // Shape consistency: the signed manifest's artifact list must
        // match the offered asset shape exactly.
        val artifactsObj = manifest["artifacts"].asObjectOrNull()
        val manifestUnified = artifactsObj != null && artifactsObj.has("uaCatalog")
        if (manifestUnified != (shape == CatalogShape.UNIFIED)) {
            return reject("signed manifest artifact list does not match the discovered release shape")
        }
        if (manifestUnified &&
            artifactsObj?.get("uaCatalog").asObjectOrNull()?.get("file").asStringOrNull() != "unified-catalog.json"
        ) {
            return reject("signed manifest uaCatalog entry does not name the unified catalog asset")
        }

        // Exact sequence semantics, from the validated baseline.
        val candidateSequence = manifest["releaseSequence"].asNumberOrNull()?.longValue()
            ?: return reject("signed manifest release sequence is missing")
        val expected = expectedCandidateSequence(verified.releaseType, baseline.releaseSequence)
        if (candidateSequence != expected) {
            return reject(
                "release sequence $candidateSequence does not follow " +
                    "${baseline.releaseSequence} for a ${verified.releaseType} " +
                    "release (expected $expected)"
            )
        }

        // Removal-bearing releases never activate silently; with no
        // confirmation surface in this module they stop here, stored
        // nowhere, and the active catalog is untouched.
        if (verified.releaseType == "removal-bearing") {
            return StageResult.ConfirmationRequired(
                releaseId = manifest["catalogReleaseId"].asStringOrNull()!!,
                releaseSequence = candidateSequence,
                breakingChanges = verified.breakingChanges,
            )
        }

        // Step 4 — the data files, then whole-snapshot validation.
        val desktopBytes = fetchCapped(source, "desktop-catalog.json")
            ?: return reject("catalog data download failed")
        val devicesBytes = fetchCapped(source, "devices.json")
            ?: return reject("catalog data download failed")
        val uaTemplatesBytes = fetchCapped(source, "ua_templates.json")
            ?: return reject("catalog data download failed")
        val uaCatalogBytes = if (shape == CatalogShape.UNIFIED) {
            fetchCapped(source, "unified-catalog.json")
                ?: return reject("catalog data download failed")
        } else {
            null
        }
        val roleFiles = HashMap<String, ByteArray?>()
        roleFiles["manifest"] = manifestBytes
        roleFiles["desktop"] = desktopBytes
        roleFiles["devices"] = devicesBytes
        roleFiles["uaTemplates"] = uaTemplatesBytes
        if (uaCatalogBytes != null) roleFiles["uaCatalog"] = uaCatalogBytes
        val snapshot = when (val v = SnapshotValidator.validateCatalogSnapshot(roleFiles)) {
            is SnapshotValidation.Failed -> return reject("snapshot validation failed: ${v.error}")
            is SnapshotValidation.Ok -> v
        }
        if (snapshot.snapshot.releaseId != manifest["catalogReleaseId"].asStringOrNull() ||
            snapshot.snapshot.releaseSequence != candidateSequence
        ) {
            return reject("validated snapshot disagrees with the signed manifest")
        }

        // Step 5 — store the snapshot whole, then flip the pointer.
        // The current pointer is preserved as the rollback target only
        // when its snapshot fully re-verifies; otherwise an existing
        // verified previous survives untouched.
        val filesByName = LinkedHashMap<String, ByteArray>()
        filesByName["catalog-manifest.json"] = manifestBytes
        filesByName["catalog-manifest.sig"] = sigBytes
        filesByName["desktop-catalog.json"] = desktopBytes
        filesByName["devices.json"] = devicesBytes
        filesByName["ua_templates.json"] = uaTemplatesBytes
        if (uaCatalogBytes != null) filesByName["unified-catalog.json"] = uaCatalogBytes
        try {
            store.writeSnapshot(expectedReleaseId, filesByName)
        } catch (e: Exception) {
            return reject("snapshot could not be stored")
        }
        val resolved = StoredCatalogResolver.resolveStoredCatalog(store, slots)
        var previousReleaseId = resolved?.snapshot?.releaseId
        if (previousReleaseId == expectedReleaseId) previousReleaseId = null
        try {
            store.writePointer(
                CatalogPointer(
                    activeReleaseId = expectedReleaseId,
                    releaseSequence = candidateSequence,
                    previousReleaseId = previousReleaseId,
                )
            )
        } catch (e: Exception) {
            return reject("pointer commit failed")
        }

        // Step 6 — garbage collection, only after the pointer is
        // durably committed: keep the active snapshot and the
        // rollback target.
        try {
            val keep = setOfNotNull(expectedReleaseId, previousReleaseId)
            for (id in store.listSnapshotIds()) {
                if (id !in keep) store.discardSnapshot(id)
            }
        } catch (e: Exception) {
            // A failed sweep leaves extra snapshots stored, never bad state.
        }

        return StageResult.Activated(expectedReleaseId, candidateSequence)
    }

    /**
     * Explicit rollback to the previous verified catalog. The previous
     * snapshot is fully re-verified first; the swap preserves the
     * currently active release as the new previous, so a second
     * rollback undoes the first.
     */
    fun rollBackCatalog(
        store: CatalogStore,
        slots: List<CatalogKeySlot> = CatalogKeys.PUBLIC_KEY_SLOTS,
    ): RollbackResult {
        val pointer = store.readPointer()
        if (pointer == null || pointer.previousReleaseId == null) {
            return RollbackResult.Unavailable("no previous catalog is recorded")
        }
        val previousId = pointer.previousReleaseId
        val head = store.readSnapshotFiles(
            previousId,
            listOf("catalog-manifest.json", "catalog-manifest.sig"),
        ) ?: return RollbackResult.Unavailable("the previous catalog is missing")
        val verified = SignedManifestVerifier.verifySignedCatalogManifest(
            head.getValue("catalog-manifest.json"),
            head.getValue("catalog-manifest.sig"),
            slots,
        )
        if (verified !is ManifestVerification.Ok ||
            verified.manifest["catalogReleaseId"].asStringOrNull() != previousId
        ) {
            return RollbackResult.Unavailable("the previous catalog failed verification")
        }
        val previousSequence = verified.manifest["releaseSequence"].asNumberOrNull()?.longValue()
            ?: return RollbackResult.Unavailable("the previous catalog failed verification")
        val previous = StoredCatalogResolver.loadStoredSnapshot(store, previousId, previousSequence, slots)
            ?: return RollbackResult.Unavailable("the previous catalog failed verification")
        val current = StoredCatalogResolver.loadStoredSnapshot(
            store, pointer.activeReleaseId, pointer.releaseSequence, slots,
        ) ?: return RollbackResult.Unavailable("the active catalog is not in a state that can roll back")
        return try {
            store.writePointer(
                CatalogPointer(
                    activeReleaseId = previousId,
                    releaseSequence = previous.releaseSequence,
                    previousReleaseId = pointer.activeReleaseId,
                )
            )
            RollbackResult.RolledBack(previous.releaseId, previous.releaseSequence)
        } catch (e: Exception) {
            RollbackResult.Unavailable("the rollback could not be committed")
        }
    }
}

/**
 * One update cycle, the port of the reference's checkNow: resolve the
 * stored baseline (verified stored snapshot, else the caller-supplied
 * bundled baseline), discover, and stage when the offered release is
 * not the active one. The Android module ships no bundled signed
 * manifest asset, so the bundled baseline is supplied by the caller;
 * with neither baseline available the cycle reports an error rather
 * than trusting an unsequenced candidate.
 */
class CatalogUpdateChecker(
    private val store: CatalogStore,
    private val slots: List<CatalogKeySlot> = CatalogKeys.PUBLIC_KEY_SLOTS,
    private val fetcher: CatalogHttpFetcher = HttpUrlConnectionFetcher,
    private val bundledBaseline: CatalogBaseline? = null,
    private val discover: (CatalogHttpFetcher) -> CatalogDiscoveryResult =
        { CatalogDiscovery.discoverCatalogRelease(it) },
) {
    var lastStatus: CatalogCheckStatus = CatalogCheckStatus.Idle
        private set

    fun checkNow(): CatalogCheckStatus {
        val status = try {
            val resolved = StoredCatalogResolver.resolveStoredCatalog(store, slots)
            val baseline = when {
                resolved != null -> CatalogBaseline(
                    resolved.snapshot.releaseId,
                    resolved.snapshot.releaseSequence,
                    "remote",
                )
                bundledBaseline != null -> bundledBaseline
                else -> {
                    lastStatus = CatalogCheckStatus.Error("no baseline catalog is available")
                    return lastStatus
                }
            }
            when (val offer = discover(fetcher)) {
                is CatalogDiscoveryResult.None ->
                    CatalogCheckStatus.None(offer.reason, baseline)
                is CatalogDiscoveryResult.Offer -> {
                    if (offer.catalogReleaseId == baseline.releaseId) {
                        CatalogCheckStatus.Current(baseline.releaseId, baseline.releaseSequence, baseline)
                    } else {
                        val result = CatalogStaging.stageCatalogUpdate(
                            GitHubReleaseAssetSource(offer, fetcher),
                            offer.catalogReleaseId,
                            baseline,
                            store,
                            slots,
                        )
                        CatalogCheckStatus.Staged(result, baseline)
                    }
                }
            }
        } catch (e: Exception) {
            CatalogCheckStatus.Error(e.message ?: e.toString())
        }
        lastStatus = status
        return status
    }
}
