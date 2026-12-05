package com.nexora.browser.ui

import android.content.res.ColorStateList
import android.view.Gravity
import android.view.ViewGroup
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.content.ContextCompat
import androidx.recyclerview.widget.RecyclerView
import com.google.android.material.button.MaterialButton
import com.nexora.browser.R
import com.nexora.browser.data.GeneratedUserAgent
import com.nexora.browser.util.GeneratedUaCopy

/**
 * One row per generated record in the "View all records" list (B07).
 * Every record — including those past the 12-record preview — gets its
 * own explicit Copy button; the text it copies comes from
 * [GeneratedUaCopy.recordText] for that record's index.
 */
class GeneratedUaRecordAdapter(
    private val records: List<GeneratedUserAgent>,
    private val onCopy: (String) -> Unit
) : RecyclerView.Adapter<GeneratedUaRecordAdapter.ViewHolder>() {

    class ViewHolder(val row: LinearLayout, val summary: TextView, val ua: TextView, val copy: MaterialButton) :
        RecyclerView.ViewHolder(row)

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): ViewHolder {
        val context = parent.context
        fun color(id: Int): Int = ContextCompat.getColor(context, id)
        fun dp(value: Int): Int = (value * context.resources.displayMetrics.density).toInt()
        val row = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(12), dp(10), dp(12), dp(10))
            background = android.graphics.drawable.GradientDrawable().apply {
                shape = android.graphics.drawable.GradientDrawable.RECTANGLE
                cornerRadius = dp(12).toFloat()
                setColor(color(R.color.nexora_raised))
                setStroke(dp(1), color(R.color.nexora_line))
            }
            layoutParams = RecyclerView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(8) }
        }
        val summary = TextView(context).apply { textSize = 11f; setTextColor(color(R.color.nexora_text)) }
        val ua = TextView(context).apply {
            textSize = 10f; setTextColor(color(R.color.nexora_text)); setTextIsSelectable(true)
            setPadding(0, dp(4), 0, dp(6))
        }
        val copy = MaterialButton(context, null, com.google.android.material.R.attr.materialButtonOutlinedStyle).apply {
            text = "Copy this UA"; isAllCaps = false; cornerRadius = dp(10)
            strokeColor = ColorStateList.valueOf(color(R.color.nexora_line))
            setTextColor(color(R.color.nexora_text))
            gravity = Gravity.CENTER
        }
        row.addView(summary)
        row.addView(ua)
        row.addView(copy, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(40)))
        return ViewHolder(row, summary, ua, copy)
    }

    override fun onBindViewHolder(holder: ViewHolder, position: Int) {
        val record = records[position]
        val manual = record.manualSafariVersion.takeIf { it.isNotEmpty() }?.let { " · Safari $it (manual)" }.orEmpty()
        holder.summary.text = "${position + 1}. ${record.targetOs} · ${record.deviceName} · ${record.osVersion} · ${record.browserFamily}$manual"
        holder.ua.text = record.userAgent
        holder.copy.setOnClickListener {
            val index = holder.bindingAdapterPosition
            if (index != RecyclerView.NO_POSITION) onCopy(GeneratedUaCopy.recordText(records, index))
        }
    }

    override fun getItemCount(): Int = records.size
}
