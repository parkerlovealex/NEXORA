package com.nexora.browser.data.catalogremote

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.security.KeyPairGenerator
import java.security.Signature
import kotlin.random.Random

class Ed25519Test {

    private fun hex(bytes: String): ByteArray =
        bytes.chunked(2).map { it.toInt(16).toByte() }.toByteArray()

    @Test
    fun rfc8032TestVector1() {
        // RFC 8032 §7.1, TEST 1: empty message.
        val publicKey = hex("d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a")
        val signature = hex(
            "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e06522490155" +
                "5fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b"
        )
        assertTrue(Ed25519Verify.verify(publicKey, ByteArray(0), signature))
        assertTrue(Ed25519Verify.verifyPure(publicKey, ByteArray(0), signature))
        assertFalse(Ed25519Verify.verify(publicKey, byteArrayOf(0x72), signature))
    }

    @Test
    fun crossCheckedAgainstJdkEd25519() {
        val generator = KeyPairGenerator.getInstance("Ed25519")
        val random = Random(20261205)
        repeat(25) { i ->
            val keyPair = generator.generateKeyPair()
            val message = ByteArray(random.nextInt(0, 512)) { random.nextInt(0, 256).toByte() }
            val jdk = Signature.getInstance("Ed25519")
            jdk.initSign(keyPair.private)
            jdk.update(message)
            val signature = jdk.sign()
            val rawPublic = CatalogTestSupport.rawPublicKey(keyPair)
            assertTrue("case $i: pure verifier must accept a JDK signature",
                Ed25519Verify.verify(rawPublic, message, signature))

            val tamperedMessage = message.copyOf()
            if (tamperedMessage.isEmpty()) {
                assertFalse(Ed25519Verify.verify(rawPublic, byteArrayOf(1), signature))
            } else {
                tamperedMessage[0] = (tamperedMessage[0] + 1).toByte()
                assertFalse("case $i: tampered message must fail",
                    Ed25519Verify.verify(rawPublic, tamperedMessage, signature))
            }
            val tamperedSig = signature.copyOf()
            tamperedSig[40] = (tamperedSig[40] + 1).toByte()
            assertFalse("case $i: tampered signature must fail",
                Ed25519Verify.verify(rawPublic, message, tamperedSig))
        }
    }

    @Test
    fun rejectsMalformedInputs() {
        val keyPair = KeyPairGenerator.getInstance("Ed25519").generateKeyPair()
        val rawPublic = CatalogTestSupport.rawPublicKey(keyPair)
        val message = "nexora".toByteArray()
        val jdk = Signature.getInstance("Ed25519")
        jdk.initSign(keyPair.private)
        jdk.update(message)
        val signature = jdk.sign()

        assertFalse(Ed25519Verify.verify(rawPublic.copyOf(31), message, signature))
        assertFalse(Ed25519Verify.verify(rawPublic, message, signature.copyOf(63)))
        assertFalse(Ed25519Verify.verify(ByteArray(32), message, signature))
        // S == L must be rejected before any curve math: write L,
        // little-endian, into the signature's S slot.
        val groupL = java.math.BigInteger.TWO.pow(252) +
            java.math.BigInteger("27742317777372353535851937790883648493")
        var magnitude = groupL.toByteArray()
        if (magnitude.size > 1 && magnitude[0].toInt() == 0) {
            magnitude = magnitude.copyOfRange(1, magnitude.size)
        }
        val sEqualsL = signature.copyOf()
        for (j in magnitude.indices) {
            sEqualsL[32 + j] = magnitude[magnitude.size - 1 - j]
        }
        assertFalse(Ed25519Verify.verify(rawPublic, message, sEqualsL))
        assertFalse(Ed25519Verify.verify(rawPublic, message, ByteArray(64)))
    }
}
