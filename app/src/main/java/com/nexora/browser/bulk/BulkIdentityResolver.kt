package com.nexora.browser.bulk

import com.nexora.browser.data.DevicePreset
import kotlin.random.Random

/** The concrete identity one bulk profile is created with. */
data class ResolvedBulkIdentity(
    val preset: DevicePreset,
    val osVersion: String,
    val ramGb: Int,
    val storageGb: Int,
    /**
     * Explicit browser version to store on the profile. Blank keeps the legacy
     * behaviour (installed WebView Chromium / preset Safari at browse time).
     */
    val browserVersion: String,
    /** Manual Safari version to store, following the legacy storage rule. */
    val manualSafariVersion: String
)

/**
 * Resolves one profile's identity from a platform template. Random selectors
 * draw only from the supplied catalog data — the platform's preset list, the
 * drawn preset's own OS/RAM/storage options, and the catalog browser-version
 * list — never from invented values. Pinned selectors return the pinned
 * values verbatim. When the device itself is random, OS/RAM/storage are
 * drawn from the drawn device (a version pinned for a different device
 * cannot apply). Returns null when no identity can be resolved.
 */
object BulkIdentityResolver {
    fun resolve(
        template: BulkTemplateDraft,
        platformPresets: List<DevicePreset>,
        browserVersions: List<String>,
        random: Random = Random.Default
    ): ResolvedBulkIdentity? {
        if (platformPresets.isEmpty()) return null
        val preset = if (template.deviceRandom) {
            platformPresets[random.nextInt(platformPresets.size)]
        } else {
            platformPresets.firstOrNull { it.id == template.deviceId } ?: return null
        }
        val osVersion = when {
            !template.deviceRandom && !template.osRandom && template.osVersion in preset.osVersions ->
                template.osVersion
            preset.osVersions.isNotEmpty() -> preset.osVersions[random.nextInt(preset.osVersions.size)]
            else -> return null
        }
        val ramGb = when {
            !template.deviceRandom && !template.ramRandom -> template.ramGb
            preset.ramOptions.isNotEmpty() -> preset.ramOptions[random.nextInt(preset.ramOptions.size)]
            else -> 0
        }
        val storageGb = when {
            !template.deviceRandom && !template.storageRandom -> template.storageGb
            preset.storageOptions.isNotEmpty() -> preset.storageOptions[random.nextInt(preset.storageOptions.size)]
            else -> 0
        }
        val browserVersion = when (template.browserMode) {
            "PINNED" -> template.browserVersion.takeIf { it in browserVersions }.orEmpty()
            "RANDOM" -> if (browserVersions.isNotEmpty()) browserVersions[random.nextInt(browserVersions.size)] else ""
            else -> ""
        }
        val manualSafariVersion =
            if (preset.isIos && preset.safariVersion.isBlank()) template.manualSafariVersion.trim() else ""
        return ResolvedBulkIdentity(preset, osVersion, ramGb, storageGb, browserVersion, manualSafariVersion)
    }
}
