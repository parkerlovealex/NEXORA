package com.nexora.browser.data

import android.content.Context
import org.json.JSONObject
import java.security.MessageDigest

/** Last successful IP-locale resolution for one profile. */
data class IpLocaleCacheEntry(
    val exitIp: String,
    val timezoneId: String,
    val languageTag: String,
    /** Fingerprint of the route (proxy identity) the result was resolved through. */
    val routeFingerprint: String,
    val resolvedAtMs: Long
)

/**
 * Per-profile cache of IP-locale resolutions.
 *
 * Refresh rule: BrowserActivity performs a fresh lookup at every profile
 * launch, so an exit-IP change behind the same proxy is picked up on the
 * next launch and the cache is rewritten. The cache is only read as a
 * fallback when a launch lookup fails (or cannot be attempted) and the
 * profile has no stored manual value for a field; an entry is honoured
 * only when its route fingerprint matches the profile's current route,
 * so a result resolved through one proxy is never applied to another.
 *
 * Storage is injected so the logic is JVM-testable; [create] backs it with
 * a dedicated SharedPreferences file.
 */
class IpLocaleCacheStore(
    private val read: (String) -> String?,
    private val write: (String, String) -> Unit
) {

    fun get(profileId: String): IpLocaleCacheEntry? {
        val raw = try {
            read(KEY_PREFIX + profileId)
        } catch (_: Exception) {
            null
        } ?: return null
        return try {
            val o = JSONObject(raw)
            IpLocaleCacheEntry(
                exitIp = o.optString("exitIp"),
                timezoneId = o.optString("timezoneId"),
                languageTag = o.optString("languageTag"),
                routeFingerprint = o.optString("routeFingerprint"),
                resolvedAtMs = o.optLong("resolvedAtMs")
            )
        } catch (_: Exception) {
            null
        }
    }

    fun put(profileId: String, entry: IpLocaleCacheEntry) {
        val o = JSONObject()
            .put("exitIp", entry.exitIp)
            .put("timezoneId", entry.timezoneId)
            .put("languageTag", entry.languageTag)
            .put("routeFingerprint", entry.routeFingerprint)
            .put("resolvedAtMs", entry.resolvedAtMs)
        try {
            write(KEY_PREFIX + profileId, o.toString())
        } catch (_: Exception) {
            // A cache write failure must never break browsing.
        }
    }

    companion object {
        private const val KEY_PREFIX = "ip_locale_"
        private const val PREFS_NAME = "ip_locale_cache"

        /**
         * Identifies the connection route a profile will use, without storing
         * the proxy password. Two routes that differ only by password are the
         * same exit route for locale purposes.
         */
        fun routeFingerprint(profile: BrowserProfile): String {
            val route = listOf(
                profile.proxyEntryId,
                profile.proxyType,
                profile.proxyHost,
                profile.proxyPort.toString(),
                profile.proxyUser
            ).joinToString("|")
            val digest = MessageDigest.getInstance("SHA-256")
                .digest(route.toByteArray(Charsets.UTF_8))
            return digest.joinToString("") { "%02x".format(it) }.take(32)
        }

        fun create(context: Context): IpLocaleCacheStore {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            return IpLocaleCacheStore(
                read = { key -> prefs.getString(key, null) },
                write = { key, value -> prefs.edit().putString(key, value).apply() }
            )
        }
    }
}
