package com.nexora.browser.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class BatchProfileCreationTest {
    private val keys = listOf("nx_1", "nx_2", "nx_3", "nx_4")

    // A13: batch creation provisioned every WebView store before
    // persisting the profile records. A failure midway — or a failed
    // save afterwards — left the already-created stores orphaned.
    @Test fun provisioningFailureMidwayRollsBackTheStoresCreatedSoFar() {
        val provisioned = mutableListOf<String>()
        val removed = mutableListOf<String>()
        var persistCalls = 0
        val result = BatchProfileCreation.create(
            webViewProfileKeys = keys,
            provision = { key ->
                if (key == "nx_3") throw IllegalStateException("provider unavailable")
                provisioned += key
            },
            remove = { key -> removed += key },
            persist = { persistCalls++; true }
        )
        assertEquals(BatchProfileCreation.Outcome.PROVISION_FAILED, result.outcome)
        assertEquals(listOf("nx_1", "nx_2"), provisioned)
        assertEquals(setOf("nx_1", "nx_2"), removed.toSet())
        assertEquals(0, persistCalls)
    }

    @Test fun persistFailureRemovesEveryProvisionedStore() {
        val removed = mutableListOf<String>()
        val result = BatchProfileCreation.create(
            webViewProfileKeys = keys,
            provision = { },
            remove = { key -> removed += key },
            persist = { false }
        )
        assertEquals(BatchProfileCreation.Outcome.PERSIST_FAILED, result.outcome)
        assertEquals(keys.toSet(), removed.toSet())
    }

    @Test fun aSuccessfulBatchKeepsItsStoresAndPersistsOnce() {
        val removed = mutableListOf<String>()
        var persistCalls = 0
        val result = BatchProfileCreation.create(
            webViewProfileKeys = keys,
            provision = { },
            remove = { key -> removed += key },
            persist = { persistCalls++; true }
        )
        assertEquals(BatchProfileCreation.Outcome.SAVED, result.outcome)
        assertEquals(1, persistCalls)
        assertTrue(removed.isEmpty())
    }

    @Test fun aRemovalFailureDoesNotMaskTheProvisioningOutcome() {
        val result = BatchProfileCreation.create(
            webViewProfileKeys = keys,
            provision = { key -> if (key == "nx_2") throw IllegalStateException("boom") },
            remove = { throw IllegalStateException("cannot delete") },
            persist = { true }
        )
        assertEquals(BatchProfileCreation.Outcome.PROVISION_FAILED, result.outcome)
        assertEquals("boom", result.failureMessage)
    }
}
