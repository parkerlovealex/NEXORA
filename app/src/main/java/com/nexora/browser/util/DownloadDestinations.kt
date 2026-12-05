package com.nexora.browser.util

import java.io.File

/**
 * Chooses download destination files. A name counts as taken when the
 * file exists on disk or another in-flight download has reserved it,
 * so two downloads started together are never handed the same
 * destination (A19). Callers release the reservation when the
 * download finishes or fails.
 */
internal object DownloadDestinations {
    private val reserved = mutableSetOf<String>()

    fun reserve(directory: File, requestedName: String): File {
        val name = File(requestedName).name.ifBlank { "download" }
        synchronized(reserved) {
            var candidate = File(directory, name)
            if (!isTaken(candidate)) {
                reserved += candidate.absolutePath
                return candidate
            }
            val dot = name.lastIndexOf('.').takeIf { it > 0 } ?: name.length
            val base = name.substring(0, dot)
            val extension = name.substring(dot)
            var index = 1
            while (true) {
                candidate = File(directory, "$base ($index)$extension")
                if (!isTaken(candidate)) {
                    reserved += candidate.absolutePath
                    return candidate
                }
                index += 1
            }
        }
    }

    fun release(file: File) {
        synchronized(reserved) { reserved -= file.absolutePath }
    }

    private fun isTaken(candidate: File): Boolean =
        candidate.exists() || candidate.absolutePath in reserved
}
