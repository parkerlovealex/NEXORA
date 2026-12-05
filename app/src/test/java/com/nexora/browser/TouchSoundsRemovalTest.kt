package com.nexora.browser

import android.content.SharedPreferences
import java.io.File
import java.lang.reflect.Proxy
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

/**
 * DT-SOUND regression tests. The Touch sounds feature was removed on
 * the owner's order; vibration stays. These tests pin the migration
 * (the stored "sound_effects" preference is dropped, nothing else is
 * touched) and scan the production sources so the feature cannot
 * quietly come back.
 */
class TouchSoundsRemovalTest {
    private val values = mutableMapOf<String, Any?>()

    private fun prefs(): SharedPreferences =
        proxy(SharedPreferences::class.java) { _, method, args ->
            when (method) {
                "getAll" -> values.toMap()
                "contains" -> args[0] in values
                "getBoolean" -> values[args[0]] as? Boolean ?: args[1]
                "getInt" -> values[args[0]] as? Int ?: args[1]
                "getString" -> values[args[0]] as? String ?: args[1]
                "edit" -> {
                    val puts = mutableMapOf<String, Any?>()
                    val removals = mutableSetOf<String>()
                    proxy(SharedPreferences.Editor::class.java) { editor, operation, params ->
                        when (operation) {
                            "apply", "commit" -> {
                                values.putAll(puts)
                                removals.forEach { values.remove(it) }
                                true
                            }
                            "remove" -> {
                                removals.add(params[0] as String)
                                editor
                            }
                            else -> {
                                check(operation.startsWith("put")) { operation }
                                puts[params[0] as String] = params[1]
                                editor
                            }
                        }
                    }
                }
                else -> error("Unexpected preferences call " + method)
            }
        }

    private fun <T> proxy(type: Class<T>, call: (Any, String, Array<out Any?>) -> Any?): T =
        type.cast(Proxy.newProxyInstance(type.classLoader, arrayOf(type)) { receiver, method, args ->
            call(receiver, method.name, args ?: emptyArray())
        })

    // The stored Touch sounds value is removed, whatever it held.
    @Test fun migrationRemovesTheStoredSoundPreference() {
        for (stored in listOf(true, false)) {
            values.clear()
            values["sound_effects"] = stored
            val prefs = prefs()
            NexoraApp.removeLegacySoundEffectsPreference(prefs)
            assertFalse("stored=$stored", prefs.contains("sound_effects"))
        }
    }

    // The migration touches no other preference: haptics, theme and
    // search engine survive with their exact values.
    @Test fun migrationLeavesEveryOtherPreferenceUntouched() {
        values[NexoraApp.KEY_HAPTIC_FEEDBACK] = false
        values[NexoraApp.KEY_THEME_MODE] = NexoraApp.THEME_DARK
        values[NexoraApp.KEY_SEARCH_ENGINE] = NexoraApp.SEARCH_GOOGLE
        values["sound_effects"] = true
        val prefs = prefs()
        NexoraApp.removeLegacySoundEffectsPreference(prefs)
        assertFalse(prefs.getBoolean(NexoraApp.KEY_HAPTIC_FEEDBACK, true))
        assertEquals(NexoraApp.THEME_DARK, prefs.getInt(NexoraApp.KEY_THEME_MODE, -1))
        assertEquals(NexoraApp.SEARCH_GOOGLE, prefs.getString(NexoraApp.KEY_SEARCH_ENGINE, null))
        assertEquals(
            setOf(NexoraApp.KEY_HAPTIC_FEEDBACK, NexoraApp.KEY_THEME_MODE, NexoraApp.KEY_SEARCH_ENGINE),
            values.keys,
        )
    }

    // With nothing stored there is nothing to remove, and running the
    // migration again changes nothing (idempotent, no crash).
    @Test fun migrationIsSafeWhenThePreferenceIsAbsent() {
        values[NexoraApp.KEY_HAPTIC_FEEDBACK] = true
        val prefs = prefs()
        NexoraApp.removeLegacySoundEffectsPreference(prefs)
        NexoraApp.removeLegacySoundEffectsPreference(prefs)
        assertTrue(prefs.getBoolean(NexoraApp.KEY_HAPTIC_FEEDBACK, false))
        assertEquals(setOf(NexoraApp.KEY_HAPTIC_FEEDBACK), values.keys)
    }

    // ---- source scans ------------------------------------------------

    private fun mainRoot(): File {
        var dir: File? = File(System.getProperty("user.dir")).absoluteFile
        repeat(8) {
            val candidate = File(dir, "app/src/main")
            if (File(candidate, "java/com/nexora/browser/NexoraApp.kt").isFile) return candidate
            dir = dir?.parentFile
        }
        fail("Could not locate app/src/main from " + System.getProperty("user.dir"))
        error("unreachable")
    }

    private fun readMain(relative: String): String = File(mainRoot(), relative).readText()

    @Test fun noProductionCodeReferencesTheRemovedKeyOrSwitch() {
        val javaRoot = File(mainRoot(), "java")
        val offenders = mutableListOf<String>()
        javaRoot.walkTopDown().filter { it.isFile && it.extension == "kt" }.forEach { file ->
            val text = file.readText()
            if ("KEY_SOUND_EFFECTS" in text || "switchSoundEffects" in text ||
                "isSoundEffectsEnabled" in text
            ) {
                offenders.add(file.path)
            }
        }
        assertTrue("Removed-feature references remain: $offenders", offenders.isEmpty())
    }

    @Test fun theRawKeyStringSurvivesOnlyInTheMigration() {
        val javaRoot = File(mainRoot(), "java")
        val holders = javaRoot.walkTopDown()
            .filter { it.isFile && it.extension == "kt" && "\"sound_effects\"" in it.readText() }
            .map { it.name }
            .toList()
        assertEquals(listOf("NexoraApp.kt"), holders)
    }

    @Test fun settingsAndLayoutNoLongerCarryTheSoundSwitch() {
        val settings = readMain("java/com/nexora/browser/ui/SettingsActivity.kt")
        assertFalse("switchSoundEffects" in settings)
        assertFalse("Touch sounds" in settings)
        val layout = readMain("res/layout/activity_settings.xml")
        assertFalse("switchSoundEffects" in layout)
        assertFalse("Touch sounds" in layout)
        // The neighbouring features on the same card stay in place.
        assertTrue("switchHapticFeedback" in settings)
        assertTrue("switchHapticFeedback" in layout)
        assertTrue("switchDownloadNotifications" in settings)
    }

    @Test fun uiFeedbackKeepsHapticsAndDropsTheSoundPath() {
        val feedback = readMain("java/com/nexora/browser/util/UiFeedback.kt")
        assertTrue("performHapticFeedback" in feedback)
        assertTrue("KEY_HAPTIC_FEEDBACK" in feedback)
        assertFalse("isSoundEffectsEnabled" in feedback)
        assertFalse("sound_effects" in feedback)
    }
}
