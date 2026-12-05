package com.nexora.browser.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.util.concurrent.CyclicBarrier
import kotlin.concurrent.thread

class DeviceDataUpdaterFilesTest {
    @get:Rule val directory = TemporaryFolder()

    private fun current(dir: File) = File(dir, "devices-updated.json")
    private fun previous(dir: File) = File(dir, "devices-previous.json")

    // A14: concurrent refreshes stage through one shared temp file, so two
    // overlapping activations can rename a torn mix of both payloads into
    // the current snapshot.
    @Test fun concurrentActivationsNeverMixPayloads() {
        val dir = directory.root
        val payloadA = "A".repeat(300_000)
        val payloadB = "B".repeat(300_000)
        assertTrue(DeviceDataUpdater.activate(dir, payloadA, null))
        val barrier = CyclicBarrier(2)
        val first = thread {
            barrier.await()
            repeat(30) { DeviceDataUpdater.activate(dir, payloadA, null) }
        }
        val second = thread {
            barrier.await()
            repeat(30) { DeviceDataUpdater.activate(dir, payloadB, null) }
        }
        first.join()
        second.join()
        val installed = current(dir).readText()
        assertTrue(
            "current snapshot is a torn mix of two payloads",
            installed == payloadA || installed == payloadB
        )
        val retained = previous(dir).readText()
        assertTrue(
            "previous snapshot is a torn mix of two payloads",
            retained == payloadA || retained == payloadB
        )
    }

    // A14, deterministic case: a stale download temp left behind by an
    // interrupted refresh sits in the same directory. Rollback mistook that
    // file for its swap and copied the partial download over the previous
    // snapshot.
    @Test fun rollbackIgnoresAStaleDownloadTemp() {
        val dir = directory.root
        previous(dir).writeText("RETAINED-CATALOG")
        File(dir, "devices-download.tmp").writeText("PARTIAL-DOWNLOAD")
        assertTrue(DeviceDataUpdater.rollbackFiles(dir))
        assertEquals("RETAINED-CATALOG", current(dir).readText())
        assertEquals("RETAINED-CATALOG", previous(dir).readText())
    }

    // A15: on the very first download there is no current file to retain,
    // so no rollback copy was kept and the first update could never be
    // undone through Settings. The catalog that was active before the
    // download (the bundled one) is the state rollback must restore.
    @Test fun firstDownloadRetainsThePreviouslyActiveCatalogForRollback() {
        val dir = directory.root
        assertTrue(DeviceDataUpdater.activate(dir, "NEW-CATALOG", "BUNDLED-CATALOG"))
        assertEquals("NEW-CATALOG", current(dir).readText())
        assertEquals("BUNDLED-CATALOG", previous(dir).readText())
        assertTrue(DeviceDataUpdater.rollbackFiles(dir))
        assertEquals("BUNDLED-CATALOG", current(dir).readText())
    }

    // A15: the rollback copy is written before the new snapshot is
    // installed, so even when the first download is interrupted midway
    // (rollback copy present, new snapshot never installed) rollback can
    // still restore the previously active catalog.
    @Test fun rollbackWorksWhenTheFirstDownloadWasInterrupted() {
        val dir = directory.root
        previous(dir).writeText("BUNDLED-CATALOG")
        assertTrue(DeviceDataUpdater.rollbackFiles(dir))
        assertEquals("BUNDLED-CATALOG", current(dir).readText())
    }

    // A15: once a downloaded snapshot exists, it — not the original
    // bundled text — is what the next update retains for rollback.
    @Test fun laterDownloadsRetainTheSupersededSnapshot() {
        val dir = directory.root
        assertTrue(DeviceDataUpdater.activate(dir, "V1", "BUNDLED-CATALOG"))
        assertTrue(DeviceDataUpdater.activate(dir, "V2", "V1"))
        assertEquals("V2", current(dir).readText())
        assertEquals("V1", previous(dir).readText())
    }

    // A14: rollback used the same temp file as activation, so a rollback
    // overlapping a refresh could copy a half-written download into the
    // previous snapshot (or lose the swap entirely).
    @Test fun concurrentActivationAndRollbackDoNotShareTempData() {
        val dir = directory.root
        val first = "1".repeat(200_000)
        val second = "2".repeat(200_000)
        assertTrue(DeviceDataUpdater.activate(dir, first, null))
        assertTrue(DeviceDataUpdater.activate(dir, second, null))
        assertEquals(second, current(dir).readText())
        assertEquals(first, previous(dir).readText())
        val barrier = CyclicBarrier(2)
        val refresher = thread {
            barrier.await()
            repeat(30) { DeviceDataUpdater.activate(dir, second, null) }
        }
        val rollbacker = thread {
            barrier.await()
            repeat(30) { DeviceDataUpdater.rollbackFiles(dir) }
        }
        refresher.join()
        rollbacker.join()
        val installed = current(dir).readText()
        assertTrue(
            "current snapshot holds a complete known payload",
            installed == first || installed == second
        )
        val retained = previous(dir).readText()
        assertTrue(
            "previous snapshot holds a complete known payload",
            retained == first || retained == second
        )
    }
}
