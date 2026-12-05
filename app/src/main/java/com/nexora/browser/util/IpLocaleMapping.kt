package com.nexora.browser.util

import com.nexora.browser.data.BrowserProfile
import com.nexora.browser.data.IpLocaleCacheEntry

/**
 * Pure mapping from a profile's stored locale settings plus an optional
 * IP-lookup result to the effective profile whose timezone/language the
 * fingerprint script applies for one browsing session.
 *
 * Only profiles in "IP" mode are rewritten. DEVICE and CUSTOM profiles are
 * returned unchanged: their stored values already are the effective values.
 *
 * Fallback chain for each IP-mode field, in order:
 *   1. the fresh launch lookup (through the profile's own connection path),
 *   2. the profile's stored manual value (timezoneId / language),
 *   3. the last cached successful resolution for the same route,
 *   4. the device default (blank timezone id = device zone; device language tag).
 * A failed or skipped lookup therefore never invents a value and never
 * records a resolution that did not happen.
 */
object IpLocaleMapping {

    const val MODE_IP = "IP"
    const val MODE_DEVICE = "DEVICE"
    const val MODE_CUSTOM = "CUSTOM"

    fun needsResolution(profile: BrowserProfile): Boolean =
        profile.timezoneMode == MODE_IP || profile.languageMode == MODE_IP

    fun effectiveProfile(
        profile: BrowserProfile,
        lookup: ProxyLocaleResult?,
        cached: IpLocaleCacheEntry?,
        deviceLanguageTag: String
    ): BrowserProfile {
        if (!needsResolution(profile)) return profile
        var result = profile
        if (profile.timezoneMode == MODE_IP) {
            val zone = lookup?.timezoneId?.takeIf { it.isNotBlank() }
                ?: profile.timezoneId.takeIf { it.isNotBlank() }
                ?: cached?.timezoneId?.takeIf { it.isNotBlank() }
                ?: ""
            result = result.copy(timezoneId = zone)
        }
        if (profile.languageMode == MODE_IP) {
            val language = lookup?.languageTags?.firstOrNull()?.takeIf { it.isNotBlank() }
                ?: profile.language.takeIf { it.isNotBlank() }
                ?: cached?.languageTag?.takeIf { it.isNotBlank() }
                ?: deviceLanguageTag
            result = result.copy(language = language)
        }
        return result
    }
}
