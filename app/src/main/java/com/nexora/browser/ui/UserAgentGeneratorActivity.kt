package com.nexora.browser.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.os.Bundle
import android.text.InputType
import android.text.TextWatcher
import android.text.Editable
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.WebSettings
import android.widget.AutoCompleteTextView
import android.widget.CheckBox
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.google.android.material.button.MaterialButton
import com.google.android.material.card.MaterialCardView
import com.nexora.browser.R
import com.nexora.browser.util.UiFeedback
import com.nexora.browser.data.DeviceDb
import com.nexora.browser.data.DevicePreset
import com.nexora.browser.data.GeneratedUserAgent
import com.nexora.browser.data.UserAgentBatch
import com.nexora.browser.data.UserAgentBatchStore
import com.nexora.browser.data.UserAgentTemplate
import com.nexora.browser.util.GeneratedUaCopy
import com.nexora.browser.util.UserAgentGenerationEngine
import com.nexora.browser.util.UserAgentGenerationRequest
import java.util.Locale
import java.util.UUID

/** Standalone, database-driven User-Agent generator. */
class UserAgentGeneratorActivity : AppCompatActivity() {
    private lateinit var presets: List<DevicePreset>
    private lateinit var inAppTemplates: List<UserAgentTemplate>
    private lateinit var batchStore: UserAgentBatchStore
    private lateinit var root: LinearLayout
    private lateinit var androidCountField: EditText
    private lateinit var iosCountField: EditText
    private lateinit var localeField: EditText
    private lateinit var countryField: AutoCompleteTextView
    private lateinit var androidDeviceButton: MaterialButton
    private lateinit var iosDeviceButton: MaterialButton
    private lateinit var distributionSpinner: Spinner
    private lateinit var androidDeviceModeSpinner: Spinner
    private lateinit var iosDeviceModeSpinner: Spinner
    private lateinit var androidVersionSpinner: Spinner
    private lateinit var iosVersionSpinner: Spinner
    private var manualSafariField: EditText? = null
    private lateinit var resultPanel: LinearLayout
    private lateinit var savedBatchesPanel: LinearLayout
    private lateinit var resultSummary: TextView
    private lateinit var customDistributionButton: MaterialButton
    private val selectedAndroidIds = linkedSetOf<String>()
    private val selectedIosIds = linkedSetOf<String>()
    private val selectedInAppIds = linkedSetOf<String>()
    private var customDeviceCounts = mutableMapOf<String, Int>()
    private var lastBatch: UserAgentBatch? = null
    private var androidChromeChecked = true
    private var iosSafariChecked = true

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        presets = DeviceDb.load(this)
        inAppTemplates = DeviceDb.loadVerifiedUserAgentTemplates(this)
        batchStore = UserAgentBatchStore(this)
        buildUi()
        @Suppress("DEPRECATION")
        overridePendingTransition(android.R.anim.slide_in_left, android.R.anim.fade_out)
        manualSafariField?.setText(savedInstanceState?.getString("manualSafariVersion").orEmpty())
        savedInstanceState?.getString(STATE_BATCH_ID)?.let { id ->
            lastBatch = readLocalStore { batchStore.find(id) }.getOrElse { return }
            lastBatch?.let { renderResults(it.records, it.name) }
        }
    }

    override fun onResume() {
        super.onResume()
        if (::savedBatchesPanel.isInitialized) renderSavedBatches()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        outState.putString("manualSafariVersion", manualSafariField?.text?.toString())
        outState.putString(STATE_BATCH_ID, lastBatch?.id.orEmpty())
        super.onSaveInstanceState(outState)
    }

    private fun buildUi() {
        val page = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(color(R.color.nexora_bg))
        }
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(14), dp(16), dp(14))
            setBackgroundColor(color(R.color.nexora_header))
        }
        val top = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        val back = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
            text = "‹"; textSize = 24f; isAllCaps = false; minWidth = dp(44); minimumWidth = dp(44)
            cornerRadius = dp(12); strokeColor = ColorStateList.valueOf(color(R.color.nexora_line))
            backgroundTintList = ColorStateList.valueOf(color(R.color.nexora_raised))
            setTextColor(color(R.color.nexora_text)); setOnClickListener { finish() }
        }
        top.addView(back, LinearLayout.LayoutParams(dp(44), dp(44)))
        val brand = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(12), 0, 0, 0) }
        brand.addView(text("N E X O R A   /   T O O L S", 9f, R.color.nexora_accent, true).apply { letterSpacing = 0.12f })
        brand.addView(text("User-Agent Generator", 22f, R.color.nexora_text, true))
        brand.addView(text("Build reusable UA sets from the local verified catalog.", 11f, R.color.nexora_muted).apply { setPadding(0, dp(2), 0, 0) })
        top.addView(brand, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        header.addView(top)
        val dbVersion = DeviceDb.dataVersion(this).ifBlank { "Bundled catalog" }
        val badge = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
            background = rounded(color(R.color.nexora_accent_soft), 0, 999)
            setPadding(dp(10), dp(5), dp(10), dp(5))
        }
        val badgeDot = View(this).apply {
            background = android.graphics.drawable.GradientDrawable().apply {
                shape = android.graphics.drawable.GradientDrawable.OVAL
                setColor(color(R.color.nexora_accent))
            }
        }
        badge.addView(badgeDot, LinearLayout.LayoutParams(dp(7), dp(7)))
        badge.addView(text("DATABASE  ·  $dbVersion", 10f, R.color.nexora_accent, true).apply { setPadding(dp(6), 0, 0, 0) })
        header.addView(badge, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { marginStart = dp(56); topMargin = dp(12) })
        page.addView(header)
        page.addView(View(this).apply { setBackgroundColor(color(R.color.nexora_line)) }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)))

        val scroll = ScrollView(this).apply { clipToPadding = false }
        root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(16), dp(16), dp(16), dp(28)) }
        scroll.addView(root)
        page.addView(scroll, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))

        val locale = section("01  /  Country & locale", "Search a country to suggest a locale, then edit the language tag if needed. Locale is metadata, not part of the UA string.")
        locale.addView(text("Country / region", 11f, R.color.nexora_muted, true).apply { setPadding(0, dp(7), 0, dp(3)) })
        val countries = CountryChoice.choices(Locale.getDefault())
        countryField = AutoCompleteTextView(this).apply {
            hint = "Search country..."; threshold = 1; setTextColor(color(R.color.nexora_text)); setHintTextColor(color(R.color.nexora_muted))
            background = rounded(color(R.color.nexora_raised), color(R.color.nexora_line), 14); setPadding(dp(14), 0, dp(14), 0)
            setAdapter(android.widget.ArrayAdapter(this@UserAgentGeneratorActivity, android.R.layout.simple_dropdown_item_1line, countries))
            setOnItemClickListener { parent, _, position, _ ->
                val selected = parent.getItemAtPosition(position) as? CountryChoice ?: return@setOnItemClickListener
                localeField.setText(selected.languageTag(Locale.getDefault()))
            }
        }
        locale.addView(countryField, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(50)))
        localeField = field(locale, "Language tag", "en-US", Locale.getDefault().toLanguageTag(), InputType.TYPE_CLASS_TEXT)

        val devices = section("02  /  Device selection", "Use the complete catalog or restrict generation to models you select.")
        androidDeviceModeSpinner = spinner(devices, "Android device pool", listOf("Random devices from database", "Only selected devices"))
        androidDeviceButton = button("Choose Android devices") { chooseDevices(false) }
        devices.addView(androidDeviceButton, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(46)).apply { topMargin = dp(6) })
        iosDeviceModeSpinner = spinner(devices, "iOS device pool", listOf("Random devices from database", "Only selected devices"))
        iosDeviceButton = button("Choose iOS devices") { chooseDevices(true) }
        devices.addView(iosDeviceButton, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(46)).apply { topMargin = dp(6) })
        distributionSpinner = spinner(devices, "Distribution", listOf("Balanced across devices", "Random device selection", "Custom per-device quantities"))
        customDistributionButton = button("Configure custom quantities") { configureCustomDistribution() }
        devices.addView(customDistributionButton)
        customDistributionButton.visibility = View.GONE
        distributionSpinner.setSelection(0)
        distributionSpinner.onItemSelectedListener = selectionListener { position ->
            customDistributionButton.visibility = if (position == 2) View.VISIBLE else View.GONE
        }
        addVersionSpinner(devices, "Android OS version", false).also { androidVersionSpinner = it }
        addVersionSpinner(devices, "iOS version", true).also { iosVersionSpinner = it }

        val browser = section("03  /  App templates", "Browser families and optional in-app templates. Only templates supported by the current database and installed engine can be generated.")
        val chrome = CheckBox(this).apply { text = "Chrome · Android · installed WebView Chromium"; isChecked = true; setTextColor(color(R.color.nexora_text)); buttonTintList = ColorStateList.valueOf(color(R.color.nexora_accent)); setOnCheckedChangeListener { _, checked -> androidChromeChecked = checked } }
        browser.addView(chrome)
        val safari = CheckBox(this).apply { text = "Safari · iOS compatibility template"; isChecked = true; setTextColor(color(R.color.nexora_text)); buttonTintList = ColorStateList.valueOf(color(R.color.nexora_accent)); setOnCheckedChangeListener { _, checked -> iosSafariChecked = checked } }
        browser.addView(safari)
        if (presets.any { it.isIos && it.safariVersion.isBlank() }) {
            manualSafariField = field(browser, "Safari version (manual)", "Enter the Safari version", "", InputType.TYPE_CLASS_TEXT)
        }
        addNote(browser, "Not yet available", "Firefox, Edge and Opera require verified browser-specific UA templates in the GitHub catalog. NEXORA will not invent browser versions or strings.")

        addNote(browser, "In-app browsers (optional)", "Nothing is included unless you explicitly select an evidence-backed template.")
        if (inAppTemplates.isEmpty()) {
            addNote(browser, "No verified templates published", "The current device catalog has no evidence-backed in-app UA templates. This section will populate automatically when the database publishes verified records.")
        } else {
            inAppTemplates.distinctBy { it.appId }.forEach { template ->
                val check = CheckBox(this).apply {
                    text = template.displayName
                    setTextColor(color(R.color.nexora_text))
                    buttonTintList = ColorStateList.valueOf(color(R.color.nexora_accent))
                    setOnCheckedChangeListener { _, checked -> if (checked) selectedInAppIds.add(template.appId) else selectedInAppIds.remove(template.appId) }
                }
                browser.addView(check)
            }
        }

        val os = section("04  /  Count", "Generate Android and iOS templates in one batch. Each platform has its own quantity.")
        androidCountField = field(os, "Android quantity", "10", "10", InputType.TYPE_CLASS_NUMBER)
        iosCountField = field(os, "iOS quantity", "0", "0", InputType.TYPE_CLASS_NUMBER)
        val total = text("TOTAL  ·  10", 13f, R.color.nexora_accent, true)
        os.addView(total)
        val updateTotal = {
            val a = androidCountField.text.toString().toIntOrNull() ?: 0
            val i = iosCountField.text.toString().toIntOrNull() ?: 0
            total.text = "TOTAL  ·  ${a + i} / 500"
            total.setTextColor(color(if (a + i in 1..500) R.color.nexora_accent else R.color.nexora_cta))
        }
        androidCountField.addTextChangedListener(watcher { updateTotal() })
        iosCountField.addTextChangedListener(watcher { updateTotal() })

        val generate = section("05  /  Generate", "Generate up to 500 records. Results are saved locally as a reusable batch.")
        addButton(generate, "Generate User-Agents", primary = true, heightDp = 52) { generateBatch() }
        resultPanel = section("Results", "Generated records appear here. Copy the full batch, copy any single record, or send it to Profile Studio.")
        resultSummary = text("", 12f, R.color.nexora_muted).apply { visibility = View.GONE }
        resultPanel.addView(resultSummary)
        resultPanel.addView(emptyState("No batch generated yet", "Run a generation above and every record will appear here as its own card, ready to copy."))
        savedBatchesPanel = section("Saved batches", "Locally stored UA batches can be reopened or deleted. Nothing is uploaded.")
        renderSavedBatches()
        addNote(root, "Runtime honesty", "An iOS UA is a compatibility template, not an iOS browser runtime. Applying any UA changes the string only; it does not replace Android WebView, the operating system or device hardware.")
        setContentView(page)
        UiFeedback.install(page)
    }

    private fun generateBatch() {
        lastBatch = null
        val androidCount = androidCountField.text.toString().toIntOrNull() ?: 0
        val iosCount = iosCountField.text.toString().toIntOrNull() ?: 0
        val androidMode = if (androidDeviceModeSpinner.selectedItemPosition == 1) "SELECTED" else "RANDOM"
        val iosMode = if (iosDeviceModeSpinner.selectedItemPosition == 1) "SELECTED" else "RANDOM"
        val distribution = when (distributionSpinner.selectedItemPosition) { 1 -> "RANDOM"; 2 -> "CUSTOM"; else -> "BALANCED" }
        val request = UserAgentGenerationRequest(
            androidCount = androidCount,
            iosCount = iosCount,
            androidDeviceMode = androidMode,
            iosDeviceMode = iosMode,
            selectedAndroidDeviceIds = selectedAndroidIds.toSet(),
            selectedIosDeviceIds = selectedIosIds.toSet(),
            distributionMode = distribution,
            customDeviceCounts = customDeviceCounts.toMap(),
            androidOsVersion = versionValue(androidVersionSpinner),
            iosOsVersion = versionValue(iosVersionSpinner),
            manualSafariVersion = manualSafariField?.text?.toString().orEmpty(),
            androidBrowserFamilies = if (androidChromeChecked) setOf("Chrome") else emptySet(),
            iosBrowserFamilies = if (iosSafariChecked) setOf("Safari") else emptySet(),
            inAppBrowserIds = selectedInAppIds.toSet(),
            locale = localeField.text.toString().trim()
        )
        val native = WebSettings.getDefaultUserAgent(this)
        val errors = UserAgentGenerationEngine.validate(request, presets, inAppTemplates, native)
        if (errors.isNotEmpty()) {
            AlertDialog.Builder(this).setTitle("Check generation settings").setMessage(errors.joinToString("\n\n• ", prefix = "• ")).setPositiveButton("OK", null).show()
            return
        }
        try {
            val records = UserAgentGenerationEngine.generate(
                request, presets, inAppTemplates, native, DeviceDb.dataVersion(this), System.nanoTime().toInt()
            )
            val batch = UserAgentBatch(
                id = UUID.randomUUID().toString(),
                name = "UA batch · ${records.size} records",
                createdAt = System.currentTimeMillis(),
                databaseVersion = DeviceDb.dataVersion(this),
                records = records
            )
            if (!batchStore.save(batch)) {
                toast("Generated ${records.size} records, but the local batch could not be saved. Copy or retry before leaving.")
                renderResults(records, batch.name)
                return
            }
            lastBatch = batch
            renderResults(records, batch.name)
            renderSavedBatches()
            toast("Generated and saved ${records.size} User-Agent records")
        } catch (e: Exception) {
            toast("Generation failed: ${e.message ?: "unknown error"}")
        }
    }

    private fun renderResults(records: List<GeneratedUserAgent>, batchName: String) {
        // The results body holds the summary at index 0; everything after it
        // (the empty state, or a previous render's cards and actions) is rebuilt.
        while (resultPanel.childCount > 1) resultPanel.removeViewAt(1)
        resultSummary.visibility = View.VISIBLE
        resultSummary.text = "$batchName\n${records.size} records · ${records.count { it.targetOs == "ANDROID" }} Android · ${records.count { it.targetOs == "IOS" }} iOS · database ${records.firstOrNull()?.databaseVersion ?: "unknown"}"
        records.take(12).forEachIndexed { index, row ->
            val card = resultCard(index, row, records)
            resultPanel.addView(card, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(8) })
            animateCardIn(card, index)
        }
        if (records.size > 12) {
            resultPanel.addView(text("… ${records.size - 12} more records. Use View all records to see and copy each one.", 11f, R.color.nexora_muted).apply { setPadding(0, dp(8), 0, dp(2)) })
        }
        addButton(resultPanel, "Copy all User-Agents") {
            copyToClipboard("NEXORA User-Agents", GeneratedUaCopy.allText(records), "Copied ${records.size} User-Agent strings")
        }
        if (records.any { it.targetOs == "ANDROID" }) addButton(resultPanel, "Copy Android UAs") {
            val values = GeneratedUaCopy.platformText(records, "ANDROID")
            copyToClipboard("NEXORA Android User-Agents", values, "Copied ${records.count { it.targetOs == "ANDROID" }} Android UAs")
        }
        if (records.any { it.targetOs == "IOS" }) addButton(resultPanel, "Copy iOS UA templates") {
            val values = GeneratedUaCopy.platformText(records, "IOS")
            copyToClipboard("NEXORA iOS UA templates", values, "Copied ${records.count { it.targetOs == "IOS" }} iOS templates")
        }
        addButton(resultPanel, "View all records") { showAllRecords(records) }
        addButton(resultPanel, "Export JSON") {
            val json = org.json.JSONArray().apply { records.forEach { put(it.toJson()) } }.toString(2)
            shareText("NEXORA User-Agent batch", json, "application/json")
        }
        addButton(resultPanel, "Use this batch in Profile Studio", primary = true) {
            val batch = lastBatch
            if (batch == null) toast("This batch was not saved. Generate again after checking device storage.")
            else startActivity(Intent(this, ProfileStudioActivity::class.java).putExtra(ProfileStudioActivity.EXTRA_UA_BATCH_ID, batch.id))
        }
        UiFeedback.install(resultPanel)
    }

    /**
     * One designed result card per generated record (presentation only):
     * a platform chip, the same device summary line the old text preview
     * showed, the UA string in monospace, and a Copy button that copies
     * exactly [GeneratedUaCopy.recordText] for that record — the same
     * string the "View all records" list copies.
     */
    private fun resultCard(index: Int, row: GeneratedUserAgent, records: List<GeneratedUserAgent>): MaterialCardView {
        val card = MaterialCardView(this).apply {
            radius = dp(16).toFloat(); cardElevation = 0f
            setCardBackgroundColor(color(R.color.nexora_raised)); strokeWidth = dp(1); strokeColor = color(R.color.nexora_line)
        }
        val content = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(14), dp(12), dp(14), dp(12)) }
        val headerRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        val isIos = row.targetOs == "IOS"
        val chip = text(row.targetOs, 9f, if (isIos) R.color.nexora_muted else R.color.nexora_accent, true).apply {
            gravity = Gravity.CENTER
            background = rounded(if (isIos) color(R.color.nexora_surface) else color(R.color.nexora_accent_soft), 0, 999)
            setPadding(dp(8), dp(3), dp(8), dp(3))
        }
        headerRow.addView(chip)
        val manual = row.manualSafariVersion.takeIf { it.isNotEmpty() }?.let { " · Safari $it (manual)" }.orEmpty()
        headerRow.addView(
            text("${index + 1}. ${row.deviceName} · ${row.osVersion} · ${row.browserFamily}$manual", 12f, R.color.nexora_text, true).apply { setPadding(dp(8), 0, 0, 0) },
            LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        )
        content.addView(headerRow)
        content.addView(text(row.userAgent, 11f, R.color.nexora_text).apply {
            typeface = android.graphics.Typeface.MONOSPACE
            setTextIsSelectable(true)
            setPadding(0, dp(8), 0, dp(10))
        })
        val copy = button("Copy this UA") {
            copyToClipboard("NEXORA User-Agent", GeneratedUaCopy.recordText(records, index), "Copied 1 User-Agent string")
        }
        content.addView(copy, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(40)))
        card.addView(content)
        return card
    }

    /** Restrained staggered fade + rise for result cards; platform animator only. */
    private fun animateCardIn(card: View, index: Int) {
        card.alpha = 0f
        card.translationY = dp(12).toFloat()
        card.animate().alpha(1f).translationY(0f)
            .setStartDelay((index * 45).toLong())
            .setDuration(220)
            .start()
    }

    override fun finish() {
        super.finish()
        @Suppress("DEPRECATION")
        overridePendingTransition(android.R.anim.fade_in, android.R.anim.slide_out_right)
    }

    private fun showAllRecords(records: List<GeneratedUserAgent>) {
        val list = RecyclerView(this).apply {
            layoutManager = LinearLayoutManager(this@UserAgentGeneratorActivity)
            adapter = GeneratedUaRecordAdapter(records) { value ->
                copyToClipboard("NEXORA User-Agent", value, "Copied 1 User-Agent string")
            }
            setPadding(dp(14), dp(10), dp(14), dp(2))
            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(420))
        }
        AlertDialog.Builder(this)
            .setTitle("All ${records.size} records")
            .setView(list)
            .setPositiveButton("Close", null)
            .show()
    }

    private fun renderSavedBatches() {
        if (!::savedBatchesPanel.isInitialized) return
        savedBatchesPanel.removeAllViews()
        val batches = readLocalStore { batchStore.loadAll() }.getOrElse {
            savedBatchesPanel.addView(text(it.message.orEmpty(), 11f, R.color.nexora_muted))
            return
        }
        if (batches.isEmpty()) {
            savedBatchesPanel.addView(emptyState("No saved batches yet", "Generated batches are stored on this device only and will appear here."))
            UiFeedback.install(savedBatchesPanel)
            return
        }
        batches.forEach { batch ->
            val card = MaterialCardView(this).apply {
                radius = dp(16).toFloat(); cardElevation = 0f
                setCardBackgroundColor(color(R.color.nexora_raised)); strokeWidth = dp(1); strokeColor = color(R.color.nexora_line)
            }
            val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; setPadding(dp(14), dp(12), dp(14), dp(12)) }
            val details = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
            details.addView(text(batch.name, 13f, R.color.nexora_text, true))
            details.addView(text("${batch.records.size} records · ${batch.records.count { it.targetOs == "ANDROID" }} Android / ${batch.records.count { it.targetOs == "IOS" }} iOS · ${batch.databaseVersion}", 10f, R.color.nexora_muted).apply { setPadding(0, dp(3), 0, 0) })
            row.addView(details, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            val open = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = "Open"; isAllCaps = false; cornerRadius = dp(10); strokeColor = ColorStateList.valueOf(color(R.color.nexora_line)); setTextColor(color(R.color.nexora_text))
                setOnClickListener { lastBatch = batch; renderResults(batch.records, batch.name) }
            }
            row.addView(open, LinearLayout.LayoutParams(dp(76), dp(40)).apply { marginStart = dp(5) })
            val delete = MaterialButton(this, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
                text = "×"; isAllCaps = false; cornerRadius = dp(10); minWidth = dp(40); strokeColor = ColorStateList.valueOf(color(R.color.nexora_line)); setTextColor(color(R.color.nexora_text))
                setOnClickListener {
                    AlertDialog.Builder(this@UserAgentGeneratorActivity).setTitle("Delete saved batch?")
                        .setMessage("Delete ${batch.name} from this device?")
                        .setPositiveButton("Delete") { _, _ ->
                            if (batchStore.delete(batch.id)) {
                                if (lastBatch?.id == batch.id) lastBatch = null
                                renderSavedBatches()
                                toast("Saved batch deleted")
                            } else toast("Could not delete saved batch")
                        }.setNegativeButton("Cancel", null).show()
                }
            }
            row.addView(delete, LinearLayout.LayoutParams(dp(44), dp(40)).apply { marginStart = dp(4) })
            card.addView(row)
            savedBatchesPanel.addView(card, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(8) })
        }
        UiFeedback.install(savedBatchesPanel)
    }

    private fun currentPool(isIos: Boolean, mode: String): List<DevicePreset> {
        val selected = if (isIos) selectedIosIds else selectedAndroidIds
        val version = versionValue(if (isIos) iosVersionSpinner else androidVersionSpinner)
        return UserAgentGenerationEngine.eligiblePool(presets, isIos, mode, selected, version)
    }

    private fun chooseDevices(isIos: Boolean) {
        val pool = currentPool(isIos, "RANDOM")
        val selected = if (isIos) selectedIosIds else selectedAndroidIds
        if (pool.isEmpty()) { toast("No ${if (isIos) "iOS" else "Android"} devices are available in the current database"); return }
        val working = selected.intersect(pool.map { it.id }.toSet()).toMutableSet()
        val container = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(18), dp(8), dp(18), dp(8)) }
        val search = EditText(this).apply { hint = "Search brand or model"; textSize = 14f; setSingleLine(true) }
        container.addView(search, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(48)))
        val rows = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val scroll = ScrollView(this).apply { addView(rows); layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(320)) }
        container.addView(scroll)
        fun renderRows(query: String) {
            rows.removeAllViews()
            pool.filter { "${it.brand} ${it.model}".contains(query.trim(), ignoreCase = true) }.forEach { device ->
                val check = CheckBox(this).apply {
                    text = device.displayName; isChecked = device.id in working; setTextColor(color(R.color.nexora_text))
                    setOnCheckedChangeListener { _, checked -> if (checked) working.add(device.id) else working.remove(device.id) }
                }
                rows.addView(check)
            }
        }
        renderRows("")
        search.addTextChangedListener(watcher { renderRows(it) })
        AlertDialog.Builder(this)
            .setTitle("Select ${if (isIos) "iOS" else "Android"} devices")
            .setView(container)
            .setPositiveButton("Apply") { _, _ ->
                selected.clear(); selected.addAll(working)
                if (isIos) { iosDeviceModeSpinner.setSelection(1); iosDeviceButton.text = "Choose iOS devices (${selected.size} selected)" }
                else { androidDeviceModeSpinner.setSelection(1); androidDeviceButton.text = "Choose Android devices (${selected.size} selected)" }
                customDeviceCounts.keys.retainAll((selectedAndroidIds + selectedIosIds).toSet())
                updateCustomDistributionDefaults()
                toast("${selected.size} ${if (isIos) "iOS" else "Android"} devices selected")
            }
            .setNeutralButton("Select all") { _, _ ->
                selected.clear(); pool.forEach { selected.add(it.id) }
                if (isIos) { iosDeviceModeSpinner.setSelection(1); iosDeviceButton.text = "Choose iOS devices (${selected.size} selected)" }
                else { androidDeviceModeSpinner.setSelection(1); androidDeviceButton.text = "Choose Android devices (${selected.size} selected)" }
                updateCustomDistributionDefaults()
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun configureCustomDistribution() {
        val androidCount = androidCountField.text.toString().toIntOrNull() ?: 0
        val iosCount = iosCountField.text.toString().toIntOrNull() ?: 0
        val androidPool = currentPool(false, if (androidDeviceModeSpinner.selectedItemPosition == 1) "SELECTED" else "RANDOM")
        val iosPool = currentPool(true, if (iosDeviceModeSpinner.selectedItemPosition == 1) "SELECTED" else "RANDOM")
        val pools = androidPool + iosPool
        if (pools.isEmpty()) { toast("Choose a device pool first"); return }
        val container = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(20), dp(8), dp(20), dp(8)) }
        val fields = linkedMapOf<String, EditText>()
        pools.forEach { device ->
            val field = EditText(this).apply {
                inputType = InputType.TYPE_CLASS_NUMBER
                hint = "0"
                setText((customDeviceCounts[device.id] ?: 0).toString())
                textSize = 14f
            }
            val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
            row.addView(text(device.displayName, 12f, R.color.nexora_text), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            row.addView(field, LinearLayout.LayoutParams(dp(72), ViewGroup.LayoutParams.WRAP_CONTENT))
            container.addView(row)
            fields[device.id] = field
        }
        val scroll = ScrollView(this).apply { addView(container) }
        AlertDialog.Builder(this).setTitle("Custom device quantities")
            .setMessage("Android quantities must total $androidCount. iOS quantities must total $iosCount.")
            .setView(scroll)
            .setPositiveButton("Save") { _, _ ->
                val values = fields.mapValues { it.value.text.toString().toIntOrNull() ?: 0 }
                val a = values.filterKeys { id -> presets.any { it.id == id && !it.isIos } }.values.sum()
                val i = values.filterKeys { id -> presets.any { it.id == id && it.isIos } }.values.sum()
                if (a != androidCount || i != iosCount || values.values.any { it < 0 }) {
                    toast("Quantities must total $androidCount Android and $iosCount iOS. Nothing changed.")
                } else {
                    customDeviceCounts = values.toMutableMap()
                    toast("Custom distribution saved")
                }
            }.setNegativeButton("Cancel", null).show()
    }

    private fun updateCustomDistributionDefaults() {
        val aCount = androidCountField.text.toString().toIntOrNull() ?: 0
        val iCount = iosCountField.text.toString().toIntOrNull() ?: 0
        val aPool = currentPool(false, if (androidDeviceModeSpinner.selectedItemPosition == 1) "SELECTED" else "RANDOM")
        val iPool = currentPool(true, if (iosDeviceModeSpinner.selectedItemPosition == 1) "SELECTED" else "RANDOM")
        customDeviceCounts.clear()
        distributeDefaults(aPool, aCount)
        distributeDefaults(iPool, iCount)
    }

    private fun distributeDefaults(pool: List<DevicePreset>, count: Int) {
        if (pool.isEmpty() || count <= 0) return
        pool.forEachIndexed { index, device -> customDeviceCounts[device.id] = count / pool.size + if (index < count % pool.size) 1 else 0 }
    }

    private fun addVersionSpinner(parent: LinearLayout, title: String, isIos: Boolean): Spinner {
        val versions = listOf("Latest supported") + presets.filter { it.isIos == isIos }.flatMap { it.osVersions }.distinct().sortedBy { it.toIntOrNull() ?: 0 }
        return spinner(parent, title, versions)
    }

    private fun versionValue(spinner: Spinner): String = if (spinner.selectedItemPosition <= 0) "LATEST" else spinner.selectedItem.toString()

    /**
     * One designed step card: a number chip (when the title carries the
     * "NN  /  Name" prefix), the step title and subtitle, and a body the
     * caller fills. Card chrome is identical for every step — 16dp inner
     * padding, 16dp gaps, symmetrical 16dp page margins.
     */
    private fun section(title: String, description: String): LinearLayout {
        val card = MaterialCardView(this).apply {
            radius = dp(20).toFloat(); cardElevation = 0f
            setCardBackgroundColor(color(R.color.nexora_surface)); strokeWidth = dp(1); strokeColor = color(R.color.nexora_line)
        }
        val content = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(16), dp(16), dp(16), dp(16)) }
        val parts = title.split("  /  ", limit = 2)
        if (parts.size == 2) {
            val headerRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
            val chip = text(parts[0].trim(), 13f, R.color.nexora_accent, true).apply {
                gravity = Gravity.CENTER
                background = rounded(color(R.color.nexora_accent_soft), 0, 10)
                setPadding(dp(9), dp(5), dp(9), dp(5))
                minWidth = dp(36)
            }
            headerRow.addView(chip)
            headerRow.addView(text(parts[1].trim(), 15f, R.color.nexora_text, true).apply { setPadding(dp(10), 0, 0, 0) })
            content.addView(headerRow)
        } else {
            content.addView(text(title, 15f, R.color.nexora_text, true))
        }
        content.addView(text(description, 12f, R.color.nexora_muted).apply { setPadding(0, dp(6), 0, dp(12)) })
        val body = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        content.addView(body)
        card.addView(content)
        root.addView(card, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(16) })
        return body
    }

    /** Designed, typographic empty state (dashed outline, centred text). */
    private fun emptyState(title: String, body: String): LinearLayout {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(16), dp(18), dp(16), dp(18))
            background = android.graphics.drawable.GradientDrawable().apply {
                shape = android.graphics.drawable.GradientDrawable.RECTANGLE
                cornerRadius = dp(14).toFloat()
                setColor(android.graphics.Color.TRANSPARENT)
                setStroke(dp(1), color(R.color.nexora_line), dp(6).toFloat(), dp(4).toFloat())
            }
        }
        box.addView(text(title, 13f, R.color.nexora_text, true).apply { gravity = Gravity.CENTER })
        box.addView(text(body, 11f, R.color.nexora_muted).apply { gravity = Gravity.CENTER; setPadding(dp(8), dp(4), dp(8), 0) })
        return box
    }

    private fun field(parent: LinearLayout, title: String, hint: String, value: String, inputType: Int): EditText {
        parent.addView(text(title, 11f, R.color.nexora_muted, true).apply { letterSpacing = 0.05f; setPadding(0, dp(10), 0, dp(4)) })
        return EditText(this).apply {
            this.hint = hint; setText(value); this.inputType = inputType; textSize = 14f
            setTextColor(color(R.color.nexora_text)); setHintTextColor(color(R.color.nexora_muted))
            background = rounded(color(R.color.nexora_raised), color(R.color.nexora_line), 14)
            setPadding(dp(14), dp(10), dp(14), dp(10))
            parent.addView(this, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(50)).apply { bottomMargin = dp(8) })
        }
    }

    private fun spinner(parent: LinearLayout, title: String, values: List<String>): Spinner {
        parent.addView(text(title, 11f, R.color.nexora_muted, true).apply { letterSpacing = 0.05f; setPadding(0, dp(10), 0, dp(4)) })
        val spinner = Spinner(this)
        spinner.adapter = android.widget.ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, values)
        parent.addView(spinner, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(50)))
        return spinner
    }

    private fun addButton(parent: LinearLayout, label: String, primary: Boolean = false, heightDp: Int = 48, action: () -> Unit) {
        parent.addView(button(label, primary, action), LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(heightDp)).apply { topMargin = dp(8) })
    }

    private fun button(label: String, primary: Boolean = false, action: () -> Unit): MaterialButton = MaterialButton(
        this, null, if (primary) com.google.android.material.R.attr.materialButtonStyle else com.google.android.material.R.attr.materialButtonOutlinedStyle
    ).apply {
        text = label; isAllCaps = false; cornerRadius = dp(14); setOnClickListener { action() }
        if (primary) {
            // Explicit accent fill so the primary action reads as the app's
            // CTA in both day and night palettes, independent of theme tinting.
            backgroundTintList = ColorStateList.valueOf(color(R.color.nexora_cta))
            setTextColor(color(R.color.white))
            setTypeface(null, android.graphics.Typeface.BOLD)
        } else {
            strokeColor = ColorStateList.valueOf(color(R.color.nexora_line)); setTextColor(color(R.color.nexora_text))
            backgroundTintList = ColorStateList.valueOf(color(R.color.nexora_surface))
        }
    }

    private fun addNote(parent: LinearLayout, heading: String, body: String) {
        val block = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = rounded(color(R.color.nexora_accent_soft), 0, 12)
            setPadding(dp(12), dp(10), dp(12), dp(10))
        }
        block.addView(text(heading, 11f, R.color.nexora_text, true))
        block.addView(text(body, 11f, R.color.nexora_muted).apply { setPadding(0, dp(3), 0, 0) })
        parent.addView(block, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(10) })
    }

    private fun text(value: String, size: Float, colorId: Int, bold: Boolean = false) = TextView(this).apply {
        text = value; textSize = size; setTextColor(color(colorId)); if (bold) setTypeface(null, android.graphics.Typeface.BOLD)
    }

    private fun rounded(fill: Int, stroke: Int, radiusDp: Int = 12) = android.graphics.drawable.GradientDrawable().apply {
        shape = android.graphics.drawable.GradientDrawable.RECTANGLE; cornerRadius = dp(radiusDp).toFloat(); setColor(fill)
        if (stroke != 0) setStroke(dp(1), stroke)
    }

    private fun watcher(onChanged: (String) -> Unit): TextWatcher = object : TextWatcher {
        override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
        override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) { onChanged(s?.toString().orEmpty()) }
        override fun afterTextChanged(s: Editable?) {}
    }

    private fun selectionListener(onSelected: (Int) -> Unit): android.widget.AdapterView.OnItemSelectedListener = object : android.widget.AdapterView.OnItemSelectedListener {
        override fun onNothingSelected(parent: android.widget.AdapterView<*>?) {}
        override fun onItemSelected(parent: android.widget.AdapterView<*>?, view: View?, position: Int, id: Long) { onSelected(position) }
    }

    private fun copyToClipboard(label: String, value: String, message: String) {
        val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText(label, value))
        toast(message)
    }

    private fun shareText(title: String, text: String, mime: String) {
        startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).apply { type = mime; putExtra(Intent.EXTRA_SUBJECT, title); putExtra(Intent.EXTRA_TEXT, text) }, title))
    }

    private fun color(id: Int): Int = ContextCompat.getColor(this, id)
    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()
    private fun toast(value: String) = Toast.makeText(this, value, Toast.LENGTH_LONG).show()

    companion object { private const val STATE_BATCH_ID = "ua_last_batch_id" }
}
