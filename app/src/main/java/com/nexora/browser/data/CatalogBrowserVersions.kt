package com.nexora.browser.data

import com.nexora.browser.util.UaBuilder
import org.json.JSONArray
import org.json.JSONObject

/**
 * Browser versions that bulk creation may offer or draw from. Every value
 * traces to data already in the app: the device catalog's
 * `meta.browserVersions` lists are the primary source; the verified
 * User-Agent templates' own UA strings are the fallback. Nothing is invented:
 * a platform with no data-backed versions gets an empty list, and callers
 * fall back to the installed WebView behaviour for that platform.
 */
data class BrowserVersionLists(
    val chromeAndroid: List<String>,
    val safariIos: List<String>,
    /** DEVICE_CATALOG | UA_TEMPLATES | NONE — where the Chrome list came from. */
    val chromeSource: String,
    /** DEVICE_CATALOG | UA_TEMPLATES | NONE — where the Safari list came from. */
    val safariSource: String
) {
    fun forPlatform(isIos: Boolean): List<String> = if (isIos) safariIos else chromeAndroid

    companion object {
        val EMPTY = BrowserVersionLists(emptyList(), emptyList(), "NONE", "NONE")
    }
}

object CatalogBrowserVersions {
    const val SOURCE_DEVICE_CATALOG = "DEVICE_CATALOG"
    const val SOURCE_UA_TEMPLATES = "UA_TEMPLATES"
    const val SOURCE_NONE = "NONE"

    private val chromeToken = Regex("""Chrome/([0-9]+(?:\.[0-9]+){1,3})""")
    private val safariToken = Regex("""Version/([0-9]+(?:\.[0-9]+){0,3})""")

    /** Reads `meta.browserVersions.chromeAndroid` / `.safariIos` from a devices catalog. */
    fun fromDevicesMeta(meta: JSONObject?): Pair<List<String>, List<String>> {
        val versions = meta?.optJSONObject("browserVersions") ?: return emptyList<String>() to emptyList<String>()
        return validVersions(versions.optJSONArray("chromeAndroid")) to validVersions(versions.optJSONArray("safariIos"))
    }

    /**
     * Fallback: extract browser versions literally present in the verified
     * templates' UA strings (Chrome/… on Android templates, Version/… on iOS
     * templates). Templates whose UA is a slot pattern contribute nothing.
     */
    fun extractFromTemplates(templates: List<UserAgentTemplate>): Pair<List<String>, List<String>> {
        val chrome = linkedSetOf<String>()
        val safari = linkedSetOf<String>()
        templates.forEach { template ->
            if (template.targetOs == "IOS") {
                safariToken.find(template.userAgent)?.groupValues?.getOrNull(1)
                    ?.takeIf(UaBuilder::isVersion)?.let { safari += it }
            } else {
                chromeToken.find(template.userAgent)?.groupValues?.getOrNull(1)
                    ?.takeIf(UaBuilder::isVersion)?.let { chrome += it }
            }
        }
        return chrome.toList() to safari.toList()
    }

    /** Device catalog first, per platform; UA templates fill only the gaps. */
    fun resolve(meta: JSONObject?, templates: List<UserAgentTemplate>): BrowserVersionLists {
        val (metaChrome, metaSafari) = fromDevicesMeta(meta)
        val (templateChrome, templateSafari) =
            if (metaChrome.isEmpty() || metaSafari.isEmpty()) extractFromTemplates(templates)
            else emptyList<String>() to emptyList<String>()
        return BrowserVersionLists(
            chromeAndroid = metaChrome.ifEmpty { templateChrome },
            safariIos = metaSafari.ifEmpty { templateSafari },
            chromeSource = when {
                metaChrome.isNotEmpty() -> SOURCE_DEVICE_CATALOG
                templateChrome.isNotEmpty() -> SOURCE_UA_TEMPLATES
                else -> SOURCE_NONE
            },
            safariSource = when {
                metaSafari.isNotEmpty() -> SOURCE_DEVICE_CATALOG
                templateSafari.isNotEmpty() -> SOURCE_UA_TEMPLATES
                else -> SOURCE_NONE
            }
        )
    }

    private fun validVersions(array: JSONArray?): List<String> {
        if (array == null) return emptyList()
        val result = mutableListOf<String>()
        for (i in 0 until array.length()) {
            val value = (array.opt(i) as? String)?.trim().orEmpty()
            if (value.isNotEmpty() && UaBuilder.isVersion(value) && value !in result) result += value
        }
        return result
    }
}
