package com.nexora.browser.data.catalogremote

import java.io.File

/**
 * Catalog diagnostics (ChatGPT Item A ruling, 2026-12-05): a small,
 * sanitized record of the last catalog check, persisted inside the
 * catalog-remote module's own storage — beside the activation
 * pointer, never inside a snapshot — and rendered on demand as a
 * JSON report the user can share from Settings.
 *
 * Diagnostics are observational only. The record is written after a
 * check completes, from the check's own outcome plus a read-only
 * re-resolution of the stored catalog; recording never writes the
 * pointer, never touches a snapshot, and can never change what the
 * checker activates or rolls back. A failed check updates the
 * last-attempt record but NEVER overwrites the last-known-good
 * verification summary.
 *
 * Privacy contract: the record and the report contain only catalog
 * state and coarse device/app metadata. They never contain API
 * secrets or tokens, authorization headers, Android ID or serial
 * numbers, profiles, browsing data, settings contents, signing
 * material, or exception dumps — failure detail is limited to an
 * HTTP status, an exception class name, and a single-line sanitized
 * reason string from the pipeline's own fixed templates.
 */

/** One catalog check attempt, as persisted. */
data class CatalogAttemptRecord(
    val atEpochMs: Long,
    /** updated | current | no_release_offered | rejected |
     *  confirmation_required | unavailable | error */
    val outcome: String,
    /** Last HTTP status observed during the attempt, if any. */
    val httpStatus: Int?,
    /** Sanitized transport failure: the exception's class name only. */
    val networkFailure: String?,
    /** verified | failed | not_attempted — see [CatalogDiagnosticsRecorder]. */
    val signatureVerification: String,
    /** Single-line sanitized pipeline reason, when the attempt has one. */
    val reason: String?,
    /** The release the attempt was offered, when its id is known. */
    val offeredReleaseId: String?,
)

/** The last successful end-to-end verification of a stored snapshot. */
data class CatalogVerifiedSummary(
    val atEpochMs: Long,
    val releaseId: String,
    val releaseSequence: Long,
    val signingStatus: String,
    /** Unified-dataset fields; null for legacy-shape snapshots. */
    val datasetSchemaVersion: Long?,
    val datasetChecksum: String?,
    val verifiedTemplates: Long?,
    val candidateTemplates: Long?,
    val deferredTemplates: Long?,
)

/** The active catalog as last observed by a diagnostics recording. */
data class CatalogActiveState(
    val releaseId: String?,
    val releaseSequence: Long?,
    /** remote (a stored snapshot) | bundled (the shipped catalog) | none */
    val source: String,
    /** verified | verification_failed | not_stored */
    val integrity: String,
    /** "current" / "previous" when resolved from storage, else null. */
    val via: String?,
)

/** The whole persisted diagnostics record. */
data class CatalogDiagnosticsState(
    val lastCheck: CatalogAttemptRecord?,
    val lastVerified: CatalogVerifiedSummary?,
    val active: CatalogActiveState,
)

/**
 * Reduce a pipeline reason to a single safe line: first line only,
 * control characters blanked, length capped. The pipeline's reasons
 * are fixed templates with numeric/id interpolations; this is a
 * belt-and-braces bound so nothing unexpected can ride along.
 */
internal fun sanitizeCatalogReason(raw: String): String {
    val firstLine = raw.lineSequence().firstOrNull().orEmpty()
    val cleaned = buildString(firstLine.length) {
        for (c in firstLine) append(if (c < ' ' || c == '\u007F') ' ' else c)
    }
    return cleaned.trim().take(200)
}

/**
 * A fetcher decorator that observes the transport facts diagnostics
 * are allowed to keep: the last HTTP status seen and, on a transport
 * failure, the exception's class name (never its message, which may
 * carry URLs or other detail). Behaviour is otherwise identical to
 * the delegate — every response and exception passes through
 * unchanged, so the pipeline it feeds cannot tell it is there.
 */
class CatalogHttpProbe(private val delegate: CatalogHttpFetcher) : CatalogHttpFetcher {

    @Volatile
    var lastHttpStatus: Int? = null
        private set

    @Volatile
    var lastNetworkFailure: String? = null
        private set

