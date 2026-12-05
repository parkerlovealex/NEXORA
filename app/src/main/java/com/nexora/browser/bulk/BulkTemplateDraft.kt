package com.nexora.browser.bulk

import org.json.JSONObject

/**
 * One platform's bulk-template selections. Every identity selector defaults
 * to Random: at creation each profile of the platform draws its own value
 * from the catalog data. A pinned selector keeps the pre-random behaviour —
 * the pinned value is applied verbatim to every profile of the platform.
 */
class BulkTemplateDraft {
    var deviceRandom: Boolean = true
    var deviceId: String = ""
    var osRandom: Boolean = true
    var osVersion: String = ""
    var ramRandom: Boolean = true
    /** Pinned RAM hint in GB; 0 means "Unknown", exactly as the legacy wizard stored it. */
    var ramGb: Int = 0
    var storageRandom: Boolean = true
    /** Pinned storage label in GB; 0 means "Unknown", exactly as the legacy wizard stored it. */
    var storageGb: Int = 0
    /** RANDOM | INSTALLED | PINNED. INSTALLED keeps the legacy runtime behaviour (no stored version). */
    var browserMode: String = "RANDOM"
    /** The pinned browser version; only meaningful when browserMode is PINNED. */
    var browserVersion: String = ""
    var manualSafariVersion: String = ""

    fun toJson(): JSONObject = JSONObject()
        .put("deviceRandom", deviceRandom)
        .put("deviceId", deviceId)
        .put("osRandom", osRandom)
        .put("osVersion", osVersion)
        .put("ramRandom", ramRandom)
        .put("ramGb", ramGb)
        .put("storageRandom", storageRandom)
        .put("storageGb", storageGb)
        .put("browserMode", browserMode)
        .put("browserVersion", browserVersion)
        .putOpt("manualSafariVersion", manualSafariVersion.takeIf { it.isNotEmpty() })

    companion object {
        fun fromJson(o: JSONObject): BulkTemplateDraft {
            val template = BulkTemplateDraft()
            template.deviceRandom = o.optBoolean("deviceRandom", true)
            template.deviceId = o.optString("deviceId")
            template.osRandom = o.optBoolean("osRandom", true)
            template.osVersion = o.optString("osVersion")
            template.ramRandom = o.optBoolean("ramRandom", true)
            template.ramGb = o.optInt("ramGb").coerceAtLeast(0)
            template.storageRandom = o.optBoolean("storageRandom", true)
            template.storageGb = o.optInt("storageGb").coerceAtLeast(0)
            template.browserMode = o.optString("browserMode", "RANDOM")
            template.browserVersion = o.optString("browserVersion")
            template.manualSafariVersion = o.optString("manualSafariVersion")
            return template
        }

        /**
         * Legacy drafts pinned one explicit device/OS/RAM/storage for the whole
         * batch and always used the installed WebView / preset Safari version.
         * Migrating them as fully pinned preserves their exact behaviour.
         */
        fun legacyPinned(
            deviceId: String,
            osVersion: String,
            ramGb: Int,
            storageGb: Int,
            manualSafariVersion: String
        ): BulkTemplateDraft {
            val template = BulkTemplateDraft()
            template.deviceRandom = false
            template.deviceId = deviceId
            template.osRandom = false
            template.osVersion = osVersion
            template.ramRandom = false
            template.ramGb = ramGb
            template.storageRandom = false
            template.storageGb = storageGb
            template.browserMode = "INSTALLED"
            template.manualSafariVersion = manualSafariVersion
            return template
        }
    }
}
