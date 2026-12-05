package com.nexora.browser.data

/**
 * The dashboard's visible-profile computation, shared by the profile
 * list and by Select All so the two always agree (A38). Mode values
 * mirror MainActivity's FILTER_ALL / FILTER_PROXIED / FILTER_RECENT.
 */
internal object DashboardProfileFilter {
    const val MODE_ALL = 0
    const val MODE_PROXIED = 1
    const val MODE_RECENT = 2

    fun visible(
        profiles: List<BrowserProfile>,
        presets: List<DevicePreset>,
        query: String,
        mode: Int,
        now: Long,
        recentWindowMs: Long
    ): List<BrowserProfile> {
        val q = query.trim().lowercase()
        val cutoff = now - recentWindowMs
        val modeFiltered = when (mode) {
            MODE_PROXIED -> profiles.filter { it.hasProxy }
            MODE_RECENT -> profiles.filter { it.lastUsedAt >= cutoff && it.lastUsedAt > 0L }
            else -> profiles
        }
        if (q.isEmpty()) return modeFiltered
        return modeFiltered.filter { p ->
            val preset = presets.firstOrNull { it.id == p.deviceId }
            p.name.lowercase().contains(q) ||
                (preset?.displayName?.lowercase()?.contains(q) == true) ||
                (preset?.model?.lowercase()?.contains(q) == true) ||
                p.proxyHost.lowercase().contains(q)
        }
    }

    /** The IDs Select All selects: exactly the currently visible ones. */
    fun selectAllIds(
        profiles: List<BrowserProfile>,
        presets: List<DevicePreset>,
        query: String,
        mode: Int,
        now: Long,
        recentWindowMs: Long
    ): List<String> = visible(profiles, presets, query, mode, now, recentWindowMs).map { it.id }
}
