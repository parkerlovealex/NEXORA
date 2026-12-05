package com.nexora.browser.data.catalogremote

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class DiscoveryTest {

    private class FakeFetcher(
        var status: Int = 200,
        var body: ByteArray? = ByteArray(0),
        var finalUrl: String? = CatalogDiscovery.RELEASES_ENDPOINT,
        var assetBody: ByteArray = ByteArray(8) { it.toByte() },
    ) : CatalogHttpFetcher {
        override fun fetch(url: String, accept: String, maxBytes: Int): CatalogHttpResponse {
            return if (url == CatalogDiscovery.RELEASES_ENDPOINT) {
                CatalogHttpResponse(status, finalUrl, body)
            } else {
                CatalogHttpResponse(status, url, if (assetBody.size > maxBytes) null else assetBody)
            }
        }
    }

    private fun assetJson(name: String, size: Int = 100, url: String? = null, digest: String? = null): String {
        val download = url ?: "https://github.com/parkerlovealex/NEXORA/releases/download/catalog-2027.01.01.1/$name"
        val digestPart = if (digest != null) ",\"digest\":\"$digest\"" else ""
        return "{\"name\":\"$name\",\"size\":$size,\"browser_download_url\":\"$download\"$digestPart}"
    }

    private fun releaseJson(
        tag: String = "catalog-2027.01.01.1",
        draft: Boolean = false,
        prerelease: Boolean = false,
        assetNames: List<String> = listOf(
            "catalog-manifest.json", "catalog-manifest.sig", "desktop-catalog.json",
            "devices.json", "ua_templates.json",
        ),
        mutateAsset: (String) -> String = { assetJson(it) },
    ): ByteArray {
        val assets = assetNames.joinToString(",") { mutateAsset(it) }
        return ("{\"tag_name\":\"$tag\",\"draft\":$draft,\"prerelease\":$prerelease," +
            "\"assets\":[$assets]}").toByteArray(Charsets.UTF_8)
    }

    private fun discover(body: ByteArray?, fetcher: FakeFetcher = FakeFetcher()): CatalogDiscoveryResult {
        fetcher.body = body
        return CatalogDiscovery.discoverCatalogRelease(fetcher)
    }

    @Test
    fun legacyShapeOffer() {
        val result = discover(releaseJson())
        assertTrue("got $result", result is CatalogDiscoveryResult.Offer)
        val offer = result as CatalogDiscoveryResult.Offer
        assertEquals(CatalogShape.LEGACY, offer.shape)
        assertEquals("2027.01.01.1", offer.catalogReleaseId)
        assertEquals("catalog-2027.01.01.1", offer.releaseTag)
        assertEquals(5, offer.assets.size)
    }

    @Test
    fun unifiedShapeOffer() {
        val result = discover(
            releaseJson(
                assetNames = listOf(
                    "catalog-manifest.json", "catalog-manifest.sig", "desktop-catalog.json",
                    "devices.json", "ua_templates.json", "unified-catalog.json",
                )
            )
        )
        assertTrue("got $result", result is CatalogDiscoveryResult.Offer)
        val offer = result as CatalogDiscoveryResult.Offer
        assertEquals(CatalogShape.UNIFIED, offer.shape)
        assertEquals(6, offer.assets.size)
        assertTrue(offer.assets.containsKey("uaCatalog"))
    }

    @Test
    fun wrongAssetCombinationsAreRejected() {
        // Too few.
        assertTrue(
            discover(releaseJson(assetNames = listOf("catalog-manifest.json", "catalog-manifest.sig"))) is CatalogDiscoveryResult.None
        )
        // Too many.
        assertTrue(
            discover(
                releaseJson(
                    assetNames = listOf(
                        "catalog-manifest.json", "catalog-manifest.sig", "desktop-catalog.json",
                        "devices.json", "ua_templates.json", "unified-catalog.json", "extra.json",
                    )
                )
            ) is CatalogDiscoveryResult.None
        )
        // Right count, wrong member (release notes instead of devices).
        assertTrue(
            discover(
                releaseJson(
                    assetNames = listOf(
                        "catalog-manifest.json", "catalog-manifest.sig", "desktop-catalog.json",
                        "notes.json", "ua_templates.json",
                    )
                )
            ) is CatalogDiscoveryResult.None
        )
        // Unknown extra name at the unified count.
        assertTrue(
            discover(
                releaseJson(
                    assetNames = listOf(
                        "catalog-manifest.json", "catalog-manifest.sig", "desktop-catalog.json",
                        "devices.json", "ua_templates.json", "mystery.json",
                    )
                )
            ) is CatalogDiscoveryResult.None
        )
        // Duplicate asset name.
        assertTrue(
            discover(
                releaseJson(
                    assetNames = listOf(
                        "catalog-manifest.json", "catalog-manifest.json", "desktop-catalog.json",
                        "devices.json", "ua_templates.json",
                    )
                )
            ) is CatalogDiscoveryResult.None
        )
    }

    @Test
    fun draftPrereleaseAndBadTagsAreRejected() {
        assertTrue(discover(releaseJson(draft = true)) is CatalogDiscoveryResult.None)
        assertTrue(discover(releaseJson(prerelease = true)) is CatalogDiscoveryResult.None)
        assertTrue(discover(releaseJson(tag = "v1.2.3")) is CatalogDiscoveryResult.None)
        assertTrue(discover(releaseJson(tag = "catalog-2027.01.01")) is CatalogDiscoveryResult.None)
    }

    @Test
    fun badAssetOffersAreRejected() {
        // Download URL on an untrusted host.
        assertTrue(
            discover(
                releaseJson(mutateAsset = { name ->
                    assetJson(name, url = "https://evil.example.com/$name")
                })
            ) is CatalogDiscoveryResult.None
        )
        // Plain HTTP.
        assertTrue(
            discover(
                releaseJson(mutateAsset = { name ->
                    assetJson(name, url = "http://github.com/$name")
                })
            ) is CatalogDiscoveryResult.None
        )
        // Oversized asset (manifest cap is 64 KiB).
        assertTrue(
            discover(
                releaseJson(mutateAsset = { name ->
                    assetJson(name, size = if (name == "catalog-manifest.json") 100_000 else 100)
                })
            ) is CatalogDiscoveryResult.None
        )
        // Malformed digest.
        assertTrue(
            discover(
                releaseJson(mutateAsset = { name -> assetJson(name, digest = "sha256:XYZ") })
            ) is CatalogDiscoveryResult.None
        )
    }

    @Test
    fun httpFailuresYieldNone() {
        val fetcher = FakeFetcher(status = 404)
        assertTrue(discover(releaseJson(), fetcher) is CatalogDiscoveryResult.None)
        val oversized = FakeFetcher()
        assertTrue(discover(null, oversized) is CatalogDiscoveryResult.None)
    }

    @Test
    fun assetUrlValidation() {
        assertTrue(CatalogDiscovery.isValidCatalogAssetUrl("https://github.com/a/b"))
        assertTrue(CatalogDiscovery.isValidCatalogAssetUrl("https://objects.githubusercontent.com/x"))
        assertTrue(CatalogDiscovery.isValidCatalogAssetUrl("https://release-assets.githubusercontent.com/x"))
        for (bad in listOf(
            "http://github.com/a",
            "https://github.com:8080/a",
            "https://user@github.com/a",
            "https://github.com.evil.com/a",
            "https://evilgithub.com/a",
            "ftp://github.com/a",
            "",
        )) {
            assertTrue("must reject $bad", !CatalogDiscovery.isValidCatalogAssetUrl(bad))
        }
    }

    @Test
    fun fetchAssetBytesEnforcesUrlStatusAndCap() {
        val fetcher = FakeFetcher()
        val bytes = CatalogDiscovery.fetchAssetBytes(
            "https://github.com/parkerlovealex/NEXORA/releases/download/x/devices.json", 100, fetcher,
        )
        assertEquals(8, bytes.size)
        assertThrows(IllegalArgumentException::class.java) {
            CatalogDiscovery.fetchAssetBytes("https://evil.example.com/x", 100, fetcher)
        }
        assertThrows(IllegalStateException::class.java) {
            CatalogDiscovery.fetchAssetBytes(
                "https://github.com/x/devices.json", 4, fetcher,
            )
        }
        val notFound = FakeFetcher(status = 404)
        assertThrows(IllegalStateException::class.java) {
            CatalogDiscovery.fetchAssetBytes("https://github.com/x/devices.json", 100, notFound)
        }
    }

    @Test
    fun classifyAssetShape() {
        assertEquals(
            CatalogShape.LEGACY,
            CatalogDiscovery.classifyAssetShape(CatalogDiscovery.LEGACY_FILE_NAMES),
        )
        assertEquals(
            CatalogShape.UNIFIED,
            CatalogDiscovery.classifyAssetShape(CatalogDiscovery.UNIFIED_FILE_NAMES),
        )
        assertEquals(
            null,
            CatalogDiscovery.classifyAssetShape(setOf("catalog-manifest.json")),
        )
        assertEquals(
            null,
            CatalogDiscovery.classifyAssetShape(
                CatalogDiscovery.UNIFIED_FILE_NAMES + "release-report.json"
            ),
        )
    }
}
