package com.nexora.browser.data.catalogremote

/**
 * A source of catalog release assets, addressed by file name. The
 * staging pipeline works against this abstraction only: production
 * uses [GitHubReleaseAssetSource] (a discovered, still untrusted
 * offer), tests use [MapAssetSource] entirely in memory.
 */
interface CatalogAssetSource {
    /** The exact set of asset file names this source carries. */
    fun assetNames(): Set<String>

    /** Bytes of one asset, or null on any failure (missing, oversized, transport). */
    fun fetchAsset(name: String): ByteArray?
}

/** In-memory asset source over a name -> bytes map. */
class MapAssetSource(private val assets: Map<String, ByteArray>) : CatalogAssetSource {
    override fun assetNames(): Set<String> = assets.keys
    override fun fetchAsset(name: String): ByteArray? = assets[name]
}

/**
 * Asset source backed by a discovery offer: every read re-validates
 * the asset URL and enforces the role's byte cap on bytes actually
 * received, exactly like the reference's fetchAssetBytes. The offer
 * is untrusted input; nothing here assumes discovery told the truth.
 */
class GitHubReleaseAssetSource(
    private val offer: CatalogDiscoveryResult.Offer,
    private val fetcher: CatalogHttpFetcher = HttpUrlConnectionFetcher,
) : CatalogAssetSource {

    override fun assetNames(): Set<String> = offer.assets.values.map { it.name }.toSet()

    override fun fetchAsset(name: String): ByteArray? {
        val spec = CatalogDiscovery.specForName(name) ?: return null
        val asset = offer.assets[spec.role] ?: return null
        if (asset.name != name) return null
        return try {
            CatalogDiscovery.fetchAssetBytes(asset.downloadUrl, spec.maxBytes, fetcher)
        } catch (e: Exception) {
            null
        }
    }
}
