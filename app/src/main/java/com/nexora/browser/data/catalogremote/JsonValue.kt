package com.nexora.browser.data.catalogremote

/**
 * Minimal JSON value model for the catalog consumer, mirroring the value
 * semantics of the reference implementation (catalog-remote.js /
 * catalogVerify.ts): numbers are IEEE-754 doubles, object keys are
 * strings, and a parsed object preserves insertion order (canonicalization
 * re-sorts keys, so order never leaks into signed content).
 */
sealed interface JsonValue

object JsonNull : JsonValue

data class JsonBool(val value: Boolean) : JsonValue

data class JsonNumber(val value: Double) : JsonValue {
    /** ECMAScript Number.isInteger: finite with no fractional part. */
    fun isInteger(): Boolean = value.isFinite() && value == Math.floor(value)

    /** ECMAScript Number.isSafeInteger: integral and |v| <= 2^53 - 1. */
    fun isSafeInteger(): Boolean =
        isInteger() && Math.abs(value) <= 9007199254740991.0

    /** Value as a Long; only meaningful when [isInteger] holds. */
    fun longValue(): Long = value.toLong()
}

data class JsonString(val value: String) : JsonValue

data class JsonArray(val items: List<JsonValue>) : JsonValue

data class JsonObject(val entries: LinkedHashMap<String, JsonValue>) : JsonValue {
    operator fun get(key: String): JsonValue? = entries[key]
    fun has(key: String): Boolean = entries.containsKey(key)
}

fun JsonValue?.asObjectOrNull(): JsonObject? = this as? JsonObject
fun JsonValue?.asArrayOrNull(): JsonArray? = this as? JsonArray
fun JsonValue?.asStringOrNull(): String? = (this as? JsonString)?.value
fun JsonValue?.asNumberOrNull(): JsonNumber? = this as? JsonNumber

/** Thrown by [JsonParser] for any input outside the accepted grammar. */
class JsonParseException(message: String) : Exception(message)

/**
 * JSON parser with two modes mirroring the reference:
 *
 *  - strict mode is a port of parseStrictJson (catalogVerify.ts): it
 *    accepts exactly the JSON grammar and rejects duplicate object keys,
 *    trailing input, non-finite numbers, unescaped control characters
 *    and unpaired surrogates. Anything a signature covers is parsed
 *    this way, so two readers can never disagree about what was signed.
 *  - lenient mode mirrors JSON.parse as used by the snapshot loader
 *    for the legacy artifacts: duplicate keys resolve last-wins,
 *    unpaired surrogates are kept, and out-of-range numbers become
 *    infinities. Grammar errors are still rejected.
 *
 * Both modes cap nesting at [MAX_DEPTH], like the reference.
 */
