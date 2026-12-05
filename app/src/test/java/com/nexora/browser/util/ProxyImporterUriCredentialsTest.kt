package com.nexora.browser.util

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ProxyImporterUriCredentialsTest {
    private fun parseOne(line: String): ParsedProxy {
        val rows = ProxyImporter.parse(line, "HTTP")
        assertEquals(1, rows.size)
        assertTrue("row should be valid: ${rows[0].error}", rows[0].valid)
        return rows[0]
    }

    // A41: URI user information was passed through the form URL
    // decoder, which turns a literal '+' into a space and silently
    // changes the credentials.
    @Test fun aLiteralPlusInCredentialsStaysAPlus() {
        val row = parseOne("http://user+name:pass+word@proxy.example:8080")
        assertEquals("user+name", row.username)
        assertEquals("pass+word", row.password)
    }

    @Test fun percentEncodedPlusDecodesToAPlus() {
        val row = parseOne("http://user%2Bname:secret@proxy.example:8080")
        assertEquals("user+name", row.username)
        assertEquals("secret", row.password)
    }

    @Test fun percentEncodedReservedCharactersDecode() {
        val row = parseOne("http://user%40corp:p%40ss%3Aw%25rd@proxy.example:8080")
        assertEquals("user@corp", row.username)
        assertEquals("p@ss:w%rd", row.password)
    }

    @Test fun percentEncodedSpaceAndUtf8Decode() {
        val row = parseOne("http://user:p%20ss%C3%A9@proxy.example:8080")
        assertEquals("user", row.username)
        assertEquals("p ssé", row.password)
    }

    @Test fun plainCredentialsAreUnchanged() {
        val row = parseOne("http://alice:s3cret@proxy.example:8080")
        assertEquals("alice", row.username)
        assertEquals("s3cret", row.password)
        assertEquals("proxy.example", row.host)
        assertEquals(8080, row.port)
    }
}
