package com.nexora.browser.data.catalogremote

import java.net.HttpURLConnection
import java.net.URI
import java.net.URL

/**
 * The HTTP surface the catalog consumer needs, injectable so discovery
 * and downloads run against an in-memory fetcher in tests. A fetch
 * returns the response status, the final URL (after any redirects the
 * implementation chose to follow — production follows none) and the
 * body bytes; a null body means the body exceeded [maxBytes] while
 * being read. Transport failures throw.
 */
interface CatalogHttpFetcher {
    fun fetch(url: String, accept: String, maxBytes: Int): CatalogHttpResponse
}

data class CatalogHttpResponse(
    val status: Int,
    val finalUrl: String?,
    val body: ByteArray?,
)

/** HttpURLConnection fetcher: redirects are refused, and the byte cap
 *  is enforced on bytes actually received, like the reference's
 *  readBoundedBody. */
object HttpUrlConnectionFetcher : CatalogHttpFetcher {
    override fun fetch(url: String, accept: String, maxBytes: Int): CatalogHttpResponse {
        val connection = URL(url).openConnection() as HttpURLConnection
        try {
            connection.instanceFollowRedirects = false
            connection.connectTimeout = 15_000
            connection.readTimeout = 30_000
            connection.setRequestProperty("Accept", accept)
            val status = connection.responseCode
            val finalUrl = connection.url?.toString()
            if (status != 200) return CatalogHttpResponse(status, finalUrl, ByteArray(0))
            val body = connection.inputStream.use { input ->
                val out = java.io.ByteArrayOutputStream()
                val buffer = ByteArray(16 * 1024)
                var total = 0
                while (true) {
                    val read = input.read(buffer)
                    if (read < 0) break
                    total += read
                    if (total > maxBytes) return CatalogHttpResponse(status, finalUrl, null)
                    out.write(buffer, 0, read)
                }
                out.toByteArray()
            }
            return CatalogHttpResponse(status, finalUrl, body)
        } finally {
            connection.disconnect()
        }
    }
}

/** One offered asset of a discovered release. */
data class CatalogAssetOffer(
    val name: String,
    val sizeBytes: Long,
    val downloadUrl: String,
    val digest: String?,
)

enum class CatalogShape { LEGACY, UNIFIED }

sealed interface CatalogDiscoveryResult {
    data class Offer(
        val releaseTag: String,
        val catalogReleaseId: String,
        val shape: CatalogShape,
        /** Offers keyed by role: manifest, signature, desktop, devices, uaTemplates, uaCatalog?. */
        val assets: Map<String, CatalogAssetOffer>,
    ) : CatalogDiscoveryResult

    data class None(val reason: String) : CatalogDiscoveryResult
}

/**
 * Discovery, a port of catalogDiscovery.ts. Discovery answers one
 * question: does the data repository currently offer a catalog
 * release, and where are its files? Discovery is NOT trust — an offer
 * is an untrusted pointer that the staging pipeline re-validates in
 * full. Every failure returns [CatalogDiscoveryResult.None].
 */
object CatalogDiscovery {

    /** The releases endpoint of the compiled-in catalog source; the
     *  single definition lives in [CatalogSource] so a compile-time
     *  source override cannot fork away from discovery. */
    val RELEASES_ENDPOINT: String = CatalogSource.releasesLatestEndpoint
    const val MAX_METADATA_BYTES = 256 * 1024

    data class AssetSpec(val role: String, val name: String, val maxBytes: Int)

    val ASSET_CAPS: List<AssetSpec> = listOf(
        AssetSpec("manifest", "catalog-manifest.json", 64 * 1024),
        AssetSpec("signature", "catalog-manifest.sig", 1024),
        AssetSpec("desktop", "desktop-catalog.json", 1024 * 1024),
        AssetSpec("devices", "devices.json", 2 * 1024 * 1024),
        AssetSpec("uaTemplates", "ua_templates.json", 1024 * 1024),
    )
    val UNIFIED_ASSET = AssetSpec("uaCatalog", "unified-catalog.json", 2 * 1024 * 1024)

