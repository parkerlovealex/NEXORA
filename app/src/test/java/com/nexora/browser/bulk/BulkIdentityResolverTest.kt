package com.nexora.browser.bulk

import com.nexora.browser.data.DevicePreset
import com.nexora.browser.util.UaBuilder
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.random.Random

class BulkIdentityResolverTest {
    private fun preset(
        id: String,
        osVersions: List<String>,
        ram: List<Int> = listOf(8),
        storage: List<Int> = listOf(128),
        isIos: Boolean = false,
        safari: String = ""
    ) = DevicePreset(
        id = id, brand = "Brand$id", model = "Model$id", uaModel = "UA-$id",
        widthPx = 1080, heightPx = 2400, dpr = 3.0,
        ramOptions = ram, storageOptions = storage, cores = 8, gpu = "GPU",
        osVersions = osVersions, isIos = isIos, safariVersion = safari
    )

    private val androidPool = listOf(
        preset("a1", listOf("13", "14"), ram = listOf(6, 8), storage = listOf(128, 256)),
        preset("a2", listOf("14", "15"), ram = listOf(8, 12), storage = listOf(256)),
        preset("a3", listOf("15"), ram = emptyList(), storage = emptyList())
    )
    private val chromeVersions = listOf("159.0.8154.33", "158.0.8127.93", "157.0.8103.80")

    @Test
    fun randomDrawsAlwaysComeFromTheCatalogData() {
        val template = BulkTemplateDraft()
        val random = Random(42)
        repeat(300) {
            val resolved = BulkIdentityResolver.resolve(template, androidPool, chromeVersions, random)
            assertNotNull(resolved)
            resolved!!
            assertTrue(resolved.preset in androidPool)
            assertTrue(resolved.osVersion in resolved.preset.osVersions)
            if (resolved.preset.ramOptions.isEmpty()) {
                assertEquals(0, resolved.ramGb)
            } else {
                assertTrue(resolved.ramGb in resolved.preset.ramOptions)
            }
            if (resolved.preset.storageOptions.isEmpty()) {
                assertEquals(0, resolved.storageGb)
            } else {
                assertTrue(resolved.storageGb in resolved.preset.storageOptions)
            }
            assertTrue(resolved.browserVersion in chromeVersions)
        }
    }

    @Test
    fun randomDrawsVaryAcrossABatch() {
        val template = BulkTemplateDraft()
        val random = Random(7)
        val draws = (1..50).map { BulkIdentityResolver.resolve(template, androidPool, chromeVersions, random)!! }
        assertTrue(draws.map { it.preset.id }.distinct().size > 1)
        assertTrue(draws.map { it.preset.id to it.osVersion }.distinct().size > 2)
        assertTrue(draws.map { it.browserVersion }.distinct().size > 1)
    }

    @Test
    fun pinnedTemplateResolvesExactlyThePinnedValues() {
        val template = BulkTemplateDraft().apply {
            deviceRandom = false; deviceId = "a2"
            osRandom = false; osVersion = "14"
            ramRandom = false; ramGb = 12
            storageRandom = false; storageGb = 256
            browserMode = "INSTALLED"
        }
        val random = Random(99)
        repeat(20) {
            val resolved = BulkIdentityResolver.resolve(template, androidPool, chromeVersions, random)!!
            assertEquals("a2", resolved.preset.id)
            assertEquals("14", resolved.osVersion)
            assertEquals(12, resolved.ramGb)
            assertEquals(256, resolved.storageGb)
            assertEquals("", resolved.browserVersion)
        }
    }

    @Test
    fun pinnedIdentityBuildsTheByteIdenticalLegacyUserAgent() {
        val template = BulkTemplateDraft().apply {
            deviceRandom = false; deviceId = "a2"
            osRandom = false; osVersion = "14"
            ramRandom = false; ramGb = 12
            storageRandom = false; storageGb = 256
            browserMode = "INSTALLED"
        }
        val resolved = BulkIdentityResolver.resolve(template, androidPool, chromeVersions, Random(1))!!
        val native = "Mozilla/5.0 (Linux; Android 14; UA-a2 Build/X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.8127.36 Mobile Safari/537.36"
        val viaResolver = UaBuilder.build(resolved.preset, resolved.osVersion, native, resolved.manualSafariVersion, resolved.browserVersion)
        val legacy = UaBuilder.build(androidPool[1], "14", native)
        assertEquals(legacy, viaResolver)
    }

