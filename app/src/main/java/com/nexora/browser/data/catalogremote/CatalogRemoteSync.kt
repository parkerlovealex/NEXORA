package com.nexora.browser.data.catalogremote

import android.content.Context
import java.io.File
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread

/**
 * The catalog release this build ships with, in the signed-catalog
 * lineage: release 2026.12.02.1, sequence 4. The unified consumer
 * sequences every candidate against it until a stored snapshot
 * supersedes it. The value is fail-safe, not load-bearing: if it
 * ever disagreed with the publisher's lineage, staging would reject
 * the candidate on sequence mismatch and store nothing.
 */
val CATALOG_REMOTE_BUNDLED_BASELINE = CatalogBaseline("2026.12.02.1", 4, "bundled")

/**
 * The testable core of the one catalog-remote integration hook.
 * One instance runs the consumer pipeline — discovery, download,
 * signature and snapshot verification, per-sequence storage with
 * atomic activation — at most once; a repeat trigger is a no-op
 * that reports the first run's status. Every failure mode of the
 * pipeline (network, signature, checksum, storage) is contained:
 * [runOnce] returns a [CatalogCheckStatus] and never throws, and a
 * failed cycle leaves the previously active snapshot and all other
 * app state exactly as they were.
 */
class CatalogRemoteSyncCore(
    private val store: CatalogStore,
    private val slots: List<CatalogKeySlot> = CatalogKeys.PUBLIC_KEY_SLOTS,
    private val fetcher: CatalogHttpFetcher = HttpUrlConnectionFetcher,
    private val bundledBaseline: CatalogBaseline? = CATALOG_REMOTE_BUNDLED_BASELINE,
    private val discover: (CatalogHttpFetcher) -> CatalogDiscoveryResult =
        { CatalogDiscovery.discoverCatalogRelease(it) },
    private val diagnosticsStore: CatalogDiagnosticsStore? = null,
    private val clock: () -> Long = { System.currentTimeMillis() },
) {
    private val started = AtomicBoolean(false)

    @Volatile
    var lastStatus: CatalogCheckStatus = CatalogCheckStatus.Idle
        private set

    fun runOnce(): CatalogCheckStatus {
        if (!started.compareAndSet(false, true)) return lastStatus
        // Diagnostics observe the check through a fetcher probe and a
        // post-check recording; both are strictly observational — the
        // probe passes every response and exception through unchanged,
        // and a recording failure is contained here so it can never
        // fault or alter the check it describes.
        val probe = if (diagnosticsStore != null) CatalogHttpProbe(fetcher) else null
        val status = try {
            CatalogUpdateChecker(store, slots, probe ?: fetcher, bundledBaseline, discover)
                .checkNow()
        } catch (t: Throwable) {
            // The checker already contains Exceptions; this boundary
            // additionally absorbs Errors so the hook can never fault
            // its caller.
            CatalogCheckStatus.Error(t.message ?: t.toString())
        }
        lastStatus = status
        if (diagnosticsStore != null && probe != null) {
            try {
                CatalogDiagnosticsRecorder(store, diagnosticsStore, slots, bundledBaseline, clock)
                    .record(status, probe)
            } catch (_: Throwable) {
                // Diagnostics are best-effort only.
            }
        }
        return status
    }
}

/**
 * Android entry point for the hook, invoked once from
 * [com.nexora.browser.NexoraApp.onCreate] beside the legacy catalog
 * auto-check. It only builds the process-wide [CatalogRemoteSyncCore]
 * over the app's private catalog-remote directory and runs it on a
 * background thread. Nothing here can throw into app startup, and
 * the legacy [com.nexora.browser.data.DeviceDataUpdater] flow is
 * not touched in any way.
 */
object CatalogRemoteSync {

    private const val STORE_DIR_NAME = "catalog-remote"

    @Volatile
    private var core: CatalogRemoteSyncCore? = null

    fun maybeCheck(context: Context) {
        try {
            val target = coreFor(context)
            thread(name = "nexora-catalog-remote-check") {
                try {
                    target.runOnce()
                } catch (_: Throwable) {
                    // Contained by design; runOnce already never throws.
                }
            }
        } catch (_: Throwable) {
            // The hook must never break app startup.
        }
    }

    /** The persisted diagnostics record for the export action, or
     *  null when no check has been recorded (or the record cannot be
     *  read). Read-only; never triggers a check. */
    fun loadDiagnostics(context: Context): CatalogDiagnosticsState? {
        return try {
            CatalogDiagnosticsStore(
                File(context.applicationContext.filesDir, STORE_DIR_NAME)
            ).load()
        } catch (_: Throwable) {
            null
        }
    }

    private fun coreFor(context: Context): CatalogRemoteSyncCore {
        core?.let { return it }
        synchronized(this) {
            core?.let { return it }
            val root = File(context.applicationContext.filesDir, STORE_DIR_NAME)
            val created = CatalogRemoteSyncCore(
                store = CatalogStore(root),
                diagnosticsStore = CatalogDiagnosticsStore(root),
            )
            core = created
            return created
        }
    }
}
