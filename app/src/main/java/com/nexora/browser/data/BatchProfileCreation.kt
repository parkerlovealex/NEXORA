package com.nexora.browser.data

/**
 * Provisions the WebView stores for a batch of new profiles and then
 * persists their records, undoing the provisioning when either step
 * fails so a failed batch never leaves orphaned WebView stores (A13).
 * The keys belong to not-yet-persisted profiles with fresh IDs, so
 * removing a key can only delete a store this batch created.
 */
internal object BatchProfileCreation {

    enum class Outcome { SAVED, PROVISION_FAILED, PERSIST_FAILED }

    data class Result(val outcome: Outcome, val failureMessage: String? = null)

    fun create(
        webViewProfileKeys: List<String>,
        provision: (String) -> Unit,
        remove: (String) -> Unit,
        persist: () -> Boolean
    ): Result {
        val created = mutableListOf<String>()
        try {
            for (key in webViewProfileKeys) {
                provision(key)
                created += key
            }
        } catch (e: Exception) {
            rollback(created, remove)
            return Result(Outcome.PROVISION_FAILED, e.message)
        }
        if (!persist()) {
            rollback(created, remove)
            return Result(Outcome.PERSIST_FAILED)
        }
        return Result(Outcome.SAVED)
    }

    private fun rollback(created: List<String>, remove: (String) -> Unit) {
        for (key in created.asReversed()) {
            try {
                remove(key)
            } catch (_: Exception) {
                // Best effort: a store that cannot be removed must not
                // mask the original failure.
            }
        }
    }
}
