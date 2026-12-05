package com.nexora.browser.ui

/**
 * Decides whether a Home bottom-navigation event should scroll the
 * dashboard to the top (DT-TILES).
 *
 * A genuine user tap on Home scrolls to the top. The programmatic
 * re-selection MainActivity performs in onResume must not: the
 * dashboard keeps whatever scroll position it had when the user left
 * for a feature page. The programmatic window is bracketed by
 * [beginProgrammaticHomeSelection] / [endProgrammaticHomeSelection];
 * the nav listeners consult [shouldScrollHomeToTop], which consumes
 * the suppression, and any suppression the selection never consumed is
 * dropped by the end call so a later genuine tap can never be
 * swallowed.
 */
class HomeScrollGate {
    private var suppressNextHomeScroll = false

    /** Call immediately before programmatically selecting Home. */
    fun beginProgrammaticHomeSelection() {
        suppressNextHomeScroll = true
    }

    /** Call immediately after the programmatic selection returns. */
    fun endProgrammaticHomeSelection() {
        suppressNextHomeScroll = false
    }

    /** Consulted by the Home selection/reselection handlers. */
    fun shouldScrollHomeToTop(): Boolean {
        val suppressed = suppressNextHomeScroll
        suppressNextHomeScroll = false
        return !suppressed
    }
}
