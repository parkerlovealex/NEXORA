package com.nexora.browser.ui

import java.io.File
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

/**
 * UA generator visual redesign (second pass). The first redesign only
 * reordered the steps and kept the old skin; these scans pin the new
 * designed structure so the screen cannot silently regress to plain
 * text sections: numbered step chips, a database badge in the header,
 * an explicitly accent-filled 52dp Generate button, monospace result
 * cards with a platform chip, and designed empty states.
 */
class UaGeneratorDesignTest {

    private fun mainRoot(): File {
        var dir: File? = File(System.getProperty("user.dir")).absoluteFile
        while (dir != null) {
            val candidate = File(dir, "app/src/main")
            if (File(candidate, "java/com/nexora/browser/ui/UserAgentGeneratorActivity.kt").isFile) return candidate
            dir = dir.parentFile
        }
        fail("Could not locate app/src/main from " + System.getProperty("user.dir"))
        error("unreachable")
    }

    private fun activitySource(): String =
        File(mainRoot(), "java/com/nexora/browser/ui/UserAgentGeneratorActivity.kt").readText()

    @Test
    fun stepCardsCarryNumberChips() {
        val source = activitySource()
        assertTrue("section() splits the step number into a chip", source.contains("split(\"  /  \""))
        assertTrue("chip uses the soft accent fill", source.contains("rounded(color(R.color.nexora_accent_soft), 0, 10)"))
        assertTrue("cards use uniform 16dp inner padding", source.contains("setPadding(dp(16), dp(16), dp(16), dp(16))"))
    }

    @Test
    fun headerCarriesDatabaseBadge() {
        val source = activitySource()
        assertTrue("badge pill present", source.contains("rounded(color(R.color.nexora_accent_soft), 0, 999)"))
        assertTrue("badge labels the database version", source.contains("\"DATABASE  ·  \$dbVersion\""))
    }

    @Test
    fun generateButtonIsAccentFilledAnd52dp() {
        val source = activitySource()
        assertTrue("generate action is 52dp tall", source.contains("heightDp = 52"))
        assertTrue(
            "primary buttons are explicitly tinted with the CTA colour",
            source.contains("backgroundTintList = ColorStateList.valueOf(color(R.color.nexora_cta))")
        )
    }

    @Test
    fun resultCardsAreMonospaceWithPlatformChip() {
        val source = activitySource()
        assertTrue("UA string renders in monospace", source.contains("Typeface.MONOSPACE"))
        assertTrue("platform chip shows the target OS", source.contains("text(row.targetOs, 9f"))
    }

    @Test
    fun emptyStatesAreDesignedBlocks() {
        val source = activitySource()
        assertTrue("shared empty-state builder exists", source.contains("private fun emptyState("))
        assertTrue("results empty state", source.contains("emptyState(\"No batch generated yet\""))
        assertTrue("saved batches empty state", source.contains("emptyState(\"No saved batches yet\""))
    }
}