class JsonParser private constructor(
    private val text: String,
    private val strict: Boolean,
) {
    private var pos = 0
    private val len = text.length

    companion object {
        const val MAX_DEPTH = 64

        fun parseStrict(text: String): JsonValue = JsonParser(text, strict = true).parseTop()

        fun parseLenient(text: String): JsonValue = JsonParser(text, strict = false).parseTop()

        /** Fatal UTF-8 decode (mirrors TextDecoder with fatal=true). */
        fun decodeUtf8Fatal(bytes: ByteArray): String {
            val decoder = Charsets.UTF_8.newDecoder()
                .onMalformedInput(java.nio.charset.CodingErrorAction.REPORT)
                .onUnmappableCharacter(java.nio.charset.CodingErrorAction.REPORT)
            return decoder.decode(java.nio.ByteBuffer.wrap(bytes)).toString()
        }
    }

    private fun err(msg: String): JsonParseException = JsonParseException("strict JSON: $msg at offset $pos")

    private fun parseTop(): JsonValue {
        val value = parseValue(0)
        skipWs()
        if (pos != len) throw err("trailing characters after the JSON value")
        return value
    }

    private fun skipWs() {
        while (pos < len) {
            val c = text[pos]
            if (c == ' ' || c == '\t' || c == '\n' || c == '\r') pos++ else break
        }
    }

    private fun parseValue(depth: Int): JsonValue {
        if (depth > MAX_DEPTH) throw err("nesting too deep")
        skipWs()
        if (pos >= len) throw err("unexpected end of input")
        return when (val c = text[pos]) {
            '{' -> parseObject(depth)
            '[' -> parseArray(depth)
            '"' -> JsonString(parseString())
            't' -> literal("true", JsonBool(true))
            'f' -> literal("false", JsonBool(false))
            'n' -> literal("null", JsonNull)
            '-', in '0'..'9' -> parseNumber()
            else -> throw err("unexpected character $c")
        }
    }

    private fun literal(word: String, value: JsonValue): JsonValue {
        if (text.startsWith(word, pos)) {
            pos += word.length
            return value
        }
        throw err("invalid literal")
    }

    private fun parseObject(depth: Int): JsonObject {
        pos++ // {
        val entries = LinkedHashMap<String, JsonValue>()
        skipWs()
        if (pos < len && text[pos] == '}') {
            pos++
            return JsonObject(entries)
        }
        while (true) {
            skipWs()
            if (pos >= len || text[pos] != '"') throw err("object key must be a string")
            val key = parseString()
            if (strict && entries.containsKey(key)) throw err("duplicate key \"$key\"")
            skipWs()
            if (pos >= len || text[pos] != ':') throw err("expected ':' after object key")
            pos++
            entries[key] = parseValue(depth + 1)
            skipWs()
            if (pos < len && text[pos] == ',') {
                pos++
                continue
            }
            if (pos < len && text[pos] == '}') {
                pos++
                return JsonObject(entries)
            }
            throw err("expected ',' or '}' in object")
        }
    }

    private fun parseArray(depth: Int): JsonArray {
        pos++ // [
        val items = ArrayList<JsonValue>()
        skipWs()
        if (pos < len && text[pos] == ']') {
            pos++
            return JsonArray(items)
        }
        while (true) {
            items.add(parseValue(depth + 1))
            skipWs()
            if (pos < len && text[pos] == ',') {
                pos++
                continue
            }
            if (pos < len && text[pos] == ']') {
                pos++
                return JsonArray(items)
            }
            throw err("expected ',' or ']' in array")
        }
    }

    private fun parseString(): String {
        pos++ // opening quote
        val out = StringBuilder()
        while (true) {
            if (pos >= len) throw err("unterminated string")
            val code = text[pos]
            when {
                code == '"' -> {
                    pos++
                    return out.toString()
                }
                code == '\\' -> {
                    pos++
                    if (pos >= len) throw err("unterminated escape")
                    when (val e = text[pos]) {
                        '"', '\\', '/' -> out.append(e)
                        'b' -> out.append('\b')
                        'f' -> out.append('\u000C')
                        'n' -> out.append('\n')
                        'r' -> out.append('\r')
                        't' -> out.append('\t')
                        'u' -> {
                            val hex = text.substring(pos + 1, minOf(pos + 5, len))
                            if (hex.length < 4 || !hex.all { it in '0'..'9' || it in 'a'..'f' || it in 'A'..'F' }) {
                                throw err("invalid \\u escape")
                            }
                            val unit = hex.toInt(16)
                            pos += 4
                            when {
                                unit in 0xD800..0xDBFF -> {
                                    // High surrogate: a low-surrogate escape must follow.
                                    if (pos + 2 < len && text[pos + 1] == '\\' && text[pos + 2] == 'u') {
                                        val hex2 = text.substring(pos + 3, minOf(pos + 7, len))
                                        if (hex2.length == 4 && hex2.all { it in '0'..'9' || it in 'a'..'f' || it in 'A'..'F' }) {
                                            val low = hex2.toInt(16)
                                            if (low in 0xDC00..0xDFFF) {
                                                out.append(unit.toChar())
                                                out.append(low.toChar())
                                                pos += 6
                                            } else if (strict) {
                                                throw err("unpaired high surrogate in string")
                                            } else {
                                                out.append(unit.toChar())
                                            }
                                        } else if (strict) {
                                            throw err("invalid \\u escape")
                                        } else {
                                            out.append(unit.toChar())
                                        }
                                    } else if (strict) {
                                        throw err("unpaired high surrogate in string")
                                    } else {
                                        out.append(unit.toChar())
                                    }
                                }
                                unit in 0xDC00..0xDFFF -> {
                                    if (strict) throw err("unpaired low surrogate in string")
                                    out.append(unit.toChar())
                                }
                                else -> out.append(unit.toChar())
                            }
                        }
                        else -> throw err("invalid escape '\\$e'")
                    }
                    pos++
                }
                code < ' ' -> throw err("unescaped control character in string")
                else -> {
                    out.append(code)
                    pos++
                }
            }
        }
    }

    private fun parseNumber(): JsonNumber {
        val start = pos
        if (text[pos] == '-') pos++
        if (pos < len && text[pos] == '0') {
            pos++
        } else if (pos < len && text[pos] in '1'..'9') {
            while (pos < len && text[pos] in '0'..'9') pos++
        } else {
            throw err("invalid number")
        }
        if (pos < len && text[pos] == '.') {
            pos++
            if (pos >= len || text[pos] !in '0'..'9') throw err("invalid fraction")
            while (pos < len && text[pos] in '0'..'9') pos++
        }
        if (pos < len && (text[pos] == 'e' || text[pos] == 'E')) {
            pos++
            if (pos < len && (text[pos] == '+' || text[pos] == '-')) pos++
            if (pos >= len || text[pos] !in '0'..'9') throw err("invalid exponent")
            while (pos < len && text[pos] in '0'..'9') pos++
        }
        val value = text.substring(start, pos).toDouble()
        if (strict && !value.isFinite()) throw err("number out of range")
        return JsonNumber(value)
    }
}
