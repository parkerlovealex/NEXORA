package com.nexora.browser.bulk

import com.nexora.browser.data.BrowserProfile
import com.nexora.browser.data.BrowserVersionLists
import com.nexora.browser.data.DevicePreset
import com.nexora.browser.data.ProxyEntry
import com.nexora.browser.util.UaBuilder
import java.net.URI

object BulkProfileValidator {
    fun validate(
        draft: BulkProfileDraft,
        existingProfiles: List<BrowserProfile>,
        presets: List<DevicePreset>,
        proxies: List<ProxyEntry>,
        browserVersions: BrowserVersionLists = BrowserVersionLists.EMPTY
    ): List<String> {
        val errors = mutableListOf<String>()
        if (draft.androidCount !in 0..50 || draft.iosCount !in 0..50) {
            errors += "Android and iOS counts must each be between 0 and 50."
        }
        if (draft.count !in 1..50) errors += "Profile count must be between 1 and 50."
        val safeCount = draft.count.coerceIn(0, 50)
        val prefix = draft.namePrefix.trim()
        if (prefix.isBlank()) errors += "Enter a profile name prefix."
        if (prefix.length > 60) errors += "Profile name prefix must be 60 characters or fewer."
        if (draft.perProfiles.size != draft.count) errors += "Per-profile settings do not match the batch count."

        val names = draft.perProfiles.take(safeCount).map { it.name.trim() }
        if (names.any { it.isBlank() }) errors += "Every profile needs a name."
        if (names.any { it.length > 60 }) errors += "Profile names must be 60 characters or fewer."
        if (names.map { it.lowercase() }.toSet().size != names.size) errors += "Generated profile names must be unique."
        val existingNames = existingProfiles.map { it.name.trim().lowercase() }.toSet()
        if (names.any { it.lowercase() in existingNames }) errors += "A generated name already exists. Change the prefix or profile names."

        if (draft.globalUserAgentMode !in setOf("AUTO", "CUSTOM")) errors += "Choose a valid global User-Agent mode."
        val rows = draft.perProfiles.take(safeCount)
        if (rows.count { it.targetOs == "ANDROID" } != draft.androidCount.coerceIn(0, 50) ||
            rows.count { it.targetOs == "IOS" } != draft.iosCount.coerceIn(0, 50)
        ) {
            errors += "Per-profile settings do not match the Android/iOS batch composition."
        }
        validateTemplate(
            platformLabel = "Android",
            isIos = false,
            active = draft.androidCount > 0,
            template = draft.androidTemplate,
            presets = presets,
            browserVersions = browserVersions.chromeAndroid,
            autoRowsPresent = rows.any { it.targetOs == "ANDROID" && it.userAgentMode == "AUTO" },
            globalAuto = draft.globalUserAgentMode == "AUTO",
            errors = errors
        )
        validateTemplate(
            platformLabel = "iOS",
            isIos = true,
            active = draft.iosCount > 0,
            template = draft.iosTemplate,
            presets = presets,
            browserVersions = browserVersions.safariIos,
            autoRowsPresent = rows.any { it.targetOs == "IOS" && it.userAgentMode == "AUTO" },
            globalAuto = draft.globalUserAgentMode == "AUTO",
            errors = errors
        )

        val startupUrls = parseStartupUrls(draft.startupUrlsText)
        if (startupUrls.size > 20) errors += "A profile can open at most 20 startup tabs in this release."
        startupUrls.forEachIndexed { index, url ->
            try {
                val uri = URI(url)
                if (uri.scheme?.lowercase() !in listOf("http", "https") || uri.host.isNullOrBlank()) {
                    errors += "Startup URL ${index + 1} must be a valid HTTP or HTTPS URL."
                }
            } catch (_: Exception) {
                errors += "Startup URL ${index + 1} is invalid."
            }
        }

        if (draft.globalUserAgentMode == "CUSTOM" && !validUa(draft.globalUserAgent)) {
            errors += "The global custom User-Agent is missing or invalid."
        }
        draft.perProfiles.take(safeCount).forEachIndexed { index, row ->
            if (row.userAgentMode !in setOf("AUTO", "CUSTOM")) errors += "${row.name.ifBlank { "Profile ${index + 1}" }} has an invalid User-Agent mode."
            if (row.userAgentMode == "CUSTOM" && !validUa(row.userAgent)) {
                errors += "${row.name.ifBlank { "Profile ${index + 1}" }} has an invalid custom User-Agent."
            }
        }

        val proxyById = proxies.associateBy { it.id }
        val selectedIds = buildSet {
            val usesGlobal = draft.perProfiles.take(safeCount).any { it.proxySelection == "GLOBAL" }
            if (usesGlobal && draft.globalProxyId.isNotBlank()) add(draft.globalProxyId)
            draft.perProfiles.take(safeCount).forEach { row ->
                if (row.proxySelection.isNotBlank() && row.proxySelection != "GLOBAL" && row.proxySelection != "NONE") add(row.proxySelection)
            }
        }
        selectedIds.forEach { id ->
            val proxy = proxyById[id]
            if (proxy == null) errors += "A selected proxy no longer exists in the proxy library."
            else if (!proxy.isSupportedByProxyRelay) {
                errors += "${proxy.name}: ${proxy.type} is imported but not supported by the current NEXORA proxy relay."
            }
        }

        if (draft.webrtcMode !in setOf("DISABLED", "REAL_IP")) errors += "Choose a supported WebRTC API mode."
        if (draft.timezoneMode !in setOf("DEVICE", "CUSTOM", "IP")) errors += "Choose Auto (IP-based), Device or Custom timezone mode."
        if (draft.languageMode !in setOf("DEVICE", "CUSTOM", "IP")) errors += "Choose Auto (IP-based), Device or Custom language mode."
        if (draft.mediaDevicesNoise || draft.clientRectsNoise || draft.speechSynthesisNoise) {
            errors += "Roadmap-only fingerprint controls cannot be saved as active protections in this release."
        }
        if (draft.dntMode !in setOf("DEFAULT", "ENABLE", "DISABLE")) errors += "Choose a valid Do Not Track setting."
        if (draft.timezoneMode == "CUSTOM" && draft.customTimezone !in java.util.TimeZone.getAvailableIDs()) {
            errors += "Enter a valid IANA timezone identifier."
        }
        if (draft.timezoneMode == "IP" && draft.customTimezone.isNotBlank() &&
            draft.customTimezone !in java.util.TimeZone.getAvailableIDs()
        ) {
            errors += "Enter a valid IANA timezone identifier for the Auto (IP-based) fallback, or leave it blank."
        }
        if (draft.languageMode == "CUSTOM" && !draft.customLanguage.matches(Regex("^[a-zA-Z]{2,8}(-[a-zA-Z0-9]{1,8})*$"))) {
            errors += "Enter a valid language tag such as en-US."
        }
        if (draft.languageMode == "IP" && draft.customLanguage.isNotBlank() &&
            !draft.customLanguage.matches(Regex("^[a-zA-Z]{2,8}(-[a-zA-Z0-9]{1,8})*$"))
        ) {
            errors += "Enter a valid language tag such as en-US for the Auto (IP-based) fallback, or leave it blank."
        }
        return errors.distinct()
    }