    override fun fetch(url: String, accept: String, maxBytes: Int): CatalogHttpResponse {
        try {
            val response = delegate.fetch(url, accept, maxBytes)
            lastHttpStatus = response.status
            return response
        } catch (e: Exception) {
            lastNetworkFailure = e.javaClass.simpleName
            throw e
        }
    }
}

/**
 * The diagnostics record's file: `diagnostics.json` in the
 * catalog-remote root, written with the same temp-file + rename
 * discipline as the activation pointer so a crash can never leave a
 * torn record. Loading is fail-soft: a missing or corrupt record
 * reads as "no record", never as an exception.
 */
class CatalogDiagnosticsStore(private val rootDir: File) {

    companion object {
        const val FILE_NAME = "diagnostics.json"
    }

    private val file = File(rootDir, FILE_NAME)

    fun load(): CatalogDiagnosticsState? {
        val raw = try {
            if (!file.isFile) return null
            String(file.readBytes(), Charsets.UTF_8)
        } catch (e: Exception) {
            return null
        }
        return try {
            parseState(JsonParser.parseStrict(raw))
        } catch (e: Exception) {
            null
        }
    }

    /** Persist the record whole; throws on IO failure (callers contain it). */
    fun save(state: CatalogDiagnosticsState) {
        if (!rootDir.exists()) rootDir.mkdirs()
        val tmp = File(rootDir, "$FILE_NAME.tmp-${System.nanoTime()}")
        tmp.writeText(CanonicalJson.canonicalize(stateToJson(state)), Charsets.UTF_8)
        if (!tmp.renameTo(file)) {
            tmp.delete()
            throw IllegalStateException("could not commit the catalog diagnostics record")
        }
    }

    private fun parseState(root: JsonValue): CatalogDiagnosticsState? {
        val obj = root.asObjectOrNull() ?: return null
        val active = parseActive(obj["active"]) ?: return null
        val lastCheck = when (val v = obj["lastCheck"]) {
            null, JsonNull -> null
            else -> parseAttempt(v) ?: return null
        }
        val lastVerified = when (val v = obj["lastVerified"]) {
            null, JsonNull -> null
            else -> parseSummary(v) ?: return null
        }
        return CatalogDiagnosticsState(lastCheck, lastVerified, active)
    }

    private fun parseAttempt(value: JsonValue): CatalogAttemptRecord? {
        val obj = value.asObjectOrNull() ?: return null
        val at = obj["atEpochMs"].asSafeLong() ?: return null
        val outcome = obj["outcome"].asStringOrNull() ?: return null
        val signature = obj["signatureVerification"].asStringOrNull() ?: return null
        return CatalogAttemptRecord(
            atEpochMs = at,
            outcome = outcome,
            httpStatus = obj["httpStatus"].asSafeLong()?.toInt(),
            networkFailure = obj["networkFailure"].asStringOrNull(),
            signatureVerification = signature,
            reason = obj["reason"].asStringOrNull(),
            offeredReleaseId = obj["offeredReleaseId"].asStringOrNull(),
        )
    }

    private fun parseSummary(value: JsonValue): CatalogVerifiedSummary? {
        val obj = value.asObjectOrNull() ?: return null
        val at = obj["atEpochMs"].asSafeLong() ?: return null
        val releaseId = obj["releaseId"].asStringOrNull() ?: return null
        val sequence = obj["releaseSequence"].asSafeLong() ?: return null
        val signingStatus = obj["signingStatus"].asStringOrNull() ?: return null
        return CatalogVerifiedSummary(
            atEpochMs = at,
            releaseId = releaseId,
            releaseSequence = sequence,
            signingStatus = signingStatus,
            datasetSchemaVersion = obj["datasetSchemaVersion"].asSafeLong(),
            datasetChecksum = obj["datasetChecksum"].asStringOrNull(),
            verifiedTemplates = obj["verifiedTemplates"].asSafeLong(),
            candidateTemplates = obj["candidateTemplates"].asSafeLong(),
            deferredTemplates = obj["deferredTemplates"].asSafeLong(),
        )
    }

