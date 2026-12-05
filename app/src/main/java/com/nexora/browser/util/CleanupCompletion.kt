package com.nexora.browser.util

/**
 * Combines the synchronous part of a browsing-data cleanup with the
 * asynchronous cookie-removal callback so the caller reports the real
 * outcome, exactly once (A12). Success is reported only after both parts
 * completed and the synchronous part did not fail; a synchronous failure
 * is reported immediately and cannot be flipped by a late callback.
 */
internal class CleanupCompletion(private val onComplete: (Boolean) -> Unit) {
    private var syncSucceeded = false
    private var cookieCallbackFired = false
    private var fired = false

    fun syncFinished(ok: Boolean) {
        if (fired) return
        if (!ok) {
            fire(false)
            return
        }
        syncSucceeded = true
        maybeFire()
    }

    fun cookiesFinished() {
        if (fired) return
        cookieCallbackFired = true
        maybeFire()
    }

    private fun maybeFire() {
        if (syncSucceeded && cookieCallbackFired) fire(true)
    }

    private fun fire(ok: Boolean) {
        fired = true
        onComplete(ok)
    }
}
