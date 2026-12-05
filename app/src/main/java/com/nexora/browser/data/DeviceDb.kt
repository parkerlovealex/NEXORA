package com.nexora.browser.data

import android.content.Context
import com.nexora.browser.util.UaBuilder
import org.json.JSONArray
import org.json.JSONObject

/** Loads the last validated remote catalog, with the bundled asset as offline fallback. */
object DeviceDb {

    @Volatile
    private var cached: List<DevicePreset>? = null

    fun load(context: Context): List<DevicePreset> {
        cached?.let { return it }
        val downloaded = DeviceDataUpdater.activeDataText(context)
        val result = downloaded?.let { parseCatalog(it) }
            ?: readBundledText(context)?.let { parseCatalog(it) }
            ?: emptyList()
        cached = result
        return result
    }

    fun find(context: Context, deviceId: String): DevicePreset? =
        load(context).firstOrNull { it.id == deviceId }

    /** Only templates with explicit evidence metadata are exposed to the generator. */
    fun loadVerifiedUserAgentTemplates(context: Context): List<UserAgentTemplate> {
        val devices = DeviceDataUpdater.activeDataText(context) ?: readBundledText(context) ?: return emptyList()
        val templates = DeviceDataUpdater.activeTemplates(devices, readBundledText(context, "ua_templates.json"))
        return PublishedUserAgentTemplates.read(templates, devices)
    }

    fun invalidateCache() {
        cached = null
    }

    fun dataVersion(context: Context): String = readMeta(context).optString("dataVersion", "")

    fun chromeVersion(context: Context): String =
        readMeta(context).optJSONObject("versions")?.optString("chrome").orEmpty()

    /**
     * Browser versions bulk creation may offer/draw from: the active catalog's
     * `meta.browserVersions` first, verified UA templates as the fallback.
     */
    fun browserVersionLists(context: Context): BrowserVersionLists {
        val meta = readMeta(context)
        val (chrome, safari) = CatalogBrowserVersions.fromDevicesMeta(meta)
        if (chrome.isNotEmpty() && safari.isNotEmpty()) {
            return BrowserVersionLists(
                chrome, safari,
                CatalogBrowserVersions.SOURCE_DEVICE_CATALOG,
                CatalogBrowserVersions.SOURCE_DEVICE_CATALOG
            )
        }
        val templates = runCatching { loadVerifiedUserAgentTemplates(context) }.getOrDefault(emptyList())
        return CatalogBrowserVersions.resolve(meta, templates)
    }

    private fun readMeta(context: Context): JSONObject {
        val downloaded = DeviceDataUpdater.activeDataText(context)
        val candidates = listOfNotNull(downloaded, readBundledText(context))
        for (text in candidates) {
            try {
                val meta = JSONObject(text).optJSONObject("meta")
                if (meta != null) return meta
            } catch (_: Exception) {
                // Try the bundled copy if a local snapshot is damaged.
            }
        }
        return JSONObject()
    }

    internal fun readBundledText(context: Context, asset: String = "devices.json"): String? {
        return try {
            context.assets.open(asset).bufferedReader().use { it.readText() }
        } catch (_: Exception) {
            null
        }
    }

    internal fun parseCatalog(text: String): List<DevicePreset>? {
        return try {
            val root = JSONObject(text)
            val result = mutableListOf<DevicePreset>()
            parseArray(root.optJSONArray("android"), isIos = false, out = result)
            val versions = root.optJSONObject("meta")?.optJSONObject("browserVersions")?.optJSONArray("safariIos")
            val safari = stringList(versions).firstOrNull(UaBuilder::isVersion).orEmpty()
            parseArray(root.optJSONArray("ios_emulation"), isIos = true, out = result, safariVersion = safari)
            result.takeIf { it.isNotEmpty() }
        } catch (_: Exception) {
            null
        }
    }

    private fun parseArray(array: JSONArray?, isIos: Boolean, out: MutableList<DevicePreset>, safariVersion: String = "") {
        if (array == null) return
        for (i in 0 until array.length()) {
            val o = array.optJSONObject(i) ?: continue
            val display = o.optJSONObject("display") ?: continue
            val id = o.optString("id")
            val brand = o.optString("brand")
            val model = o.optString("model")
            val uaModel = o.optString("uaModel")
            val width = display.optInt("w")
            val height = display.optInt("h")
            val dpr = display.optDouble("dpr", Double.NaN)
            if (id.isBlank() || brand.isBlank() || model.isBlank() || uaModel.isBlank() ||
                width <= 0 || height <= 0 || !dpr.isFinite() || dpr <= 0.0
            ) continue
            out.add(
                DevicePreset(
                    id = id,
                    brand = brand,
                    model = model,
                    uaModel = uaModel,
                    widthPx = width,
                    heightPx = height,
                    dpr = dpr,
                    ramOptions = intList(o.optJSONArray("ramGb")),
                    storageOptions = intList(o.optJSONArray("storageGb")),
                    cores = o.optInt("cores").coerceAtLeast(0),
                    gpu = o.optString("gpu"),
                    osVersions = stringList(o.optJSONArray("osVersions")),
                    isIos = isIos,
                    safariVersion = safariVersion,
                    osBuilds = o.optJSONObject("builds")?.let { builds ->
                        builds.keys().asSequence().associateWith { builds.optString(it) }
                    }.orEmpty()
                )
            )
        }
    }

    private fun intList(array: JSONArray?): List<Int> {
        if (array == null) return emptyList()
        val list = mutableListOf<Int>()
        for (i in 0 until array.length()) {
            val value = array.optInt(i)
            if (value > 0) list.add(value)
        }
        return list
    }

    private fun stringList(array: JSONArray?): List<String> {
        if (array == null) return emptyList()
        val list = mutableListOf<String>()
        for (i in 0 until array.length()) {
            val value = (array.opt(i) as? String)?.trim().orEmpty()
            if (value.isNotEmpty()) list.add(value)
        }
        return list
    }
}