    private fun parseActive(value: JsonValue?): CatalogActiveState? {
        val obj = value.asObjectOrNull() ?: return null
        val source = obj["source"].asStringOrNull() ?: return null
        val integrity = obj["integrity"].asStringOrNull() ?: return null
        return CatalogActiveState(
            releaseId = obj["releaseId"].asStringOrNull(),
            releaseSequence = obj["releaseSequence"].asSafeLong(),
            source = source,
            integrity = integrity,
            via = obj["via"].asStringOrNull(),
        )
    }
}

private fun JsonValue?.asSafeLong(): Long? {
    val n = this.asNumberOrNull() ?: return null
    return if (n.isSafeInteger()) n.longValue() else null
}

private fun strOrNull(value: String?): JsonValue =
    if (value == null) JsonNull else JsonString(value)

private fun longOrNull(value: Long?): JsonValue =
    if (value == null) JsonNull else JsonNumber(value.toDouble())

internal fun attemptToJson(attempt: CatalogAttemptRecord): JsonObject = JsonObject(
    linkedMapOf(
        "atEpochMs" to JsonNumber(attempt.atEpochMs.toDouble()),
        "outcome" to JsonString(attempt.outcome),
        "httpStatus" to longOrNull(attempt.httpStatus?.toLong()),
        "networkFailure" to strOrNull(attempt.networkFailure),
        "signatureVerification" to JsonString(attempt.signatureVerification),
        "reason" to strOrNull(attempt.reason),
        "offeredReleaseId" to strOrNull(attempt.offeredReleaseId),
    )
)

internal fun summaryToJson(summary: CatalogVerifiedSummary): JsonObject = JsonObject(
    linkedMapOf(
        "atEpochMs" to JsonNumber(summary.atEpochMs.toDouble()),
        "releaseId" to JsonString(summary.releaseId),
        "releaseSequence" to JsonNumber(summary.releaseSequence.toDouble()),
        "signingStatus" to JsonString(summary.signingStatus),
        "datasetSchemaVersion" to longOrNull(summary.datasetSchemaVersion),
        "datasetChecksum" to strOrNull(summary.datasetChecksum),
        "verifiedTemplates" to longOrNull(summary.verifiedTemplates),
        "candidateTemplates" to longOrNull(summary.candidateTemplates),
        "deferredTemplates" to longOrNull(summary.deferredTemplates),
    )
)

internal fun activeToJson(active: CatalogActiveState): JsonObject = JsonObject(
    linkedMapOf(
        "releaseId" to strOrNull(active.releaseId),
        "releaseSequence" to longOrNull(active.releaseSequence),
        "source" to JsonString(active.source),
        "integrity" to JsonString(active.integrity),
        "via" to strOrNull(active.via),
    )
)

internal fun stateToJson(state: CatalogDiagnosticsState): JsonObject = JsonObject(
    linkedMapOf(
        "lastCheck" to (state.lastCheck?.let { attemptToJson(it) } ?: JsonNull),
        "lastVerified" to (state.lastVerified?.let { summaryToJson(it) } ?: JsonNull),
        "active" to activeToJson(state.active),
    )
)

/**
 * Records one completed check into the diagnostics store. The
 * attempt record always advances; the last-known-good summary is
 * replaced only when the check itself verified a snapshot — it
 * activated a new one, or it confirmed the stored one as current
 * (the checker resolves and re-verifies the stored baseline as part
 * of the check). The recorder's own re-resolution of storage, which
 * it performs to describe the active catalog's integrity, never
 * refreshes the summary: a failed check leaves the previous
 * summary — and its timestamp — exactly as it was.
 *
 * The attempt's signature outcome is derived from the outcome the
 * pipeline itself reported. Staging verifies the manifest signature
 * at a fixed step: a rejection named "signature verification
 * failed" is a signature failure; the two earlier rejections (asset
 * shape, manifest download) never reached verification; every later
 * rejection, a confirmation hold and an activation all passed it.
 * Outcomes that never fetch a candidate manifest (current, none,
 * unavailable, error before staging) report "not_attempted".
 */
