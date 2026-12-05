package com.nexora.browser.util

import com.nexora.browser.data.GeneratedUserAgent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test

class GeneratedUaCopyTest {

    private fun record(index: Int, targetOs: String) = GeneratedUserAgent(
        id = "record-$index",
        targetOs = targetOs,
        deviceId = "device-$index",
        deviceName = "Device $index",
        osVersion = "15",
        browserFamily = if (targetOs == "ANDROID") "Chrome" else "Safari",
        locale = "en-US",
        userAgent = "UA-STRING-$index",
        databaseVersion = "test",
        runtimeNote = ""
    )

    private fun batch(size: Int): List<GeneratedUserAgent> =
        (0 until size).map { record(it, if (it % 2 == 0) "ANDROID" else "IOS") }

    // B07: the results screen offered only Copy all / Copy Android /
    // Copy iOS, and the preview truncated at 12 records, so one arbitrary
    // record could not be copied with a single action. The per-record Copy
    // action must place exactly that record's own UA string on the
    // clipboard — the string GeneratedUaCopy returns for its index.
    @Test fun eachRecordsCopyTextIsExactlyItsOwnUserAgent() {
        val records = batch(30)
        records.indices.forEach { index ->
            assertEquals("UA-STRING-$index", GeneratedUaCopy.recordText(records, index))
        }
        assertNotEquals(
            GeneratedUaCopy.recordText(records, 3),
            GeneratedUaCopy.recordText(records, 4)
        )
    }

    // The preview shows the first 12 records; records past it — up to the
    // 500-record batch limit — must still be individually copyable.
    @Test fun recordsBeyondThePreviewAreIndividuallyCopyable() {
        val records = batch(500)
        assertEquals("UA-STRING-12", GeneratedUaCopy.recordText(records, 12))
        assertEquals("UA-STRING-499", GeneratedUaCopy.recordText(records, 499))
    }

    // The three pre-existing bulk actions keep their exact behaviour:
    // one UA per line, in batch order.
    @Test fun copyAllTextJoinsEveryRecordInBatchOrder() {
        val records = batch(5)
        assertEquals(
            "UA-STRING-0\nUA-STRING-1\nUA-STRING-2\nUA-STRING-3\nUA-STRING-4",
            GeneratedUaCopy.allText(records)
        )
    }

    @Test fun platformTextKeepsOnlyThatPlatformInBatchOrder() {
        val records = batch(6)
        assertEquals(
            "UA-STRING-0\nUA-STRING-2\nUA-STRING-4",
            GeneratedUaCopy.platformText(records, "ANDROID")
        )
        assertEquals(
            "UA-STRING-1\nUA-STRING-3\nUA-STRING-5",
            GeneratedUaCopy.platformText(records, "IOS")
        )
    }

    @Test fun platformTextForAnAbsentPlatformIsEmpty() {
        val records = listOf(record(0, "ANDROID"), record(1, "ANDROID"))
        assertEquals("", GeneratedUaCopy.platformText(records, "IOS"))
    }
}
