package com.nexora.browser.data

import android.content.Context
import com.nexora.browser.content.ContentBlockerDiagnosticsStore

/**
 * Removes the on-device metadata namespaces that belong to a profile —
 * its browsing metadata (current, quarantined and legacy namespaces) and
 * its content-blocker diagnostics. Deleting a profile record used to
 * leave all of these behind (A11).
 */
object ProfileMetadataDeletion {

    fun namespaceNames(profileId: String): List<String> =
        BrowserDataStore.profilePrefsNames(profileId) +
            ContentBlockerDiagnosticsStore.profilePrefsName(profileId)

    /** Deletes every namespace; returns false when any removal failed. */
    internal fun delete(profileId: String, deletePreferences: (String) -> Boolean): Boolean {
        var allRemoved = true
        for (name in namespaceNames(profileId)) {
            if (!deletePreferences(name)) allRemoved = false
        }
        return allRemoved
    }

    fun delete(context: Context, profileId: String): Boolean =
        delete(profileId) { name -> context.deleteSharedPreferences(name) }
}
