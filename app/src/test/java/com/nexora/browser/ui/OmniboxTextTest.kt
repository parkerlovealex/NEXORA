package com.nexora.browser.ui

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

/**
 * Job 2: a new tab loads the bundled start page under the internal host
 * `nexora.invalid`, and the WebView callbacks used to write that raw URL
 * into the address bar. [OmniboxText] is the single display mapping the
 * bar now uses: internal URLs render as an empty bar, everything else
 * is shown unchanged.
 */
class OmniboxTextTest {

    @Test
    fun internalStartPageUrlShowsEmptyBar() {
        assertEquals("", OmniboxText.forUrl("https://nexora.invalid/"))
        assertEquals("", OmniboxText.forUrl("https://nexora.invalid"))
        assertEquals("", OmniboxText.forUrl("https://nexora.invalid:8443/some/path?q=1"))
        assertEquals("", OmniboxText.forUrl("http://nexora.invalid/"))
    }

    @Test
    fun realUrlsAreShownUnchanged() {
        assertEquals("https://example.com/", OmniboxText.forUrl("https://example.com/"))
        assertEquals(
            "https://news.site/article?id=7",
            OmniboxText.forUrl("https://news.site/article?id=7")
        )
        // A host that merely starts with the internal name is a real host.
        assertEquals(
            "https://nexora.invalid.example.com/",
            OmniboxText.forUrl("https://nexora.invalid.example.com/")
        )
        assertEquals("about:blank", OmniboxText.forUrl("about:blank"))
    }

    @Test
    fun blankAndNullShowEmptyBar() {
        assertEquals("", OmniboxText.forUrl(""))
        assertEquals("", OmniboxText.forUrl("   "))
        assertEquals("", OmniboxText.forUrl(null))
    }

    private fun mainRoot(): File {
        var dir: File? = File(System.getProperty("user.dir")).absoluteFile
        while (dir != null) {
            val candidate = File(dir, "app/src/main")
            if (File(candidate, "java/com/nexora/browser/ui/BrowserActivity.kt").isFile) return candidate
            dir = dir.parentFile
        }
        fail("Could not locate app/src/main from " + System.getProperty("user.dir"))
        error("unreachable")
    }

    @Test
    fun everyOmniboxWriteInBrowserActivityGoesThroughTheMapping() {
        val source = File(mainRoot(), "java/com/nexora/browser/ui/BrowserActivity.kt").readText()
        assertFalse(
            "onPageStarted/onPageFinished must not write the raw tab URL",
            source.contains("etOmnibox.setText(current.url)")
        )
        assertFalse(
            "switchToTab/updateToolbar must not write the raw tab URL",
            source.contains("etOmnibox.setText(tab.url)")
        )
        assertFalse(
            "no remaining hand-rolled HOME_URL blanking for the bar",
            source.contains("etOmnibox.setText(if (")
        )
        assertTrue(
            "the mapping is applied at the omnibox write sites",
            source.split("OmniboxText.forUrl").size - 1 >= 5
        )
    }
}
