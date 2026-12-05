package com.nexora.browser.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Test

class IpLocaleCacheStoreTest {

    private fun store(backing: MutableMap<String, String>): IpLocaleCacheStore =
        IpLocaleCacheStore(
            read = { key -> backing[key] },
            write = { key, value -> backing[key] = value }
        )

    private val entry = IpLocaleCacheEntry(
        exitIp = "203.0.113.7",
        timezoneId = "Europe/Berlin",
        languageTag = "de-DE",
        routeFingerprint = "fp-1",
        resolvedAtMs = 987654321L
    )

    private fun profile(
        proxyType: String = "NONE",
        proxyHost: String = "",
        proxyPort: Int = 0,
        proxyUser: String = "",
        proxyEntryId: String = ""
    ): BrowserProfile = BrowserProfile(
        id = "profile-1",
        name = "Test",
        deviceId = "pixel-test",
        osVersion = "15",
        ramGb = 8,
        storageGb = 128,
        userAgent = "Mozilla/5.0 Test",
        proxyType = proxyType,
        proxyHost = proxyHost,
        proxyPort = proxyPort,
        proxyUser = proxyUser,
        proxyEntryId = proxyEntryId
    )

    @Test
    fun putGetRoundTripsPerProfile() {
        val backing = mutableMapOf<String, String>()
        val cache = store(backing)
        cache.put("profile-1", entry)
        assertEquals(entry, cache.get("profile-1"))
        assertNull(cache.get("profile-2"))
    }

    @Test
    fun corruptCacheContentReadsAsMissing() {
        val backing = mutableMapOf<String, String>()
        val cache = store(backing)
        backing["ip_locale_profile-1"] = "{not json"
        assertNull(cache.get("profile-1"))
    }

    @Test
    fun newerResolutionOverwritesOlderEntry() {
        val backing = mutableMapOf<String, String>()
        val cache = store(backing)
        cache.put("profile-1", entry)
        val newer = entry.copy(exitIp = "203.0.113.8", timezoneId = "Europe/Paris", resolvedAtMs = 987654322L)
        cache.put("profile-1", newer)
        assertEquals(newer, cache.get("profile-1"))
    }

    @Test
    fun routeFingerprintChangesWithRouteButNotPassword() {
        val base = profile(proxyType = "HTTP", proxyHost = "proxy.example", proxyPort = 8080, proxyUser = "user")
        val sameRouteNewPassword = base.copy(proxyPass = "rotated-secret")
        val otherHost = base.copy(proxyHost = "other.example")
        val otherEntry = base.copy(proxyEntryId = "entry-9")
        val direct = profile()

        assertEquals(
            IpLocaleCacheStore.routeFingerprint(base),
            IpLocaleCacheStore.routeFingerprint(sameRouteNewPassword)
        )
        assertNotEquals(
            IpLocaleCacheStore.routeFingerprint(base),
            IpLocaleCacheStore.routeFingerprint(otherHost)
        )
        assertNotEquals(
            IpLocaleCacheStore.routeFingerprint(base),
            IpLocaleCacheStore.routeFingerprint(otherEntry)
        )
        assertNotEquals(
            IpLocaleCacheStore.routeFingerprint(base),
            IpLocaleCacheStore.routeFingerprint(direct)
        )
    }
}
