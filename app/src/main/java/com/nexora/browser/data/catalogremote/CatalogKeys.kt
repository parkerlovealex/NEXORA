package com.nexora.browser.data.catalogremote

import java.security.MessageDigest
import java.util.Base64

/**
 * Trusted catalog signing keys: the same compiled-in slot table as the
 * reference consumers. The verifier accepts a manifest only when its
 * key id names a populated slot. Only public keys live here.
 */
data class CatalogKeySlot(val slot: Int, val keyId: String?, val publicKeyBase64: String?)

object CatalogKeys {
    val PUBLIC_KEY_SLOTS: List<CatalogKeySlot> = listOf(
        CatalogKeySlot(1, "nexora-catalog-1", "rX3KuDDgiworoiYGN1zM8PxniW0KTaO763uatWBcLSk="),
        CatalogKeySlot(2, null, null),
    )

    fun keySlot(keyId: String, slots: List<CatalogKeySlot> = PUBLIC_KEY_SLOTS): CatalogKeySlot? =
        slots.firstOrNull { it.keyId != null && it.keyId == keyId && it.publicKeyBase64 != null }

    private val BASE64_STRICT =
        Regex("^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$")

    /**
     * Strict base64: canonical alphabet and padding, and the decoded
     * bytes must re-encode to the exact input (rejects the non-canonical
     * encodings a lenient decoder would silently accept).
     */
    fun decodeBase64Strict(text: String?): ByteArray? {
        if (text == null || !BASE64_STRICT.matches(text)) return null
        return try {
            val decoded = Base64.getDecoder().decode(text)
            if (Base64.getEncoder().encodeToString(decoded) != text) null else decoded
        } catch (e: IllegalArgumentException) {
            null
        }
    }
}

/** Lowercase hex SHA-256 of the given bytes. */
fun sha256Hex(bytes: ByteArray): String {
    val digest = MessageDigest.getInstance("SHA-256").digest(bytes)
    val hex = "0123456789abcdef"
    val out = StringBuilder(digest.size * 2)
    for (b in digest) {
        out.append(hex[(b.toInt() shr 4) and 0xF])
        out.append(hex[b.toInt() and 0xF])
    }
    return out.toString()
}
