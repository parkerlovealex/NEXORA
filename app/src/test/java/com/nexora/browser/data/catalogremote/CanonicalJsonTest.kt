package com.nexora.browser.data.catalogremote

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class CanonicalJsonTest {

    private fun parse(text: String): JsonValue = JsonParser.parseStrict(text)

    @Test
    fun ecmaNumberFormattingMatchesRfc8785Examples() {
        // The worked number examples of RFC 8785 §3.2.2.3 / appendix B.
        val input = parse("""{"numbers":[333333333.33333329,1E30,4.50,2e-3,0.000000000000000000000000001]}""")
        assertEquals(
            """{"numbers":[333333333.3333333,1e+30,4.5,0.002,1e-27]}""",
            CanonicalJson.canonicalize(input),
        )
    }

    @Test
    fun integerAndSimpleNumbers() {
        assertEquals("0", CanonicalJson.formatEcmaNumber(0.0))
        assertEquals("0", CanonicalJson.formatEcmaNumber(-0.0))
        assertEquals("56", CanonicalJson.formatEcmaNumber(56.0))
        assertEquals("140758", CanonicalJson.formatEcmaNumber(140758.0))
        assertEquals("0.5", CanonicalJson.formatEcmaNumber(0.5))
        assertEquals("0.2325", CanonicalJson.formatEcmaNumber(0.2325))
        assertEquals("-1.5e-7", CanonicalJson.formatEcmaNumber(-1.5e-7))
        assertEquals("1e+21", CanonicalJson.formatEcmaNumber(1e21))
        assertEquals("0.000001", CanonicalJson.formatEcmaNumber(0.000001))
        assertEquals("123456789012345680000", CanonicalJson.formatEcmaNumber(1.2345678901234568e20))
    }

    @Test
    fun objectKeysSortByUtf16CodeUnit() {
        val input = parse("""{"b":1,"a":2,"€":3,"😀":4}""")
        // U+20AC (8364) sorts before the emoji's first surrogate (0xD83D).
        assertEquals("""{"a":2,"b":1,"€":3,"😀":4}""", CanonicalJson.canonicalize(input))
    }

    @Test
    fun stringEscapingFollowsJsonStringify() {
        val value = JsonObject(
            linkedMapOf(
                "s" to JsonString("q\"bs\\ \b\u000C\n\r\t \u0000\u001F €")
            )
        )
        assertEquals(
            "{\"s\":\"q\\\"bs\\\\ \\b\\f\\n\\r\\t \\u0000\\u001f €\"}",
            CanonicalJson.canonicalize(value),
        )
    }

    @Test
    fun strictParserRejectsDuplicateKeys() {
        assertThrows(JsonParseException::class.java) { parse("""{"a":1,"a":2}""") }
    }

    @Test
    fun strictParserRejectsMalformedInput() {
        for (bad in listOf(
            """{"a":1} garbage""",
            """{"a":01}""",
            """{"a":+1}""",
            """{"a":.5}""",
            """{"a":1e999}""",
            """{"a":"\ud800"}""",
            """{"a":"\ud800\u0041"}""",
            "{\"a\":\"x\u0001y\"}",
            """{"a": tru}""",
            """[1,2""",
        )) {
            assertThrows("should reject: $bad", JsonParseException::class.java) { parse(bad) }
        }
    }

    @Test
    fun strictParserAcceptsSurrogatePairsAndEscapes() {
        val value = parse("""{"a":"😀 é \u00e9"}""")
        val s = (value as JsonObject)["a"].asStringOrNull()
        assertEquals("😀 é é", s)
        assertEquals("""{"a":"😀 é é"}""", CanonicalJson.canonicalize(value))
    }

    @Test
    fun lenientParserKeepsLastDuplicateLikeJsonParse() {
        val value = JsonParser.parseLenient("""{"a":1,"a":2}""")
        assertEquals(2.0, (value as JsonObject)["a"].asNumberOrNull()!!.value, 0.0)
    }

    @Test
    fun canonicalizeRejectsNonFiniteNumbers() {
        assertThrows(IllegalArgumentException::class.java) {
            CanonicalJson.canonicalize(JsonNumber(Double.POSITIVE_INFINITY))
        }
    }

    @Test
    fun canonicalFormOfNestedDocument() {
        val input = parse("""{"z":[3,{"b":null,"a":true}],"a":{"n":2.5}}""")
        assertEquals("""{"a":{"n":2.5},"z":[3,{"a":true,"b":null}]}""", CanonicalJson.canonicalize(input))
        assertTrue(CanonicalJson.canonicalizeToUtf8(input).isNotEmpty())
    }
}
