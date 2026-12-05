package com.nexora.browser.util

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CleanupCompletionTest {

    // A12: callers used to report "cleared" immediately — even when the
    // synchronous cleanup threw, and before the asynchronous cookie
    // removal had completed (its callback was passed as null).
    @Test fun successIsReportedOnlyAfterBothPartsComplete() {
        var calls = 0
        var reported: Boolean? = null
        val completion = CleanupCompletion { ok -> calls++; reported = ok }
        completion.syncFinished(true)
        assertEquals(0, calls)
        completion.cookiesFinished()
        assertEquals(1, calls)
        assertEquals(true, reported)
    }

    @Test fun aSyncFailureIsReportedAsFailureAndFiresExactlyOnce() {
        var calls = 0
        var reported: Boolean? = null
        val completion = CleanupCompletion { ok -> calls++; reported = ok }
        completion.syncFinished(false)
        assertEquals(1, calls)
        assertEquals(false, reported)
        // A late cookie callback must not flip the outcome or fire again.
        completion.cookiesFinished()
        assertEquals(1, calls)
        assertEquals(false, reported)
    }

    @Test fun aFailureAfterTheCookieCallbackStillReportsFailure() {
        var calls = 0
        var reported: Boolean? = null
        val completion = CleanupCompletion { ok -> calls++; reported = ok }
        completion.cookiesFinished()
        assertEquals(0, calls)
        completion.syncFinished(false)
        assertEquals(1, calls)
        assertEquals(false, reported)
    }

    @Test fun duplicateCookieCallbacksDoNotFireTwice() {
        var calls = 0
        val completion = CleanupCompletion { calls++ }
        completion.syncFinished(true)
        completion.cookiesFinished()
        completion.cookiesFinished()
        assertEquals(1, calls)
        assertTrue(true)
    }

    @Test fun nothingIsReportedWhileTheCookieRemovalIsStillPending() {
        var reported = false
        val completion = CleanupCompletion { reported = true }
        completion.syncFinished(true)
        assertFalse(reported)
    }
}
