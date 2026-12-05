package com.nexora.browser.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ProfileMetadataDeletionTest {
    private val stored = mutableMapOf<String, MutableMap<String, Any?>>()

    private fun seed(profileId: String) {
        for (name in ProfileMetadataDeletion.namespaceNames(profileId)) {
            stored[name] = mutableMapOf("history" to "seed")
        }
    }

    private fun storedNamespacesOf(profileId: String) =
        stored.filterKeys { it in ProfileMetadataDeletion.namespaceNames(profileId) }

    // A11: deleting a profile removed only its WebView cookies/storage;
    // the browsing-metadata and diagnostics preference namespaces
    // survived, keeping the deleted profile's records on the device.
    @Test fun deletingAProfileRemovesItsNamespacesAndLeavesOtherProfilesUntouched() {
        seed("profile-a")
        seed("profile-b")
        val otherBefore = storedNamespacesOf("profile-b").mapValues { it.value.toMap() }
        assertTrue(ProfileMetadataDeletion.delete("profile-a") { name -> stored.remove(name) != null })
        assertTrue(storedNamespacesOf("profile-a").isEmpty())
        assertEquals(otherBefore, storedNamespacesOf("profile-b"))
    }

    @Test fun deletionReportsFailureWhenANamespaceCannotBeRemoved() {
        seed("profile-a")
        val failing = ProfileMetadataDeletion.namespaceNames("profile-a").last()
        val removed = ProfileMetadataDeletion.delete("profile-a") { name ->
            if (name == failing) false else stored.remove(name) != null
        }
        assertFalse(removed)
        // The remaining namespaces were still removed.
        assertEquals(setOf(failing), storedNamespacesOf("profile-a").keys)
    }

    @Test fun namespaceNamesCoverEveryPerProfileStore() {
        val names = ProfileMetadataDeletion.namespaceNames("profile-a")
        assertEquals(4, names.size)
        assertTrue(names.contains(BrowserDataStore.profilePrefsName("profile-a")))
        assertTrue(names.any { it.startsWith("nexora_browser_v3_") })
        assertTrue(names.any { it.startsWith("nexora_content_diagnostics_") })
    }
}
