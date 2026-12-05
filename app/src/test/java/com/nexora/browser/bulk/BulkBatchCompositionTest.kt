package com.nexora.browser.bulk

import com.nexora.browser.data.BrowserVersionLists
import com.nexora.browser.data.DevicePreset
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class BulkBatchCompositionTest {
    private fun preset(id: String, isIos: Boolean, osVersions: List<String>, safari: String = "") = DevicePreset(
        id = id, brand = "Brand$id", model = "Model$id", uaModel = "UA-$id",
        widthPx = 1080, heightPx = 2400, dpr = 3.0,
        ramOptions = listOf(8), storageOptions = listOf(128), cores = 8, gpu = "GPU",
        osVersions = osVersions, isIos = isIos, safariVersion = safari
    )

    private val presets = listOf(
        preset("pixel", isIos = false, osVersions = listOf("14", "15")),
        preset("iphone", isIos = true, osVersions = listOf("17.5", "18.0"), safari = "27.2")
    )
    private val versions = BrowserVersionLists(
        chromeAndroid = listOf("159.0.8154.33", "158.0.8127.93"),
        safariIos = listOf("27.2", "26.5"),
        chromeSource = "DEVICE_CATALOG",
        safariSource = "DEVICE_CATALOG"
    )

    private fun mixedDraft(android: Int, ios: Int) = BulkProfileDraft().apply {
        androidCount = android
        iosCount = ios
        namePrefix = "Mix"
        ensureProfiles()
    }

    @Test
    fun mixedBatchAssignsPlatformsPositionally() {
        val draft = mixedDraft(3, 2)
        assertEquals(5, draft.count)
        assertEquals(5, draft.perProfiles.size)
        assertEquals(
            listOf("ANDROID", "ANDROID", "ANDROID", "IOS", "IOS"),
            draft.perProfiles.map { it.targetOs }
        )
    }

    @Test
    fun validatorAcceptsMixedRandomBatch() {
        val errors = BulkProfileValidator.validate(mixedDraft(3, 2), emptyList(), presets, emptyList(), versions)
        assertTrue(errors.toString(), errors.isEmpty())
    }

    @Test
    fun validatorAcceptsIosOnlyAndAndroidOnlyBatches() {
        assertTrue(BulkProfileValidator.validate(mixedDraft(0, 4), emptyList(), presets, emptyList(), versions).isEmpty())
        assertTrue(BulkProfileValidator.validate(mixedDraft(4, 0), emptyList(), presets, emptyList(), versions).isEmpty())
    }

    @Test
    fun validatorRejectsEmptyAndOversizedBatches() {
        val empty = BulkProfileDraft().apply {
            androidCount = 0
            iosCount = 0
            perProfiles.clear()
        }
        assertTrue(BulkProfileValidator.validate(empty, emptyList(), presets, emptyList(), versions)
            .any { it.contains("between 1 and 50") })

        val oversized = BulkProfileDraft().apply {
            androidCount = 51
            iosCount = 0
        }
        assertTrue(BulkProfileValidator.validate(oversized, emptyList(), presets, emptyList(), versions)
            .any { it.contains("each be between 0 and 50") })
    }

    @Test
    fun validatorRejectsCompositionMismatch() {
        val draft = mixedDraft(2, 1)
        draft.perProfiles.forEach { it.targetOs = "ANDROID" }
        val errors = BulkProfileValidator.validate(draft, emptyList(), presets, emptyList(), versions)
        assertTrue(errors.any { it.contains("batch composition") })
    }

    @Test
    fun validatorRejectsPinnedValuesOutsideTheCatalog() {
        val badOs = mixedDraft(2, 0).apply {
            androidTemplate.deviceRandom = false
            androidTemplate.deviceId = "pixel"
            androidTemplate.osRandom = false
            androidTemplate.osVersion = "99"
        }
        assertTrue(BulkProfileValidator.validate(badOs, emptyList(), presets, emptyList(), versions)
            .any { it.contains("valid OS version") })

        val badDevice = mixedDraft(2, 0).apply {
            androidTemplate.deviceRandom = false
            androidTemplate.deviceId = "missing"
        }
        assertTrue(BulkProfileValidator.validate(badDevice, emptyList(), presets, emptyList(), versions)
            .any { it.contains("supported Android device preset") })

        val badBrowser = mixedDraft(2, 0).apply {
            androidTemplate.browserMode = "PINNED"
            androidTemplate.browserVersion = "999.0.0.1"
        }
        assertTrue(BulkProfileValidator.validate(badBrowser, emptyList(), presets, emptyList(), versions)
            .any { it.contains("browser version from the catalog") })
    }

    @Test
    fun validatorRequiresAResolvableSafariVersionForAutoIos() {
        val noSafariPresets = listOf(
            preset("pixel", isIos = false, osVersions = listOf("14")),
            preset("iphone", isIos = true, osVersions = listOf("17.5"), safari = "")
        )
        val stuck = mixedDraft(0, 2).apply {
            iosTemplate.deviceRandom = false
            iosTemplate.deviceId = "iphone"
            iosTemplate.browserMode = "INSTALLED"
            iosTemplate.manualSafariVersion = ""
        }
        assertTrue(BulkProfileValidator.validate(stuck, emptyList(), noSafariPresets, emptyList(), versions)
            .any { it.contains("manual Safari version") })

        // A random catalog Safari version resolves the same batch.
        val drawable = mixedDraft(0, 2).apply {
            iosTemplate.deviceRandom = false
            iosTemplate.deviceId = "iphone"
            iosTemplate.browserMode = "RANDOM"
        }
        assertFalse(BulkProfileValidator.validate(drawable, emptyList(), noSafariPresets, emptyList(), versions)
            .any { it.contains("manual Safari version") })
    }

    @Test
    fun newDraftJsonRoundTripsCompositionAndTemplates() {
        val draft = mixedDraft(2, 3).apply {
            androidTemplate.deviceRandom = false
            androidTemplate.deviceId = "pixel"
            androidTemplate.osRandom = false
            androidTemplate.osVersion = "15"
            androidTemplate.browserMode = "PINNED"
            androidTemplate.browserVersion = "158.0.8127.93"
        }
        val restored = BulkProfileDraft.fromJson(JSONObject(draft.toJson().toString()))
        assertEquals(2, restored.androidCount)
        assertEquals(3, restored.iosCount)
        assertEquals(5, restored.count)
        assertFalse(restored.androidTemplate.deviceRandom)
        assertEquals("pixel", restored.androidTemplate.deviceId)
        assertEquals("15", restored.androidTemplate.osVersion)
        assertEquals("PINNED", restored.androidTemplate.browserMode)
        assertEquals("158.0.8127.93", restored.androidTemplate.browserVersion)
        assertTrue(restored.iosTemplate.deviceRandom)
        assertEquals("RANDOM", restored.iosTemplate.browserMode)
        assertEquals(
            listOf("ANDROID", "ANDROID", "IOS", "IOS", "IOS"),
            restored.perProfiles.map { it.targetOs }
        )
    }

    @Test
    fun legacySinglePlatformDraftMigratesToAFullyPinnedTemplate() {
        val legacy = JSONObject()
            .put("count", 3)
            .put("namePrefix", "Old")
            .put("targetOs", "IOS")
            .put("deviceId", "iphone")
            .put("osVersion", "17.5")
            .put("ramGb", 8)
            .put("storageGb", 128)
        val draft = BulkProfileDraft.fromJson(legacy)
        assertEquals(0, draft.androidCount)
        assertEquals(3, draft.iosCount)
        assertEquals(3, draft.count)
        assertFalse(draft.iosTemplate.deviceRandom)
        assertEquals("iphone", draft.iosTemplate.deviceId)
        assertFalse(draft.iosTemplate.osRandom)
        assertEquals("17.5", draft.iosTemplate.osVersion)
        assertFalse(draft.iosTemplate.ramRandom)
        assertEquals(8, draft.iosTemplate.ramGb)
        assertEquals("INSTALLED", draft.iosTemplate.browserMode)
        assertTrue(draft.androidTemplate.deviceRandom)
        assertEquals(listOf("IOS", "IOS", "IOS"), draft.perProfiles.map { it.targetOs })
    }
}
