package com.nexora.browser.data.catalogremote

/**
 * RFC 8785 (JCS) canonical JSON, a port of canonicalizeJson from the
 * reference consumer: object keys sorted by UTF-16 code unit, no
 * whitespace, strings escaped exactly as JSON.stringify escapes them,
 * numbers serialized by the ECMAScript Number algorithm — which is
 * what the RFC normatively references.
 */
object CanonicalJson {

    fun canonicalize(value: JsonValue): String = when (value) {
        JsonNull -> "null"
        is JsonBool -> if (value.value) "true" else "false"
        is JsonNumber -> formatEcmaNumber(value.value)
        is JsonString -> {
            checkPairedSurrogates(value.value)
            escapeJsonString(value.value)
        }
        is JsonArray -> value.items.joinToString(separator = ",", prefix = "[", postfix = "]") { canonicalize(it) }
        is JsonObject -> {
            val keys = value.entries.keys.sorted()
            keys.joinToString(separator = ",", prefix = "{", postfix = "}") { key ->
                escapeJsonString(key) + ":" + canonicalize(value.entries.getValue(key))
            }
        }
    }

    fun canonicalizeToUtf8(value: JsonValue): ByteArray =
        canonicalize(value).toByteArray(Charsets.UTF_8)

    private fun checkPairedSurrogates(s: String) {
        var i = 0
        while (i < s.length) {
            val c = s[i]
            when {
                c in '\uD800'..'\uDBFF' -> {
                    if (i + 1 >= s.length || s[i + 1] !in '\uDC00'..'\uDFFF') {
                        throw IllegalArgumentException("canonical JSON: unpaired surrogate in string")
                    }
                    i++
                }
                c in '\uDC00'..'\uDFFF' ->
                    throw IllegalArgumentException("canonical JSON: unpaired surrogate in string")
            }
            i++
        }
    }

    private val HEX = "0123456789abcdef"

    /**
     * JSON.stringify string escaping: quotes, backslash and the named
     * control escapes; other control characters below 0x20 become
     * \u00xx. An unpaired surrogate (reachable only through an object
     * key, which the reference passes straight to JSON.stringify) is
     * emitted as a \udxxx escape, exactly as JSON.stringify does.
     */
    fun escapeJsonString(s: String): String {
        val out = StringBuilder(s.length + 2)
        out.append('"')
        var i = 0
        while (i < s.length) {
            val c = s[i]
            when {
                c == '"' -> out.append("\\\"")
                c == '\\' -> out.append("\\\\")
                c == '\b' -> out.append("\\b")
                c == '\u000C' -> out.append("\\f")
                c == '\n' -> out.append("\\n")
                c == '\r' -> out.append("\\r")
                c == '\t' -> out.append("\\t")
                c < ' ' -> {
                    out.append("\\u00")
                    out.append(HEX[(c.code shr 4) and 0xF])
                    out.append(HEX[c.code and 0xF])
                }
                c in '\uD800'..'\uDBFF' && (i + 1 >= s.length || s[i + 1] !in '\uDC00'..'\uDFFF') ->
                    appendUnicodeEscape(out, c)
                c in '\uDC00'..'\uDFFF' && (i == 0 || s[i - 1] !in '\uD800'..'\uDBFF') ->
                    appendUnicodeEscape(out, c)
                else -> out.append(c)
            }
            i++
        }
        out.append('"')
        return out.toString()
    }

    private fun appendUnicodeEscape(out: StringBuilder, c: Char) {
        out.append("\\u")
        out.append(HEX[(c.code shr 12) and 0xF])
        out.append(HEX[(c.code shr 8) and 0xF])
        out.append(HEX[(c.code shr 4) and 0xF])
        out.append(HEX[c.code and 0xF])
    }

    /**
     * ECMAScript Number::toString (radix 10), as referenced by
     * RFC 8785 §3.2.2.3. The shortest round-trip digit sequence is
     * taken from the JVM's Double.toString (which produces the same
     * minimal digits for the values this consumer handles — the signed
     * payloads carry integers) and re-emitted under the ECMAScript
     * layout rules: plain decimal for 1e-6 <= |v| < 1e21, exponential
     * outside that range, no trailing ".0" for integers.
     */
    fun formatEcmaNumber(v: Double): String {
        if (v.isNaN() || v.isInfinite()) {
            throw IllegalArgumentException("canonical JSON: non-finite number")
        }
        if (v == 0.0) return "0"
        val sign = if (v < 0) "-" else ""
        val a = Math.abs(v)

        // Decompose Double.toString(a) into a digit string D and an
        // exponent t with a = D * 10^t, D free of leading zeros.
        val raw = a.toString()
        var digits: String
        var t: Int
        val eIndex = raw.indexOf('E')
        if (eIndex >= 0) {
            val mantissa = raw.substring(0, eIndex)
            val exp = raw.substring(eIndex + 1).toInt()
            val dot = mantissa.indexOf('.')
            val fracDigits = if (dot >= 0) mantissa.length - dot - 1 else 0
            digits = mantissa.replace(".", "")
            t = exp - fracDigits
        } else {
            val dot = raw.indexOf('.')
            val intPart = if (dot >= 0) raw.substring(0, dot) else raw
            val fracPart = if (dot >= 0) raw.substring(dot + 1) else ""
            digits = intPart + fracPart
            t = -fracPart.length
        }
        digits = digits.trimStart('0')
        // Strip trailing zeros; each one removed raises t by one.
        var end = digits.length
        while (end > 1 && digits[end - 1] == '0') {
            end--
            t++
        }
        digits = digits.substring(0, end)
        val k = digits.length
        // a = digits * 10^(n-k) where n is the decimal point position.
        val n = t + k

        val body = when {
            k <= n && n <= 21 -> digits + "0".repeat(n - k)
            n in 1..21 -> digits.substring(0, n) + "." + digits.substring(n)
            n in -5..0 -> "0." + "0".repeat(-n) + digits
            else -> {
                val exp = n - 1
                val mantissa = if (k == 1) digits else digits[0] + "." + digits.substring(1)
                mantissa + "e" + (if (exp >= 0) "+$exp" else exp.toString())
            }
        }
        return sign + body
    }
}
