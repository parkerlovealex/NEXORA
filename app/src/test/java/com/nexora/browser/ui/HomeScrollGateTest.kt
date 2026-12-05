package com.nexora.browser.ui

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * DT-TILES regression tests. Returning from a feature page runs
 * MainActivity.onResume, which re-selects Home programmatically; that
 * selection used to scroll the dashboard back to the top every time.
 * The gate is the decision the nav listeners consult: programmatic
 * selections never scroll, genuine user taps still do.
 */
class HomeScrollGateTest {

    // (a) A programmatic Home selection (the onResume path) must not
    // request the scroll-to-top.
    @Test fun programmaticHomeSelectionRequestsNoScroll() {
        val gate = HomeScrollGate()
        gate.beginProgrammaticHomeSelection()
        assertFalse(gate.shouldScrollHomeToTop())
        gate.endProgrammaticHomeSelection()
    }

    // (b) A genuine user tap on Home keeps the scroll-to-top behaviour.
    @Test fun genuineHomeTapScrollsToTop() {
        val gate = HomeScrollGate()
        assertTrue(gate.shouldScrollHomeToTop())
    }

    // (c) The full return-from-feature sequence: the dashboard sits at
    // a scrolled position, onResume re-selects Home programmatically,
    // and the position survives untouched.
    @Test fun returnFromFeaturePreservesScrollPosition() {
        val gate = HomeScrollGate()
        var scrollY = 640
        // What the nav listener does with the gate's answer.
        fun onHomeNavEvent() {
            if (gate.shouldScrollHomeToTop()) scrollY = 0
        }
        // MainActivity.onResume: refresh + programmatic re-selection.
        gate.beginProgrammaticHomeSelection()
        onHomeNavEvent()
        gate.endProgrammaticHomeSelection()
        assertEquals(640, scrollY)
        // The suppression is spent: a genuine tap right after scrolls.
        onHomeNavEvent()
        assertEquals(0, scrollY)
    }

    // A programmatic selection that fires no nav event at all must not
    // leak its suppression into the next genuine tap.
    @Test fun unconsumedSuppressionDoesNotLeakIntoGenuineTap() {
        val gate = HomeScrollGate()
        gate.beginProgrammaticHomeSelection()
        gate.endProgrammaticHomeSelection()
        assertTrue(gate.shouldScrollHomeToTop())
    }

    // Both nav callbacks (selected and reselected) consult the gate;
    // either one firing for the programmatic re-selection is suppressed.
    @Test fun suppressionAppliesToASingleEventOnly() {
        val gate = HomeScrollGate()
        gate.beginProgrammaticHomeSelection()
        assertFalse(gate.shouldScrollHomeToTop())
        assertTrue(gate.shouldScrollHomeToTop())
        gate.endProgrammaticHomeSelection()
    }
}