    /**
     * Validates one platform's template. Random selectors need no value checks —
     * creation draws only from the catalog lists validated here for availability.
     * Pinned selectors must name values that exist in the catalog data.
     */
    private fun validateTemplate(
        platformLabel: String,
        isIos: Boolean,
        active: Boolean,
        template: BulkTemplateDraft,
        presets: List<DevicePreset>,
        browserVersions: List<String>,
        autoRowsPresent: Boolean,
        globalAuto: Boolean,
        errors: MutableList<String>
    ) {
        if (!active) return
        val pool = presets.filter { it.isIos == isIos }
        if (pool.isEmpty()) {
            errors += "No $platformLabel device presets are available in the catalog."
            return
        }
        if (template.browserMode !in setOf("RANDOM", "INSTALLED", "PINNED")) {
            errors += "Choose a valid $platformLabel browser version mode."
        }
        if (template.browserMode == "PINNED" && template.browserVersion !in browserVersions) {
            errors += "Choose a $platformLabel browser version from the catalog."
        }
        if (!template.deviceRandom) {
            val preset = pool.firstOrNull { it.id == template.deviceId }
            if (preset == null) {
                errors += "Choose a supported $platformLabel device preset."
                return
            }
            if (!template.osRandom && template.osVersion !in preset.osVersions) {
                errors += "Choose a valid OS version for the selected $platformLabel device."
            }
        }
        if (isIos && globalAuto && autoRowsPresent) {
            // An AUTO iOS profile needs a resolvable Safari version at creation:
            // a drawn/pinned catalog browser version, or the preset/manual pair.
            val browserVersionResolves = when (template.browserMode) {
                "PINNED" -> UaBuilder.isVersion(template.browserVersion)
                "RANDOM" -> browserVersions.isNotEmpty()
                else -> false
            }
            if (!browserVersionResolves) {
                val candidates = if (template.deviceRandom) pool else pool.filter { it.id == template.deviceId }
                if (candidates.none { UaBuilder.safariVersion(it, template.manualSafariVersion) != null }) {
                    errors += "Enter a manual Safari version or choose a custom User-Agent."
                }
            }
        }
    }

    fun parseStartupUrls(text: String): List<String> = text.lines().map { it.trim() }.filter { it.isNotEmpty() }

    private fun validUa(value: String): Boolean =
        value.trim().length in 20..2048 && value.contains("Mozilla/", ignoreCase = true)
}
