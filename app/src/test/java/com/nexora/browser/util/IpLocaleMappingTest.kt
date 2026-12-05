package com.nexora.browser.util

import com.nexora.browser.data.BrowserProfile
import com.nexora.browser.data.IpLocaleCacheEntry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class IpLocaleMappingTest {

    private fun profile(
        timezoneMode: String = "DEVICE",
        timezoneId: String = "",
        languageMode: String = "DEVICE",
        language: String = "en-US"
    ): BrowserProfile = BrowserProfile(
        id = "profile-1",
        name = "Test",
        deviceId = "pixel-test",
        osVersion = "15",
        ramGb = 8,
        storageGb = 128,
        userAgent = "Mozilla/5.0 Test",
        timezoneId = timezoneId,
        language = language,
        timezoneMode = timezoneMode,
        languageMode = languageMode
    )

    private val lookup = ProxyLocaleResult(
        exitIp = "203.0.113.7",
        timezoneId = "Europe/Berlin",
        languageTags = listOf("de-DE", "de", "en")
    )

    private val cache = IpLocaleCacheEntry(
        exitIp = "198.51.100.3",
        timezoneId = "Asia/Tokyo",
        languageTag = "ja-JP",
        routeFingerprint = "fp",
        resolvedAtMs = 123L
    )

    @Test
    fun needsResolutionOnlyForIpModes() {
        assertFalse(IpLocaleMapping.needsResolution(profile()))
        assertFalse(IpLocaleMapping.needsResolution(profile(timezoneMode = "CUSTOM", timezoneId = "UTC")))
        assertTrue(IpLocaleMapping.needsResolution(profile(timezoneMode = "IP")))
        assertTrue(IpLocaleMapping.needsResolution(profile(languageMode = "IP")))
    }

    @Test
    fun nonIpProfilesAreReturnedUnchangedEvenWithLookup() {
        val device = profile()
        assertSame(device, IpLocaleMapping.effectiveProfile(device, lookup, cache, "en-US"))
        val custom = profile(timezoneMode = "CUSTOM", timezoneId = "UTC", languageMode = "CUSTOM", language = "fr-FR")
        val result = IpLocaleMapping.effectiveProfile(custom, lookup, cache, "en-US")
        assertEquals("UTC", result.timezoneId)
        assertEquals("fr-FR", result.language)
    }

    @Test
    fun ipModesTakeFreshLookupValues() {
        val result = IpLocaleMapping.effectiveProfile(
            profile(timezoneMode = "IP", languageMode = "IP"), lookup, cache, "en-US"
        )
        assertEquals("Europe/Berlin", result.timezoneId)
        assertEquals("de-DE", result.language)
        // Modes are preserved; only the effective values change.
        assertEquals("IP", result.timezoneMode)
        assertEquals("IP", result.languageMode)
    }

    @Test
    fun ipTimezoneFallsBackToStoredManualValueBeforeCache() {
        val result = IpLocaleMapping.effectiveProfile(
            profile(timezoneMode = "IP", timezoneId = "America/New_York"), null, cache, "en-US"
        )
        assertEquals("America/New_York", result.timezoneId)
    }

    @Test
    fun ipTimezoneFallsBackToCacheThenDeviceDefault() {
        val withCache = IpLocaleMapping.effectiveProfile(
            profile(timezoneMode = "IP"), null, cache, "en-US"
        )
        assertEquals("Asia/Tokyo", withCache.timezoneId)
        val noCache = IpLocaleMapping.effectiveProfile(
            profile(timezoneMode = "IP"), null, null, "en-US"
        )
        assertEquals("", noCache.timezoneId)
    }

    @Test
    fun ipLanguageFallsBackThroughStoredThenCacheThenDevice() {
        val stored = IpLocaleMapping.effectiveProfile(
            profile(languageMode = "IP", language = "es-ES"), null, cache, "en-US"
        )
        assertEquals("es-ES", stored.language)
        val blankStored = profile(languageMode = "IP", language = "")
        assertEquals(
            "ja-JP",
            IpLocaleMapping.effectiveProfile(blankStored, null, cache, "en-US").language
        )
        assertEquals(
            "en-GB",
            IpLocaleMapping.effectiveProfile(blankStored, null, null, "en-GB").language
        )
    }

    @Test
    fun partialLookupFallsBackPerField() {
        // Provider reported languages but no usable timezone.
        val partial = ProxyLocaleResult("203.0.113.9", null, listOf("pt-BR"))
        val result = IpLocaleMapping.effectiveProfile(
            profile(timezoneMode = "IP", timezoneId = "UTC", languageMode = "IP"),
            partial, cache, "en-US"
        )
        assertEquals("UTC", result.timezoneId)
        assertEquals("pt-BR", result.language)
    }

    @Test
    fun mixedModesResolveIndependently() {
        val result = IpLocaleMapping.effectiveProfile(
            profile(timezoneMode = "IP", languageMode = "CUSTOM", language = "fr-FR"),
            lookup, cache, "en-US"
        )
        assertEquals("Europe/Berlin", result.timezoneId)
        assertEquals("fr-FR", result.language)
    }
}
