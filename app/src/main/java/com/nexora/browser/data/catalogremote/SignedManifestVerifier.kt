package com.nexora.browser.data.catalogremote

/** The breakingChanges section of a removal-bearing manifest. */
data class BreakingChanges(
    val removedDevices: List<String>,
    val removedBrowserVersions: List<String>,
    val removedTemplates: List<String>,
)

sealed interface ManifestVerification {
    data class Ok(
        val keyId: String,
        val slot: Int,
        val releaseType: String,
        val breakingChanges: BreakingChanges?,
        val manifest: JsonObject,
    ) : ManifestVerification

    data class Failed(val error: String) : ManifestVerification
}

/**
 * Signed-manifest verification, a port of verifySignedCatalogManifest
 * (catalogVerify.ts). Fail-closed, in the reference's order:
 * strict-parse the manifest -> canonicalize -> the downloaded bytes
 * must EQUAL the canonical form byte for byte -> parse the envelope ->
 * key-id agreement and trusted-slot lookup -> Ed25519 signature check
 * -> the signed fields' own semantics.
 */
object SignedManifestVerifier {

    const val DOMAIN_SEPARATOR = "nexora-catalog-manifest-v1"
    private const val MAX_MANIFEST_BYTES = 1 shl 20
    private const val MAX_ENVELOPE_BYTES = 16 * 1024

    private fun isStrArr(v: JsonValue?): Boolean =
        v is JsonArray && v.items.all { it is JsonString && it.value.isNotEmpty() }

    private fun stringList(v: JsonValue?): List<String> =
        (v as JsonArray).items.map { (it as JsonString).value }

