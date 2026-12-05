package com.nexora.browser.ui

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

/**
 * Home screen fixes UI-01 / UI-02, pinned at the layout level:
 * UI-01 — the hero buttons carried the Material default 6dp top/bottom
 * insets on top of their fixed 48dp height, which clipped their labels
 * at the bottom edge; the insets are now zero and the height is a real
 * minimum. UI-02 — the floating + button (56dp, 78dp bottom margin in
 * the root frame) permanently covered the bottom ~70dp of the scroll
 * viewport; the scroll content now carries 96dp of bottom padding so
 * every card, including Compatibility Lab, can be scrolled fully clear
 * of the button and tapped.
 */
class HomeLayoutFixesTest {

    private fun mainRoot(): File {
        var dir: File? = File(System.getProperty("user.dir")).absoluteFile
        while (dir != null) {
            val candidate = File(dir, "app/src/main")
            if (File(candidate, "res/layout/activity_main.xml").isFile) return candidate
            dir = dir.parentFile
        }
        fail("Could not locate app/src/main from " + System.getProperty("user.dir"))
        error("unreachable")
    }

    private fun layout(): String = File(mainRoot(), "res/layout/activity_main.xml").readText()

    private fun buttonBlock(source: String, id: String): String {
        val start = source.indexOf("android:id=\"@+id/$id\"")
        assertTrue("button $id present", start >= 0)
        val end = source.indexOf("/>", start)
        return source.substring(start, end)
    }

    @Test
    fun heroButtonsHaveNoVerticalInsetsClippingTheirLabels() {
        val source = layout()
        for (id in listOf("btnCreateProfile", "btnLaunchRecent")) {
            val block = buttonBlock(source, id)
            assertTrue("$id insetTop zeroed", block.contains("android:insetTop=\"0dp\""))
            assertTrue("$id insetBottom zeroed", block.contains("android:insetBottom=\"0dp\""))
            assertTrue("$id keeps 48dp height", block.contains("android:layout_height=\"48dp\""))
            assertTrue("$id minHeight matches", block.contains("android:minHeight=\"48dp\""))
        }
    }

    @Test
    fun scrollContentBottomPaddingClearsTheFab() {
        val source = layout()
        val fabBottomMargin = 78
        val fabHeight = 56
        val bottomNavHeight = 64
        val fabCoverInViewport = fabBottomMargin + fabHeight - bottomNavHeight
        assertEquals(70, fabCoverInViewport)
        val match = Regex("android:paddingBottom=\"(\\d+)dp\"").find(source)
        assertTrue("scroll content paddingBottom present", match != null)
        val padding = match!!.groupValues[1].toInt()
        assertTrue(
            "paddingBottom ${padding}dp must exceed the ${fabCoverInViewport}dp the FAB covers",
            padding > fabCoverInViewport
        )
    }
}
