package com.nexora.browser.data

import org.junit.Assert.assertEquals
import org.junit.Test

class DashboardProfileFilterTest {
    private val now = 10_000_000_000L
    private val window = 7L * 24L * 60L * 60L * 1000L

    private val preset = DevicePreset(
        id = "dev-pixel", brand = "Google", model = "Pixel 8", uaModel = "Pixel 8",
        widthPx = 1080, heightPx = 2400, dpr = 2.625,
        ramOptions = listOf(8), storageOptions = listOf(128), cores = 8,
        gpu = "Mali", osVersions = listOf("14"), isIos = false
    )

    private fun profile(
        id: String,
        name: String,
        proxied: Boolean = false,
        lastUsedAt: Long = 0L
    ) = BrowserProfile(
        id = id, name = name, deviceId = "dev-pixel", osVersion = "14",
        ramGb = 8, storageGb = 128, userAgent = "ua",
        proxyType = if (proxied) "HTTP" else "NONE",
        proxyHost = if (proxied) "proxy.example" else "",
        proxyPort = if (proxied) 8080 else 0,
        lastUsedAt = lastUsedAt
    )

    private val profiles = listOf(
        profile("p-alpha", "Alpha", proxied = true, lastUsedAt = now - 1_000L),
        profile("p-beta", "Beta", proxied = false, lastUsedAt = now - 1_000L),
        profile("p-gamma", "Gamma", proxied = true, lastUsedAt = now - window - 1_000L)
    )
    private val presets = listOf(preset)

    private fun selectAll(query: String = "", mode: Int = DashboardProfileFilter.MODE_ALL) =
        DashboardProfileFilter.selectAllIds(profiles, presets, query, mode, now, window)

    // A38: Select All selected from the full profile list, so bulk
    // export and deletion acted on profiles the active filter hid.
    @Test fun selectAllUnderTheProxiedFilterSelectsOnlyProxiedProfiles() {
        assertEquals(
            listOf("p-alpha", "p-gamma"),
            selectAll(mode = DashboardProfileFilter.MODE_PROXIED)
        )
    }

    @Test fun selectAllUnderTheRecentFilterSelectsOnlyRecentProfiles() {
        assertEquals(
            listOf("p-alpha", "p-beta"),
            selectAll(mode = DashboardProfileFilter.MODE_RECENT)
        )
    }

    @Test fun selectAllUnderASearchSelectsOnlyMatches() {
        assertEquals(listOf("p-beta"), selectAll(query = "beta"))
        assertEquals(listOf("p-alpha", "p-beta", "p-gamma"), selectAll(query = "pixel"))
    }

    @Test fun hiddenSelectionsAreNotReintroducedWhenTheFilterChanges() {
        // Select under a narrow search, then widen the search: Select
        // All must reflect the current view only, never resurrect a
        // previously hidden set as a side effect.
        assertEquals(listOf("p-alpha"), selectAll(query = "alpha"))
        assertEquals(
            listOf("p-alpha", "p-gamma"),
            selectAll(query = "", mode = DashboardProfileFilter.MODE_PROXIED)
        )
    }

    @Test fun withNoFilterSelectAllSelectsEverything() {
        assertEquals(listOf("p-alpha", "p-beta", "p-gamma"), selectAll())
    }

    @Test fun selectAllAlwaysMatchesTheVisibleList() {
        for (mode in listOf(0, 1, 2)) {
            for (query in listOf("", "alpha", "pixel", "proxy")) {
                assertEquals(
                    DashboardProfileFilter.visible(profiles, presets, query, mode, now, window).map { it.id },
                    selectAll(query = query, mode = mode)
                )
            }
        }
    }
}
