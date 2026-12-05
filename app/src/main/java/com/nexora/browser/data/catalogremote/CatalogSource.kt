package com.nexora.browser.data.catalogremote

/**
 * The catalog source this build is compiled against: the single
 * definition of where catalog releases come from and whether that
 * source is the production repository or a test one. Discovery
 * ([CatalogDiscovery.RELEASES_ENDPOINT]) reads its endpoint from
 * here, and the catalog diagnostics report takes its `catalogSource`
 * value from [KIND], so the two can never disagree.
 *
 * COMPILE-TIME OVERRIDE POINT: a future test build points the
 * consumer at a test repository by changing [KIND] and [REPOSITORY]
 * in this one file at compile time (and nothing else). No runtime
 * switch, preference or server-driven value may ever change them —
 * the endpoint is part of what the build is, exactly like the
 * trusted key table in [CatalogKeys]. A regression test pins
 * [CatalogDiscovery.RELEASES_ENDPOINT] to [releasesLatestEndpoint]
 * so the override cannot silently fork away from discovery.
 */
object CatalogSource {

    /** "production" for the live repository, "test" for a test one. */
    const val KIND: String = "production"

    /** The GitHub repository that publishes signed catalog releases. */
    const val REPOSITORY: String = "parkerlovealex/NEXORA"

    /** The GitHub "latest release" endpoint of [REPOSITORY]. */
    val releasesLatestEndpoint: String =
        "https://api.github.com/repos/$REPOSITORY/releases/latest"
}