    val LEGACY_FILE_NAMES: Set<String> = ASSET_CAPS.map { it.name }.toSet()
    val UNIFIED_FILE_NAMES: Set<String> = LEGACY_FILE_NAMES + UNIFIED_ASSET.name

    fun specForName(name: String): AssetSpec? =
        ASSET_CAPS.firstOrNull { it.name == name } ?: if (name == UNIFIED_ASSET.name) UNIFIED_ASSET else null

    /** Classify an asset name set: exactly the legacy five or the unified six. */
    fun classifyAssetShape(names: Set<String>): CatalogShape? = when (names) {
        LEGACY_FILE_NAMES -> CatalogShape.LEGACY
        UNIFIED_FILE_NAMES -> CatalogShape.UNIFIED
        else -> null
    }

    private val TAG_PATTERN = Regex("""^catalog-(\d{4}\.\d{2}\.\d{2}\.\d+)$""")
    private val DIGEST_PATTERN = Regex("""^sha256:[0-9a-f]{64}$""")
    private val ASSET_HOSTS = setOf(
        "github.com",
        "objects.githubusercontent.com",
        "release-assets.githubusercontent.com",
    )

    fun isValidCatalogAssetUrl(raw: String?): Boolean {
        if (raw.isNullOrEmpty()) return false
        val schemeEnd = raw.indexOf("://")
        if (schemeEnd == -1) return false
        val afterScheme = raw.substring(schemeEnd + 3)
        val authorityEnd = afterScheme.indexOfAny(charArrayOf('/', '?', '#'))
        val authority = if (authorityEnd == -1) afterScheme else afterScheme.substring(0, authorityEnd)
        if (authority.contains(':')) return false
        val uri = try {
            URI(raw)
        } catch (e: Exception) {
            return false
        }
        if (uri.scheme != "https") return false
        if (!uri.userInfo.isNullOrEmpty()) return false
        // java.net.URI reports an explicit default port where the
        // reference's URL API normalizes it away; both are accepted.
        if (uri.port != -1 && uri.port != 443) return false
        return uri.host != null && ASSET_HOSTS.contains(uri.host)
    }

