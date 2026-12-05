package com.nexora.browser.data.catalogremote

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.util.concurrent.atomic.AtomicInteger

/**
 * The one integration hook for the unified-catalog consumer:
 * [CatalogRemoteSyncCore.runOnce] must drive the full pipeline
 * (discovery -> download -> verify -> store) exactly once per
 * trigger, and must leave every piece of existing state untouched
 * on any failure. The Android glue ([CatalogRemoteSync]) only
 * builds this core from a Context and calls it on a background
 * thread; all behaviour lives here so it is JVM-testable.
 */
class CatalogRemoteSyncTest {

    @get:Rule
    val directory = TemporaryFolder()

    private fun store(name: String = "catalog-remote") = CatalogStore(File(directory.root, name))

    /** Serves one GitHub "latest release" document plus its assets,
     *  exactly like the discovery tests, and counts discovery calls. */
    private class FakeGitHubFetcher(
        private val releaseId: String,
        private val assets: Map<String, ByteArray>,
    ) : CatalogHttpFetcher {
        val discoveryCalls = AtomicInteger(0)

        override fun fetch(url: String, accept: String, maxBytes: Int): CatalogHttpResponse {
            if (url == CatalogDiscovery.RELEASES_ENDPOINT) {
                discoveryCalls.incrementAndGet()
                val entries = assets.entries.joinToString(",") { (name, bytes) ->
                    "{\"name\":\"$name\",\"size\":${bytes.size}," +
                        "\"browser_download_url\":\"https://github.com/dl/$name\"}"
                }
                val json = "{\"tag_name\":\"catalog-$releaseId\",\"draft\":false," +
                    "\"prerelease\":false,\"assets\":[$entries]}"
                return CatalogHttpResponse(200, url, json.toByteArray(Charsets.UTF_8))
            }
            val name = url.substringAfterLast('/')
            val bytes = assets[name] ?: return CatalogHttpResponse(404, url, ByteArray(0))
            return CatalogHttpResponse(200, url, bytes)
        }
    }

    @Test
    fun hookRunsFullPipelineAndActivatesRealPackage() {
        val store = store()
        val fetcher = FakeGitHubFetcher(
            CatalogTestSupport.SEQ5_RELEASE_ID, CatalogTestSupport.seq5Assets(),
        )
        val core = CatalogRemoteSyncCore(store = store, fetcher = fetcher)

        val status = core.runOnce()

        assertTrue("got $status", status is CatalogCheckStatus.Staged)
        val staged = status as CatalogCheckStatus.Staged
        assertTrue("got ${staged.result}", staged.result is StageResult.Activated)
        val pointer = store.readPointer()
        assertEquals(CatalogTestSupport.SEQ5_RELEASE_ID, pointer?.activeReleaseId)
        assertEquals(5L, pointer?.releaseSequence)
        val resolved = StoredCatalogResolver.resolveStoredCatalog(store)
        assertEquals(CatalogTestSupport.SEQ5_RELEASE_ID, resolved?.snapshot?.releaseId)
        // Stored bytes are the served bytes, byte for byte.
        val stored = store.readSnapshotFiles(
            CatalogTestSupport.SEQ5_RELEASE_ID, CatalogStore.FILE_NAMES,
        )
        assertTrue(stored != null)
        for ((name, bytes) in CatalogTestSupport.seq5Assets()) {
            assertTrue("stored $name differs", stored!!.getValue(name).contentEquals(bytes))
        }
    }

    @Test
    fun hookWithTamperedPackageLeavesActiveSnapshotUntouched() {
        val store = store()
        // Phase 1: the real seq-5 package activates through the hook.
        val good = CatalogRemoteSyncCore(
            store = store,
            fetcher = FakeGitHubFetcher(
                CatalogTestSupport.SEQ5_RELEASE_ID, CatalogTestSupport.seq5Assets(),
            ),
        )
        assertTrue(good.runOnce() is CatalogCheckStatus.Staged)
        val pointerBefore = store.readPointer()
        val bytesBefore = store.readSnapshotFiles(
            CatalogTestSupport.SEQ5_RELEASE_ID, CatalogStore.FILE_NAMES,
        )

        // Phase 2: a seq-6 release, validly signed, but one artifact
        // byte flipped after signing — integrity must fail and the
        // active seq-5 snapshot must survive byte for byte.
        val keyPair = CatalogTestSupport.generateKeyPair()
        val release = CatalogTestSupport.buildRelease(
            releaseId = "2026.12.06.1", sequence = 6, keyPair = keyPair,
        )
        val tampered = LinkedHashMap(release.assets)
        val devices = tampered.getValue("devices.json").copyOf()
        devices[devices.size / 2] = (devices[devices.size / 2] + 1).toByte()
        tampered["devices.json"] = devices
        val bad = CatalogRemoteSyncCore(
            store = store,
            slots = release.slots,
            fetcher = FakeGitHubFetcher(release.releaseId, tampered),
        )
        val status = bad.runOnce()

        assertTrue("got $status", status is CatalogCheckStatus.Staged)
        val result = (status as CatalogCheckStatus.Staged).result
        assertTrue("got $result", result is StageResult.Rejected)
        assertEquals(pointerBefore, store.readPointer())
        val bytesAfter = store.readSnapshotFiles(
            CatalogTestSupport.SEQ5_RELEASE_ID, CatalogStore.FILE_NAMES,
        )
        assertTrue(bytesAfter != null)
        for ((name, bytes) in bytesBefore!!) {
            assertTrue("active $name changed", bytesAfter!!.getValue(name).contentEquals(bytes))
        }
        assertFalse(
            "tampered release must not be stored",
            store.listSnapshotIds().contains(release.releaseId),
        )
    }

    @Test
    fun hookWithNetworkFailureSwallowsAndLeavesStateUntouched() {
        val store = store()
        val failing = object : CatalogHttpFetcher {
            override fun fetch(url: String, accept: String, maxBytes: Int): CatalogHttpResponse {
                throw RuntimeException("simulated network failure")
            }
        }
        val core = CatalogRemoteSyncCore(store = store, fetcher = failing)

        // Must return a status, never throw.
        val status = core.runOnce()

        assertTrue("got $status", status is CatalogCheckStatus.None || status is CatalogCheckStatus.Error)
        assertEquals(null, store.readPointer())
        assertTrue(store.listSnapshotIds().isEmpty())
    }

    @Test
    fun hookFiresExactlyOncePerTrigger() {
        val store = store()
        val fetcher = FakeGitHubFetcher(
            CatalogTestSupport.SEQ5_RELEASE_ID, CatalogTestSupport.seq5Assets(),
        )
        val core = CatalogRemoteSyncCore(store = store, fetcher = fetcher)

        val first = core.runOnce()
        assertTrue("got $first", first is CatalogCheckStatus.Staged)
        assertEquals("one trigger = one discovery cycle", 1, fetcher.discoveryCalls.get())

        // A repeat trigger on the same hook is a no-op: the pipeline
        // does not run twice and the stored state does not change.
        val pointerBefore = store.readPointer()
        val second = core.runOnce()
        assertEquals(1, fetcher.discoveryCalls.get())
        assertEquals(pointerBefore, store.readPointer())
        assertEquals(first, second)
    }
}