class CatalogDiagnosticsRecorder(
    private val store: CatalogStore,
    private val diagnosticsStore: CatalogDiagnosticsStore,
    private val slots: List<CatalogKeySlot> = CatalogKeys.PUBLIC_KEY_SLOTS,
    private val bundledBaseline: CatalogBaseline? = null,
    private val clock: () -> Long = { System.currentTimeMillis() },
) {

    fun record(status: CatalogCheckStatus, probe: CatalogHttpProbe) {
        if (status is CatalogCheckStatus.Idle) return
        val now = clock()
        val previous = diagnosticsStore.load()
        val resolved = StoredCatalogResolver.resolveStoredCatalog(store, slots)
        val checkVerified = status is CatalogCheckStatus.Current ||
            (status is CatalogCheckStatus.Staged && status.result is StageResult.Activated)
        val verified = if (checkVerified && resolved != null) {
            summaryOf(resolved.snapshot, now)
        } else {
            previous?.lastVerified
        }
        diagnosticsStore.save(
            CatalogDiagnosticsState(
                lastCheck = describeAttempt(status, probe, now),
                lastVerified = verified,
                active = describeActive(resolved),
            )
        )
    }

    private fun describeAttempt(
        status: CatalogCheckStatus,
        probe: CatalogHttpProbe,
        now: Long,
    ): CatalogAttemptRecord {
        var outcome = "error"
        var signature = "not_attempted"
        var reason: String? = null
        var offered: String? = null
        when (status) {
            is CatalogCheckStatus.Staged -> when (val result = status.result) {
                is StageResult.Activated -> {
                    outcome = "updated"
                    signature = "verified"
                    offered = result.releaseId
                }
                is StageResult.ConfirmationRequired -> {
                    outcome = "confirmation_required"
                    signature = "verified"
                    offered = result.releaseId
                }
                is StageResult.Rejected -> {
                    outcome = "rejected"
                    signature = signatureOutcomeOf(result.reason)
                    reason = sanitizeCatalogReason(result.reason)
                }
            }
            is CatalogCheckStatus.Current -> {
                outcome = "current"
                offered = status.releaseId
            }
            is CatalogCheckStatus.None -> {
                outcome = "no_release_offered"
                reason = sanitizeCatalogReason(status.reason)
            }
            is CatalogCheckStatus.Unavailable -> {
                outcome = "unavailable"
                reason = sanitizeCatalogReason(status.reason)
            }
            is CatalogCheckStatus.Error -> {
                outcome = "error"
                reason = sanitizeCatalogReason(status.reason)
            }
            CatalogCheckStatus.Idle -> Unit // unreachable: record() returns first
        }
        return CatalogAttemptRecord(
            atEpochMs = now,
            outcome = outcome,
            httpStatus = probe.lastHttpStatus,
            networkFailure = probe.lastNetworkFailure,
            signatureVerification = signature,
            reason = reason,
            offeredReleaseId = offered,
        )
    }

    private fun signatureOutcomeOf(rejectionReason: String): String = when {
        rejectionReason.startsWith("signature verification failed") -> "failed"
        rejectionReason == "manifest download failed" ||
            rejectionReason == "catalog release does not carry exactly the expected assets" ->
            "not_attempted"
        else -> "verified"
    }

    private fun describeActive(resolved: ResolvedCatalog?): CatalogActiveState {
        if (resolved != null) {
            return CatalogActiveState(
                releaseId = resolved.snapshot.releaseId,
                releaseSequence = resolved.snapshot.releaseSequence,
                source = "remote",
                integrity = "verified",
                via = resolved.via,
            )
        }
        val pointer = store.readPointer()
        if (pointer != null) {
            return CatalogActiveState(
                releaseId = pointer.activeReleaseId,
                releaseSequence = pointer.releaseSequence,
                source = "remote",
                integrity = "verification_failed",
                via = null,
            )
        }
        if (bundledBaseline != null) {
            return CatalogActiveState(
                releaseId = bundledBaseline.releaseId,
                releaseSequence = bundledBaseline.releaseSequence,
                source = "bundled",
                integrity = "not_stored",
                via = null,
            )
        }
        return CatalogActiveState(null, null, "none", "not_stored", null)
    }

    private fun summaryOf(
        snapshot: CatalogSnapshotSummary,
        atEpochMs: Long,
    ): CatalogVerifiedSummary {
        val ua = snapshot.artifacts["uaCatalog"]
        return CatalogVerifiedSummary(
            atEpochMs = atEpochMs,
            releaseId = snapshot.releaseId,
            releaseSequence = snapshot.releaseSequence,
            signingStatus = snapshot.signingStatus,
            datasetSchemaVersion = ua?.schemaVersion,
            datasetChecksum = ua?.datasetChecksum,
            verifiedTemplates = ua?.verifiedTemplates,
            candidateTemplates = ua?.candidateTemplates,
            deferredTemplates = ua?.deferredTemplates,
        )
    }
}

