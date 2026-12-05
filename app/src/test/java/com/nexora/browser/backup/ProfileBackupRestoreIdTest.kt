package com.nexora.browser.backup

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ProfileBackupRestoreIdTest {
    // An on-device profile whose ID shares its first 8 characters with
    // the backup profile's ID, so both map to the same WebView key.
    private val existingId = "12345678-eeee-4000-8000-000000000001"
    private val backupId = "12345678-bbbb-4000-8000-000000000002"
    private val existingKey = "nx_12345678"

    private fun keyOf(id: String) = "nx_${id.take(8)}"

    @Test fun aProfileWhoseKeyIsFreeKeepsItsOriginalId() {
        val decision = ProfileBackupManager.restoredProfileDecision(
            originalId = backupId,
            existingIds = setOf("99999999-eeee-4000-8000-000000000009"),
            usedWebViewKeys = setOf("nx_99999999")
        )
        assertEquals(
            ProfileBackupManager.RestoreIdDecision.Assign(backupId, remapped = false),
            decision
        )
    }

    // A37: the first restore of a colliding profile assigns a fresh ID
    // but retains no mapping, so restoring the same backup again adds
    // another copy. The assignment must be recognisable on the retry.
    @Test fun retryingARestoreOfACollidingProfileIsRecognisedAsAlreadyRestored() {
        val first = ProfileBackupManager.restoredProfileDecision(
            originalId = backupId,
            existingIds = setOf(existingId),
            usedWebViewKeys = setOf(existingKey)
        )
        val assign = first as ProfileBackupManager.RestoreIdDecision.Assign
        assertTrue(assign.remapped)
        assertNotEquals(backupId, assign.id)
        assertFalse(assign.id in setOf(existingId))
        assertFalse(keyOf(assign.id) in setOf(existingKey))

        // The device state after that restore: the remapped copy exists.
        val second = ProfileBackupManager.restoredProfileDecision(
            originalId = backupId,
            existingIds = setOf(existingId, assign.id),
            usedWebViewKeys = setOf(existingKey, keyOf(assign.id))
        )
        assertEquals(ProfileBackupManager.RestoreIdDecision.AlreadyRestored, second)
    }

    @Test fun theRemappedIdIsStableAcrossCallsWithTheSameDeviceState() {
        val first = ProfileBackupManager.restoredProfileDecision(backupId, setOf(existingId), setOf(existingKey))
        val second = ProfileBackupManager.restoredProfileDecision(backupId, setOf(existingId), setOf(existingKey))
        assertEquals(first, second)
    }
}