    fun discoverCatalogRelease(
        fetcher: CatalogHttpFetcher = HttpUrlConnectionFetcher,
    ): CatalogDiscoveryResult {
        fun none(reason: String) = CatalogDiscoveryResult.None(reason)
        val response = try {
            fetcher.fetch(RELEASES_ENDPOINT, "application/vnd.github+json", MAX_METADATA_BYTES)
        } catch (e: Exception) {
            return none("discovery request failed")
        }
        if (response.status != 200) return none("unexpected HTTP status ${response.status}")
        val finalUrl = response.finalUrl
        if (!finalUrl.isNullOrEmpty()) {
            val originOk = try {
                val uri = URI(finalUrl)
                uri.scheme == "https" && uri.host == "api.github.com" &&
                    (uri.port == -1 || uri.port == 443) && uri.userInfo.isNullOrEmpty()
            } catch (e: Exception) {
                false
            }
            if (!originOk) return none("discovery response arrived from an unexpected origin")
        }
        val bodyBytes = response.body ?: return none("discovery metadata is oversized")
        val bodyText = try {
            JsonParser.decodeUtf8Fatal(bodyBytes)
        } catch (e: Exception) {
            return none("discovery metadata is not valid UTF-8")
        }
        val release = try {
            JsonParser.parseStrict(bodyText)
        } catch (e: JsonParseException) {
            return none("discovery metadata is not valid strict JSON")
        }
        val releaseObj = release.asObjectOrNull()
            ?: return none("discovery metadata is not an object")
        val draft = releaseObj["draft"]
        val prerelease = releaseObj["prerelease"]
        if (!(draft is JsonBool && !draft.value) || !(prerelease is JsonBool && !prerelease.value)) {
            return none("latest release is a draft or prerelease")
        }
        val tag = releaseObj["tag_name"].asStringOrNull()
            ?: return none("release tag is missing")
        val tagMatch = TAG_PATTERN.matchEntire(tag)
            ?: return none("latest release is not a catalog release")
        val assetsArray = releaseObj["assets"].asArrayOrNull()
            ?: return none("release assets are missing")

        if (assetsArray.items.size != ASSET_CAPS.size &&
            assetsArray.items.size != ASSET_CAPS.size + 1
        ) {
            return none("catalog release does not carry exactly the expected assets")
        }
        val byName = LinkedHashMap<String, JsonObject>()
        for (assetValue in assetsArray.items) {
            val asset = assetValue.asObjectOrNull()
                ?: return none("release asset entry is malformed")
            val name = asset["name"].asStringOrNull()
            if (name.isNullOrEmpty()) return none("release asset entry is malformed")
            if (byName.containsKey(name)) return none("catalog release carries a duplicate asset")
            byName[name] = asset
        }

        fun readOffer(name: String, maxBytes: Int): Any {
            val a = byName[name] ?: return "catalog release is missing $name"
            val size = a["size"].asNumberOrNull()
            if (size == null || !size.isSafeInteger() || size.longValue() < 0 ||
                size.longValue() > maxBytes
            ) {
                return "asset $name reports an invalid or oversized size"
            }
            val url = a["browser_download_url"].asStringOrNull()
            if (!isValidCatalogAssetUrl(url)) {
                return "asset $name reports an unacceptable download URL"
            }
            var digest: String? = null
            val digestValue = a["digest"]
            if (digestValue != null && digestValue != JsonNull) {
                val d = digestValue.asStringOrNull()
                if (d == null || !DIGEST_PATTERN.matches(d)) {
                    return "asset $name reports a malformed digest"
                }
                digest = d
            }
            return CatalogAssetOffer(name, size.longValue(), url!!, digest)
        }

        val assets = LinkedHashMap<String, CatalogAssetOffer>()
        for (spec in ASSET_CAPS) {
            when (val offer = readOffer(spec.name, spec.maxBytes)) {
                is String -> return none(offer)
                is CatalogAssetOffer -> assets[spec.role] = offer
            }
        }
        val knownNames = LEGACY_FILE_NAMES + UNIFIED_ASSET.name
        for (name in byName.keys) {
            if (name !in knownNames) return none("catalog release carries unexpected assets")
        }
        var shape = CatalogShape.LEGACY
        if (byName.containsKey(UNIFIED_ASSET.name)) {
            when (val offer = readOffer(UNIFIED_ASSET.name, UNIFIED_ASSET.maxBytes)) {
                is String -> return none(offer)
                is CatalogAssetOffer -> assets[UNIFIED_ASSET.role] = offer
            }
            shape = CatalogShape.UNIFIED
        }
        return CatalogDiscoveryResult.Offer(
            releaseTag = tag,
            catalogReleaseId = tagMatch.groupValues[1],
            shape = shape,
            assets = assets,
        )
    }

    /**
     * Download one offered asset: the URL is re-validated at download
     * time (the offer is untrusted input), redirects are refused, and
     * the byte cap is enforced on bytes actually received. Throws on
     * any failure; callers fail closed.
     */
    fun fetchAssetBytes(
        url: String,
        maxBytes: Int,
        fetcher: CatalogHttpFetcher = HttpUrlConnectionFetcher,
    ): ByteArray {
        if (!isValidCatalogAssetUrl(url)) throw IllegalArgumentException("unacceptable download URL")
        val response = fetcher.fetch(url, "application/octet-stream", maxBytes)
        if (response.status != 200) throw IllegalStateException("unexpected HTTP status ${response.status}")
        return response.body ?: throw IllegalStateException("asset exceeds its size cap")
    }
}