/** Coarse device metadata for the report (no identifiers). */
data class CatalogDeviceInfo(
    val manufacturer: String,
    val model: String,
    val androidVersion: String,
    val apiLevel: Int,
)

/** App metadata for the report, including the installed base APK's
 *  SHA-256 so a report can be tied to the exact binary that ran. */
data class CatalogAppInfo(
    val versionName: String,
    val versionCode: Long,
    val baseApkSha256: String,
)

/**
 * The shareable diagnostics report. Field set is a fixed allowlist —
 * the builder constructs exactly these fields and nothing else can
 * enter the document.
 *
 * Honesty fields: `onDeviceVerification.tamperTest` is "not_run"
 * unless an on-device tamper test has actually been performed (JVM
 * and CI tamper tests do not count), and `snapshotPreservation`
 * states plainly that preservation of the active snapshot was
 * established by manual inspection, not automatic verification.
 * Both are constants of this builder: nothing in the app sets them
 * to anything else.
 */
object CatalogDiagnosticsReport {

    const val REPORT_NAME = "nexora-catalog-diagnostics"
    const val REPORT_VERSION = 1L
    const val TAMPER_TEST_NOT_RUN = "not_run"
    const val PRESERVATION_MANUAL_ONLY = "manual_inspection_only"

    private val NO_ACTIVE = CatalogActiveState(null, null, "none", "not_stored", null)

    fun buildJson(
        state: CatalogDiagnosticsState?,
        device: CatalogDeviceInfo,
        app: CatalogAppInfo,
        catalogSource: String,
        generatedAtEpochMs: Long,
    ): JsonObject = JsonObject(
        linkedMapOf(
            "report" to JsonString(REPORT_NAME),
            "reportVersion" to JsonNumber(REPORT_VERSION.toDouble()),
            "generatedAtEpochMs" to JsonNumber(generatedAtEpochMs.toDouble()),
            "device" to JsonObject(
                linkedMapOf(
                    "manufacturer" to JsonString(device.manufacturer),
                    "model" to JsonString(device.model),
                    "androidVersion" to JsonString(device.androidVersion),
                    "apiLevel" to JsonNumber(device.apiLevel.toDouble()),
                )
            ),
            "app" to JsonObject(
                linkedMapOf(
                    "versionName" to JsonString(app.versionName),
                    "versionCode" to JsonNumber(app.versionCode.toDouble()),
                    "baseApkSha256" to JsonString(app.baseApkSha256),
                )
            ),
            "catalogSource" to JsonString(catalogSource),
            "catalog" to JsonObject(
                linkedMapOf(
                    "lastCheck" to (state?.lastCheck?.let { attemptToJson(it) } ?: JsonNull),
                    "lastVerified" to (state?.lastVerified?.let { summaryToJson(it) } ?: JsonNull),
                    "active" to activeToJson(state?.active ?: NO_ACTIVE),
                )
            ),
            "onDeviceVerification" to JsonObject(
                linkedMapOf(
                    "tamperTest" to JsonString(TAMPER_TEST_NOT_RUN),
                    "snapshotPreservation" to JsonString(PRESERVATION_MANUAL_ONLY),
                )
            ),
        )
    )

    fun build(
        state: CatalogDiagnosticsState?,
        device: CatalogDeviceInfo,
        app: CatalogAppInfo,
        catalogSource: String,
        generatedAtEpochMs: Long,
    ): String = CanonicalJson.canonicalize(
        buildJson(state, device, app, catalogSource, generatedAtEpochMs)
    )
}
