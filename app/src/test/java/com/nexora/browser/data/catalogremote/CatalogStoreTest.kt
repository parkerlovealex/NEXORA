package com.nexora.browser.data.catalogremote

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class CatalogStoreTest {

    @get:Rule
    val directory = TemporaryFolder()

    private fun store(): CatalogStore = CatalogStore(File(directory.root, "catalog-remote"))

    private fun stageReal(store: CatalogStore): StageResult =
        CatalogStaging.stageCatalogUpdate(
            MapAssetSource(CatalogTestSupport.seq5Assets()),
            CatalogTestSupport.SEQ5_RELEASE_ID,
            CatalogBaseline("2026.12.02.1", 4, "bundled"),
            store,
        )

    @Test
    fun snapshotAndPointerRoundTrip() {
        val store = store()
        val files = mapOf(
            "catalog-manifest.json" to "{\"a\":1}".toByteArray(),
            "devices.json" to "[]".toByteArray(),
        )
        store.writeSnapshot("2027.01.01.1", files)
        val read = store.readSnapshotFiles("2027.01.01.1", listOf("catalog-manifest.json", "devices.json"))
        assertTrue(read != null)
        assertTrue(read!!.getValue("devices.json").contentEquals("[]".toByteArray()))
        assertEquals(listOf("2027.01.01.1"), store.listSnapshotIds())
        assertEquals(null, store.readSnapshotFiles("2027.01.01.1", listOf("ua_templates.json")))

        store.writePointer(CatalogPointer("2027.01.01.1", 5, null))
        val pointer = store.readPointer()
        assertEquals("2027.01.01.1", pointer?.activeReleaseId)
        assertEquals(5L, pointer?.releaseSequence)
        assertEquals(null, pointer?.previousReleaseId)
    }

    @Test
    fun corruptPointerReadsAsNoPointer() {
        val store = store()
        val root = File(directory.root, "catalog-remote")
        root.mkdirs()
        File(root, "pointer.json").writeText("{\"activeReleaseId\": 42}")
        assertEquals(null, store.readPointer())
        File(root, "pointer.json").writeText("not json at all")
        assertEquals(null, store.readPointer())
        File(root, "pointer.json").writeText(
            "{\"activeReleaseId\":\"../../etc\",\"releaseSequence\":5,\"previousReleaseId\":null}"
        )
        assertEquals(null, store.readPointer())
    }

    @Test
    fun corruptStoredSnapshotIsRejectedOnLoad() {
        val store = store()
        assertTrue(stageReal(store) is StageResult.Activated)
        // Corrupt one stored artifact after activation.
        val devices = File(
            directory.root,
            "catalog-remote/snap/${CatalogTestSupport.SEQ5_RELEASE_ID}/devices.json",
        )
        val bytes = devices.readBytes()
        bytes[10] = (bytes[10] + 1).toByte()
        devices.writeBytes(bytes)
        // The resolver trusts nothing it reads: no previous exists,
        // so resolution yields nothing rather than the corrupt data.
        assertEquals(null, StoredCatalogResolver.resolveStoredCatalog(store))
    }

    @Test
    fun discardRemovesSnapshot() {
        val store = store()
        store.writeSnapshot(
            "2027.01.01.1",
            mapOf("devices.json" to "[]".toByteArray()),
        )
        store.discardSnapshot("2027.01.01.1")
        assertEquals(emptyList<String>(), store.listSnapshotIds())
        assertEquals(null, store.readSnapshotFiles("2027.01.01.1", listOf("devices.json")))
    }

    @Test
    fun unrelatedFilesSurviveStagingAndGc() {
        val root = File(directory.root, "catalog-remote")
        root.mkdirs()
        val unrelated = File(root, "profile-data.json")
        unrelated.writeText("{\"profiles\":[]}")
        val otherDir = File(directory.root, "other-feature")
        otherDir.mkdirs()
        val otherFile = File(otherDir, "state.bin")
        otherFile.writeBytes(byteArrayOf(1, 2, 3))

        val store = store()
        assertTrue(stageReal(store) is StageResult.Activated)

        assertEquals("{\"profiles\":[]}", unrelated.readText())
        assertTrue(otherFile.readBytes().contentEquals(byteArrayOf(1, 2, 3)))
    }

    @Test
    fun failedWriteLeavesNoPartialSnapshot() {
        val store = store()
        // A file name outside the catalog set must fail the write.
        try {
            store.writeSnapshot(
                "2027.01.01.1",
                mapOf(
                    "devices.json" to "[]".toByteArray(),
                    "rogue.json" to "{}".toByteArray(),
                ),
            )
            org.junit.Assert.fail("write should have thrown")
        } catch (expected: IllegalArgumentException) {
            // The devices.json written before the failure is rolled back.
            assertEquals(null, store.readSnapshotFiles("2027.01.01.1", listOf("devices.json")))
        }
    }
}
