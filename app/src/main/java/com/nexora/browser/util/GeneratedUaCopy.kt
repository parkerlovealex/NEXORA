package com.nexora.browser.util

import com.nexora.browser.data.GeneratedUserAgent

/**
 * The exact clipboard text for the User-Agent Generator's copy actions
 * (B07). The per-record Copy buttons in the "View all records" list and
 * the three bulk actions all take their text from here, so the string a
 * control copies is the string this object returns for that selection.
 */
object GeneratedUaCopy {

    /** The string the per-record Copy action copies for records[index]. */
    fun recordText(records: List<GeneratedUserAgent>, index: Int): String =
        records[index].userAgent

    /** Copy all: every record's UA, one per line, in batch order. */
    fun allText(records: List<GeneratedUserAgent>): String =
        records.joinToString("\n") { it.userAgent }

    /** Copy Android / Copy iOS: only that platform's UAs, one per line, in batch order. */
    fun platformText(records: List<GeneratedUserAgent>, targetOs: String): String =
        records.filter { it.targetOs == targetOs }.joinToString("\n") { it.userAgent }
}