    @Test
    fun pinnedBrowserVersionIsUsedVerbatim() {
        val template = BulkTemplateDraft().apply {
            deviceRandom = false; deviceId = "a1"
            osRandom = false; osVersion = "13"
            browserMode = "PINNED"; browserVersion = "157.0.8103.80"
        }
        val resolved = BulkIdentityResolver.resolve(template, androidPool, chromeVersions, Random(3))!!
        assertEquals("157.0.8103.80", resolved.browserVersion)
        val native = "Mozilla/5.0 (Linux; Android 13; UA-a1 Build/X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.8127.36 Mobile Safari/537.36"
        val ua = UaBuilder.build(resolved.preset, resolved.osVersion, native, resolved.manualSafariVersion, resolved.browserVersion)
        assertTrue(ua.contains("Chrome/157.0.8103.80"))
    }

    @Test
    fun randomBrowserVersionWithNoCatalogDataFallsBackToLegacy() {
        val template = BulkTemplateDraft()
        val resolved = BulkIdentityResolver.resolve(template, androidPool, emptyList(), Random(5))!!
        assertEquals("", resolved.browserVersion)
    }

    @Test
    fun pinnedBrowserVersionOutsideTheCatalogIsNotUsed() {
        val template = BulkTemplateDraft().apply {
            browserMode = "PINNED"; browserVersion = "999.0.0.1"
        }
        val resolved = BulkIdentityResolver.resolve(template, androidPool, chromeVersions, Random(5))!!
        assertEquals("", resolved.browserVersion)
    }

    @Test
    fun randomDeviceIgnoresValuesPinnedForAnotherDevice() {
        val onlyB = listOf(preset("b1", listOf("16", "17")))
        val template = BulkTemplateDraft().apply {
            deviceRandom = true
            osRandom = false; osVersion = "99"
            ramRandom = false; ramGb = 4
            storageRandom = false; storageGb = 64
        }
        val resolved = BulkIdentityResolver.resolve(template, onlyB, chromeVersions, Random(11))!!
        assertEquals("b1", resolved.preset.id)
        assertTrue(resolved.osVersion in listOf("16", "17"))
        assertEquals(8, resolved.ramGb)
        assertEquals(128, resolved.storageGb)
    }

    @Test
    fun unresolvableTemplatesReturnNull() {
        assertNull(BulkIdentityResolver.resolve(BulkTemplateDraft(), emptyList(), chromeVersions, Random(1)))
        val missing = BulkTemplateDraft().apply { deviceRandom = false; deviceId = "missing" }
        assertNull(BulkIdentityResolver.resolve(missing, androidPool, chromeVersions, Random(1)))
        val noVersions = listOf(preset("noversion", emptyList()))
        assertNull(BulkIdentityResolver.resolve(BulkTemplateDraft(), noVersions, chromeVersions, Random(1)))
    }

    @Test
    fun iosManualSafariVersionIsCarriedOnlyWhenThePresetHasNone() {
        val iosPool = listOf(preset("i1", listOf("17.5", "18.0"), isIos = true, safari = ""))
        val template = BulkTemplateDraft().apply { manualSafariVersion = " 26.0 " }
        val resolved = BulkIdentityResolver.resolve(template, iosPool, listOf("26.5", "27.2"), Random(13))!!
        assertEquals("26.0", resolved.manualSafariVersion)

        val withSafari = listOf(preset("i2", listOf("18.0"), isIos = true, safari = "27.2"))
        val resolved2 = BulkIdentityResolver.resolve(template, withSafari, listOf("26.5"), Random(13))!!
        assertEquals("", resolved2.manualSafariVersion)
    }
}
