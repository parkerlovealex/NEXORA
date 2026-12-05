package com.nexora.browser.util

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

class DownloadDestinationsTest {
    @get:Rule val folder = TemporaryFolder()

    // A19: two downloads of the same filename started together were
    // both handed the same destination because nothing reserved the
    // name during selection; one then failed at finalization.
    @Test fun simultaneousDownloadsWithIdenticalFilenamesGetDifferentDestinations() {
        val first = DownloadDestinations.reserve(folder.root, "report.pdf")
        val second = DownloadDestinations.reserve(folder.root, "report.pdf")
        assertNotEquals(first.absolutePath, second.absolutePath)
        assertEquals("report.pdf", first.name)
        assertEquals("report (1).pdf", second.name)
        DownloadDestinations.release(first)
        DownloadDestinations.release(second)
    }

    @Test fun anExistingFileOnDiskIsSkipped() {
        File(folder.root, "report.pdf").writeText("old")
        val reserved = DownloadDestinations.reserve(folder.root, "report.pdf")
        assertEquals("report (1).pdf", reserved.name)
        DownloadDestinations.release(reserved)
    }

    @Test fun aReleasedDestinationCanBeReservedAgain() {
        val first = DownloadDestinations.reserve(folder.root, "report.pdf")
        DownloadDestinations.release(first)
        val second = DownloadDestinations.reserve(folder.root, "report.pdf")
        assertEquals(first.absolutePath, second.absolutePath)
        DownloadDestinations.release(second)
    }

    @Test fun concurrentReservationsNeverCollide() {
        val threads = 16
        val pool = Executors.newFixedThreadPool(threads)
        val start = CountDownLatch(1)
        try {
            val futures = (1..threads).map {
                pool.submit<File> {
                    start.await()
                    DownloadDestinations.reserve(folder.root, "report.pdf")
                }
            }
            start.countDown()
            val files = futures.map { it.get(30, TimeUnit.SECONDS) }
            assertEquals(threads, files.map { it.absolutePath }.toSet().size)
            files.forEach { DownloadDestinations.release(it) }
        } finally {
            pool.shutdownNow()
        }
        assertTrue(true)
    }
}