    fun verifySignedCatalogManifest(
        manifestBytes: ByteArray,
        envelopeBytes: ByteArray,
        slots: List<CatalogKeySlot> = CatalogKeys.PUBLIC_KEY_SLOTS,
    ): ManifestVerification {
        fun fail(error: String) = ManifestVerification.Failed(error)

        if (manifestBytes.isEmpty() || manifestBytes.size > MAX_MANIFEST_BYTES) {
            return fail("manifest size out of bounds")
        }
        if (envelopeBytes.isEmpty() || envelopeBytes.size > MAX_ENVELOPE_BYTES) {
            return fail("envelope size out of bounds")
        }
        val manifestText: String
        val envelopeText: String
        try {
            manifestText = JsonParser.decodeUtf8Fatal(manifestBytes)
            envelopeText = JsonParser.decodeUtf8Fatal(envelopeBytes)
        } catch (e: Exception) {
            return fail("manifest or envelope is not valid UTF-8")
        }
        val manifestValue = try {
            JsonParser.parseStrict(manifestText)
        } catch (e: JsonParseException) {
            return fail("manifest rejected: ${e.message}")
        }
        val manifest = manifestValue.asObjectOrNull()
            ?: return fail("manifest is not a JSON object")
        val canonicalBytes = try {
            CanonicalJson.canonicalizeToUtf8(manifest)
        } catch (e: Exception) {
            return fail("manifest cannot be canonicalized: ${e.message}")
        }
        if (!canonicalBytes.contentEquals(manifestBytes)) {
            return fail("manifest bytes are not the canonical form of their content")
        }
        val envelopeValue = try {
            JsonParser.parseStrict(envelopeText)
        } catch (e: JsonParseException) {
            return fail("envelope rejected: ${e.message}")
        }
        val envelope = envelopeValue.asObjectOrNull()
            ?: return fail("envelope is not a JSON object")
        if (envelope["algorithm"].asStringOrNull() != "ed25519") {
            return fail("envelope algorithm is not ed25519")
        }
        val keyId = envelope["key_id"].asStringOrNull()
        if (keyId.isNullOrEmpty()) return fail("envelope key_id is missing")
        val signature = CatalogKeys.decodeBase64Strict(envelope["signature"].asStringOrNull())
        if (signature == null || signature.size != 64) {
            return fail("envelope signature is not a 64-byte base64 Ed25519 signature")
        }
        val signing = manifest["signing"].asObjectOrNull()
            ?: return fail("manifest has no signing block")
        if (signing["keyId"].asStringOrNull() != keyId) {
            return fail("manifest signing.keyId does not match the envelope key_id")
        }
        val slot = CatalogKeys.keySlot(keyId, slots)
            ?: return fail("untrusted catalog key id: $keyId")
        val publicKey = CatalogKeys.decodeBase64Strict(slot.publicKeyBase64)
        if (publicKey == null || publicKey.size != 32) {
            return fail("trusted slot holds a malformed public key")
        }
        val domainBytes = DOMAIN_SEPARATOR.toByteArray(Charsets.US_ASCII)
        val message = ByteArray(domainBytes.size + 1 + canonicalBytes.size)
        domainBytes.copyInto(message, 0)
        message[domainBytes.size] = 0
        canonicalBytes.copyInto(message, domainBytes.size + 1)
        if (!Ed25519Verify.verify(publicKey, message, signature)) {
            return fail("Ed25519 signature does not verify")
        }
        if (signing["status"].asStringOrNull() != "signed") {
            return fail("manifest signing.status is not 'signed'")
        }
        if (signing["algorithm"].asStringOrNull() != "ed25519") {
            return fail("manifest signing.algorithm is not ed25519")
        }

        val releaseId = manifest["catalogReleaseId"].asStringOrNull()
        if (releaseId.isNullOrEmpty()) return fail("manifest catalogReleaseId is missing")
        val sequence = manifest["releaseSequence"].asNumberOrNull()
        if (sequence == null || !sequence.isSafeInteger() || sequence.longValue() < 0) {
            return fail("manifest releaseSequence is not a non-negative safe integer")
        }
        val schemaVersion = manifest["schemaVersion"].asNumberOrNull()
        if (schemaVersion == null || !schemaVersion.isSafeInteger() || schemaVersion.longValue() < 1) {
            return fail("manifest schemaVersion is not a positive safe integer")
        }
        val artifacts = manifest["artifacts"]
        if (artifacts != null && artifacts != JsonNull) {
            val artifactsObj = artifacts.asObjectOrNull()
                ?: return fail("manifest artifacts section is malformed")
            for ((key, entryValue) in artifactsObj.entries) {
                val entry = entryValue.asObjectOrNull()
                    ?: return fail("manifest artifacts section is malformed")
                val sizeBytes = entry["sizeBytes"]
                if (sizeBytes != null) {
                    val n = sizeBytes.asNumberOrNull()
                    if (n == null || !n.isSafeInteger() || n.longValue() < 0) {
                        return fail("artifact sizeBytes is not a non-negative safe integer")
                    }
                }
                val entrySchema = entry["schemaVersion"]
                if (entrySchema != null) {
                    val n = entrySchema.asNumberOrNull()
                    if (n == null || !n.isSafeInteger() || n.longValue() < 1) {
                        return fail("artifact schemaVersion is not a positive safe integer")
                    }
                }
                if (key == "uaCatalog") {
                    val checksum = entry["datasetChecksum"].asStringOrNull()
                    if (checksum == null || !ManifestSchema.isHex64(checksum)) {
                        return fail("uaCatalog datasetChecksum is missing or malformed")
                    }
                }
            }
        }

        val releaseType = manifest["releaseType"].asStringOrNull()
        if (releaseType != "ordinary" && releaseType != "removal-bearing") {
            return fail("manifest releaseType is missing or not a known classification")
        }
        var breakingChanges: BreakingChanges? = null
        val bc = manifest["breakingChanges"]
        if (releaseType == "removal-bearing") {
            val bcObj = bc.asObjectOrNull()
                ?: return fail("removal-bearing manifest carries no breakingChanges section")
            if (!isStrArr(bcObj["removedDevices"]) ||
                !isStrArr(bcObj["removedBrowserVersions"]) ||
                !isStrArr(bcObj["removedTemplates"])
            ) {
                return fail("breakingChanges lists are missing or malformed")
            }
            val removedDevices = stringList(bcObj["removedDevices"])
            val removedBrowserVersions = stringList(bcObj["removedBrowserVersions"])
            val removedTemplates = stringList(bcObj["removedTemplates"])
            if (removedDevices.size + removedBrowserVersions.size + removedTemplates.size == 0) {
                return fail("removal-bearing manifest lists no removals")
            }
            breakingChanges = BreakingChanges(removedDevices, removedBrowserVersions, removedTemplates)
        } else if (bc != null && bc != JsonNull) {
            val bcObj = bc.asObjectOrNull()
                ?: return fail("ordinary manifest carries removals in its breakingChanges section")
            // The reference defaults each list with JS `|| []`, so a
            // falsy value (absent, null, false, 0, "") means "no list".
            fun listOrEmpty(v: JsonValue?): JsonArray {
                val falsy = when (v) {
                    null, JsonNull -> true
                    is JsonBool -> !v.value
                    is JsonNumber -> v.value == 0.0
                    is JsonString -> v.value.isEmpty()
                    else -> false
                }
                return if (falsy) JsonArray(emptyList()) else v as? JsonArray ?: JsonArray(listOf(JsonNull))
            }
            val rd = listOrEmpty(bcObj["removedDevices"])
            val rb = listOrEmpty(bcObj["removedBrowserVersions"])
            val rt = listOrEmpty(bcObj["removedTemplates"])
            fun isStrArrList(v: JsonArray): Boolean =
                v.items.all { it is JsonString && it.value.isNotEmpty() }
            if (!isStrArrList(rd) || !isStrArrList(rb) || !isStrArrList(rt) ||
                rd.items.size + rb.items.size + rt.items.size > 0
            ) {
                return fail("ordinary manifest carries removals in its breakingChanges section")
            }
        }

        return ManifestVerification.Ok(
            keyId = keyId,
            slot = slot.slot,
            releaseType = releaseType,
            breakingChanges = breakingChanges,
            manifest = manifest,
        )
    }
}
