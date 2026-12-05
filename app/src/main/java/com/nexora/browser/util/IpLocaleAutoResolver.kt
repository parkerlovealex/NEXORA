package com.nexora.browser.util

import android.content.Context
import com.nexora.browser.data.BrowserProfile
import com.nexora.browser.data.IpLocaleCacheEntry
import com.nexora.browser.data.IpLocaleCacheStore
import com.nexora.browser.data.ProxyLibraryStore
import java.util.Locale

/**
 * Launch-time resolution for profiles whose timezone and/or language mode is
 * "IP" (Auto). Produces the effective profile for one browsing session; the
 * stored profile is never modified.
 *
 * Routing rule: the lookup follows the profile's OWN connection path. A
 * proxied profile is looked up through its proxy relay — never directly. A
 * profile with no proxy is looked up directly, because direct is its own
 * path. If a profile declares a proxy whose route cannot be established
 * (missing/unsupported library entry, locked credentials, invalid manual
 * settings), the lookup is skipped entirely rather than leaking around the
 * proxy; the fallback chain in [IpLocaleMapping] then applies.
 *
 * The callback fires exactly once. For profiles without an IP-mode field it
 * fires synchronously with the profile unchanged.
 */
object IpLocaleAutoResolver {

    fun resolve(context: Context, profile: BrowserProfile, callback: (BrowserProfile) -> Unit) {
        if (!IpLocaleMapping.needsResolution(profile)) {
            callback(profile)
            return
        }
        val deviceTag = Locale.getDefault().toLanguageTag()
        val cacheStore = IpLocaleCacheStore.create(context)
        val routeProfile = routeProfile(context, profile)
        val fingerprint = IpLocaleCacheStore.routeFingerprint(routeProfile ?: profile)
        val cached = cacheStore.get(profile.id)?.takeIf { it.routeFingerprint == fingerprint }

        fun finish(lookup: ProxyLocaleResult?) {
            if (lookup != null) {
                cacheStore.put(
                    profile.id,
                    IpLocaleCacheEntry(
                        exitIp = lookup.exitIp,
                        timezoneId = lookup.timezoneId.orEmpty(),
                        languageTag = lookup.languageTags.firstOrNull().orEmpty(),
                        routeFingerprint = fingerprint,
                        resolvedAtMs = System.currentTimeMillis()
                    )
                )
            }
            callback(IpLocaleMapping.effectiveProfile(profile, lookup, cached, deviceTag))
        }

        if (routeProfile == null) {
            // A proxy is declared but its route cannot be established.
            finish(null)
            return
        }
        when {
            routeProfile.hasProxy && routeProfile.proxyType in ProxyRelayConfig.SUPPORTED_TYPES -> {
                val config = ProxyRelayConfig(
                    type = routeProfile.proxyType,
                    host = routeProfile.proxyHost,
                    port = routeProfile.proxyPort,
                    username = routeProfile.proxyUser,
                    password = routeProfile.proxyPass
                )
                if (config.validate() != null) {
                    finish(null)
                } else {
                    ProxyLocaleResolver.lookup(config) { result -> finish(result.getOrNull()) }
                }
            }
            profile.proxyEntryId.isBlank() && profile.proxyType == "NONE" -> {
                ProxyLocaleResolver.lookupDirect { result -> finish(result.getOrNull()) }
            }
            else -> finish(null)
        }
    }

    /**
     * The profile whose proxy fields describe the route traffic will take,
     * resolving a saved-library reference like BrowserActivity does. Returns
     * null when the profile declares a proxy but that route cannot be
     * established for a lookup.
     */
    private fun routeProfile(context: Context, profile: BrowserProfile): BrowserProfile? {
        if (profile.proxyEntryId.isBlank()) return profile
        val library = ProxyLibraryStore(context)
        val entry = library.find(profile.proxyEntryId) ?: return null
        if (!entry.isSupportedByProxyRelay) return null
        val credentials = library.credentials(entry)
        if (entry.hasCredentials && credentials.first.isEmpty() && credentials.second.isEmpty()) {
            return null
        }
        return profile.copy(
            proxyType = entry.type,
            proxyHost = entry.host,
            proxyPort = entry.port,
            proxyUser = credentials.first,
            proxyPass = credentials.second
        )
    }
}
