package com.nexora.browser.data

import com.nexora.browser.util.ParsedProxy
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ProxyImportMergeTest {
    private fun row(
        host: String,
        port: Int = 8080,
        username: String = "",
        password: String = ""
    ) = ParsedProxy(
        lineNumber = 1, type = "HTTP", host = host, port = port,
        username = username, password = password, valid = true
    )

    private fun entry(host: String, port: Int = 8080) = ProxyEntry(
        id = "existing-$host-$port", name = "HTTP $host:$port", type = "HTTP",
        host = host, port = port, hasCredentials = false,
        encryptedCredentials = "", createdAt = 1L
    )

    private val noSavedCredentials: (ProxyEntry) -> Pair<String, String> = { "" to "" }
    private val encryptOk: (String, String) -> String = { u, p -> "enc:$u:$p" }

    // A39: rows skipped for capacity or encryption errors vanished from
    // the import result, so the summary could not account for all
    // submitted valid rows.
    @Test fun rowsThatFailEncryptionAreReportedWithEndpointAndReason() {
        val merge = mergeImportedProxies(
            existing = emptyList(),
            rows = listOf(
                row("10.0.0.1", username = "user", password = "bad"),
                row("10.0.0.2", username = "user", password = "good")
            ),
            maxEntries = 500,
            savedCredentials = noSavedCredentials,
            encryptCredentials = { _, password ->
                if (password == "bad") throw IllegalStateException("key unavailable")
                "enc"
            }
        )
        assertEquals(1, merge.added)
        assertEquals(1, merge.failures.size)
        assertEquals("HTTP 10.0.0.1:8080", merge.failures[0].endpoint)
        assertTrue(merge.failures[0].reason.contains("encryption", ignoreCase = true))
        assertTrue(merge.failures[0].reason.contains("key unavailable"))
    }

    @Test fun rowsBeyondCapacityAreReportedInsteadOfVanishing() {
        val merge = mergeImportedProxies(
            existing = emptyList(),
            rows = listOf(row("10.0.0.1"), row("10.0.0.2")),
            maxEntries = 1,
            savedCredentials = noSavedCredentials,
            encryptCredentials = encryptOk
        )
        assertEquals(1, merge.added)
        assertEquals(1, merge.failures.size)
        assertEquals("HTTP 10.0.0.2:8080", merge.failures[0].endpoint)
        assertTrue(merge.failures[0].reason.contains("full", ignoreCase = true))
    }

    @Test fun addedDuplicatesAndFailuresAccountForEveryValidRow() {
        val rows = listOf(
            row("10.0.0.9"),                                    // duplicate of existing
            row("10.0.0.1"),                                    // added
            row("10.0.0.2", username = "u", password = "bad"),  // encryption failure
            row("10.0.0.3")                                     // capacity failure (max 2)
        )
        val merge = mergeImportedProxies(
            existing = listOf(entry("10.0.0.9")),
            rows = rows,
            maxEntries = 2,
            savedCredentials = noSavedCredentials,
            encryptCredentials = { _, password ->
                if (password == "bad") throw IllegalStateException("boom")
                "enc"
            }
        )
        assertEquals(1, merge.added)
        assertEquals(1, merge.duplicates)
        assertEquals(2, merge.failures.size)
        assertEquals(rows.size, merge.added + merge.duplicates + merge.failures.size)
    }

    // A39 correction (ChatGPT Wave 4 review): when saving the merged
    // library fails, the would-be-added rows used to vanish from the
    // result. Each one must be reported as a persistence failure with
    // its endpoint and an actionable reason.
    @Test fun aFailedSaveReportsEveryAddedRowAsAPersistenceFailure() {
        val rows = listOf(
            row("10.0.0.9"),                                    // duplicate of existing
            row("10.0.0.1"),                                    // would be added
            row("10.0.0.2", username = "u", password = "bad"),  // encryption failure
            row("10.0.0.3")                                     // would be added
        )
        val existing = listOf(entry("10.0.0.9"))
        val merge = mergeImportedProxies(
            existing = existing,
            rows = rows,
            maxEntries = 500,
            savedCredentials = noSavedCredentials,
            encryptCredentials = { _, password ->
                if (password == "bad") throw IllegalStateException("boom")
                "enc"
            }
        )
        val result = proxyImportResult(merge, existing.size, saved = false)
        assertEquals(0, result.added)
        assertEquals(1, result.duplicates)
        assertEquals(rows.size, result.added + result.duplicates + result.failures.size)
        val failedEndpoints = result.failures.map { it.endpoint }
        assertTrue(failedEndpoints.contains("HTTP 10.0.0.1:8080"))
        assertTrue(failedEndpoints.contains("HTTP 10.0.0.3:8080"))
        assertTrue(failedEndpoints.contains("HTTP 10.0.0.2:8080"))
        result.failures.forEach { assertTrue(it.reason.isNotBlank()) }
        result.failures
            .filter { it.endpoint == "HTTP 10.0.0.1:8080" || it.endpoint == "HTTP 10.0.0.3:8080" }
            .forEach { assertTrue(it.reason.contains("storage", ignoreCase = true)) }
    }

    @Test fun aSuccessfulSaveKeepsTheMergeAccounting() {
        val merge = mergeImportedProxies(
            existing = emptyList(),
            rows = listOf(row("10.0.0.1"), row("10.0.0.2")),
            maxEntries = 500,
            savedCredentials = noSavedCredentials,
            encryptCredentials = encryptOk
        )
        val result = proxyImportResult(merge, existingCount = 0, saved = true)
        assertEquals(2, result.added)
        assertEquals(0, result.duplicates)
        assertTrue(result.failures.isEmpty())
    }

    @Test fun aCleanImportHasNoFailures() {
        val merge = mergeImportedProxies(
            existing = emptyList(),
            rows = listOf(row("10.0.0.1"), row("10.0.0.2")),
            maxEntries = 500,
            savedCredentials = noSavedCredentials,
            encryptCredentials = encryptOk
        )
        assertEquals(2, merge.added)
        assertEquals(0, merge.duplicates)
        assertTrue(merge.failures.isEmpty())
    }
}
