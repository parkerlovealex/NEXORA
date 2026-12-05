package com.nexora.browser.data

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class CatalogBrowserVersionsTest {
    private fun meta(chrome: List<String>?, safari: List<String>?): JSONObject {
        val browserVersions = JSONObject()
        chrome?.let { browserVersions.put("chromeAndroid", JSONArray(it)) }
        safari?.let { browserVersions.put("safariIos", JSONArray(it)) }
        return JSONObject().put("browserVersions", browserVersions)
    }

    private fun template(targetOs: String, userAgent: String) = UserAgentTemplate(
        id = "tpl-$targetOs", appId = "facebook", displayName = "Facebook",
        targetOs = targetOs, userAgent = userAgent,
        sourceUrl = "https://example.com", evidenceQuote = "quote", verified = true
    )

    @Test
    fun readsCatalogBrowserVersionLists() {
        val (chrome, safari) = CatalogBrowserVersions.fromDevicesMeta(
            meta(listOf("159.0.8154.33", "158.0.8127.93"), listOf("27.2", "26.5"))
        )
        assertEquals(listOf("159.0.8154.33", "158.0.8127.93"), chrome)
        assertEquals(listOf("27.2", "26.5"), safari)
    }

    @Test
    fun filtersInvalidAndDuplicateCatalogEntries() {
        val (chrome, _) = CatalogBrowserVersions.fromDevicesMeta(
            meta(listOf("159.0.8154.33", "latest", "", "159.0.8154.33"), null)
        )
        assertEquals(listOf("159.0.8154.33"), chrome)
    }

    @Test
    fun missingMetaYieldsEmptyLists() {
        val (chrome, safari) = CatalogBrowserVersions.fromDevicesMeta(null)
        assertTrue(chrome.isEmpty())
        assertTrue(safari.isEmpty())
        val (chrome2, safari2) = CatalogBrowserVersions.fromDevicesMeta(JSONObject())
        assertTrue(chrome2.isEmpty())
        assertTrue(safari2.isEmpty())
    }

    @Test
    fun resolvePrefersDeviceCatalogAndReportsItsSource() {
        val lists = CatalogBrowserVersions.resolve(
            meta(listOf("159.0.8154.33"), listOf("27.2")),
            listOf(template("ANDROID", "Mozilla/5.0 Chrome/140.0.0.0 Mobile Safari/537.36"))
        )
        assertEquals(listOf("159.0.8154.33"), lists.chromeAndroid)
        assertEquals(listOf("27.2"), lists.safariIos)
        assertEquals("DEVICE_CATALOG", lists.chromeSource)
        assertEquals("DEVICE_CATALOG", lists.safariSource)
    }

    @Test
    fun resolveFallsBackToVerifiedTemplateStringsPerPlatform() {
        val lists = CatalogBrowserVersions.resolve(
            meta(null, listOf("27.2")),
            listOf(
                template("ANDROID", "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/141.0.7390.43 Mobile Safari/537.36"),
                template("ANDROID", "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140.0.7339.207 Mobile Safari/537.36"),
                template("IOS", "Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/17.4 Mobile Safari/604.1")
            )
        )
        assertEquals(listOf("141.0.7390.43", "140.0.7339.207"), lists.chromeAndroid)
        assertEquals("UA_TEMPLATES", lists.chromeSource)
        // The catalog Safari list wins for iOS even though a template carries one too.
        assertEquals(listOf("27.2"), lists.safariIos)
        assertEquals("DEVICE_CATALOG", lists.safariSource)
    }

    @Test
    fun resolveWithNoDataAnywhereReportsNone() {
        val lists = CatalogBrowserVersions.resolve(null, emptyList())
        assertTrue(lists.chromeAndroid.isEmpty())
        assertTrue(lists.safariIos.isEmpty())
        assertEquals("NONE", lists.chromeSource)
        assertEquals("NONE", lists.safariSource)
    }

    @Test
    fun slotPatternTemplatesContributeNoInventedVersions() {
        val (chrome, safari) = CatalogBrowserVersions.extractFromTemplates(
            listOf(
                template("ANDROID", "Mozilla/5.0 (Linux; Android {os}) Chrome/{chrome_version} Mobile"),
                template("IOS", "Mozilla/5.0 (iPhone) Version/{safari_version} Mobile")
            )
        )
        assertTrue(chrome.isEmpty())
        assertTrue(safari.isEmpty())
    }
}
