package com.nexora.browser.ui

/**
 * Maps a tab's real URL to the text the browser address bar (omnibox)
 * displays. Pure and JVM-testable.
 *
 * The bundled start page (the Privacy Center diagnostics page in
 * `assets/newtab.html`) is loaded under the internal host
 * `nexora.invalid` so it gets a stable secure origin. That host is an
 * implementation detail: the bar must never show it. Internal URLs map
 * to an empty bar (the field's normal "Search or enter address" hint
 * shows instead); every other URL is displayed unchanged.
 *
 * This is a display mapping only — tab URLs, session persistence and
 * navigation are unaffected.
 */
object OmniboxText {

    const val INTERNAL_HOST = "nexora.invalid"

    fun forUrl(url: String?): String {
        val value = url.orEmpty()
        if (value.isBlank()) return ""
        return if (hostOf(value).equals(INTERNAL_HOST, ignoreCase = true)) "" else value
    }

    /** Extracts the host from an absolute URL, or "" when it has none. */
    private fun hostOf(url: String): String {
        val schemeEnd = url.indexOf("://")
        if (schemeEnd < 0) return ""
        val authority = url.substring(schemeEnd + 3)
            .takeWhile { it != '/' && it != '?' && it != '#' }
        val hostPort = authority.substringAfterLast('@')
        return hostPort.substringBefore(':').trim().trimEnd('.')
    }
}
