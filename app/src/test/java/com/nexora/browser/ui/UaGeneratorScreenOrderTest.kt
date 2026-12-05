package com.nexora.browser.ui

import java.io.File
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

/**
 * UA generator screen redesign (presentation only). These scans pin the
 * website-style step order on the generator screen and the rule that
 * every copy action on that screen takes its text from GeneratedUaCopy —
 * the same strings the pre-redesign screen copied.
 */
class UaGeneratorScreenOrderTest {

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
    fun generatorStepsAppearInWebsiteOrder() {
        val source = activitySource()
        val steps = listOf(
            "01  /  Country & locale",
            "02  /  Device selection",
            "03  /  App templates",
            "04  /  Count",
            "05  /  Generate"
        )
        val positions = steps.map { source.indexOf(it) }
        assertTrue("every step title present: $positions", positions.all { it >= 0 })
        assertTrue("steps in ascending order: $positions", positions == positions.sorted())
    }

    @Test
    fun everyCopyActionStillGoesThroughGeneratedUaCopy() {
        val source = activitySource()
        assertTrue(source.contains("GeneratedUaCopy.allText(records)"))
        assertTrue(source.contains("GeneratedUaCopy.platformText(records, \"ANDROID\")"))
        assertTrue(source.contains("GeneratedUaCopy.platformText(records, \"IOS\")"))
        assertTrue(source.contains("GeneratedUaCopy.recordText(records, index)"))
    }

    @Test
    fun previewCapAndViewAllEntryPointPreserved() {
        val source = activitySource()
        assertTrue(source.contains("records.take(12)"))
        assertTrue(source.contains("\"View all records\""))
        assertTrue(source.contains("showAllRecords(records)"))
    }
}
