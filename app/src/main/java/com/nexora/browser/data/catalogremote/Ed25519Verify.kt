package com.nexora.browser.data.catalogremote

import java.math.BigInteger
import java.security.MessageDigest

/**
 * RFC 8032 Ed25519 verification in pure Kotlin (java.math.BigInteger
 * field arithmetic), a port of verifyEd25519Pure / the checked-point
 * rules in the reference consumer. The app targets minSdk 26, where
 * platform Ed25519 cannot be relied on, so the verification equation
 * runs locally on every runtime with identical strictness:
 * canonical point encodings, small-order points rejected, points
 * required to sit in the prime-order subgroup, and S < L enforced.
 *
 * This is a verify-only implementation; it never signs.
 */
object Ed25519Verify {

    private val FIELD_P: BigInteger = BigInteger.TWO.pow(255) - BigInteger.valueOf(19)
    private val GROUP_L: BigInteger =
        BigInteger.TWO.pow(252) + BigInteger("27742317777372353535851937790883648493")
    private val BASE_X = BigInteger("15112221349535400772501151409588531511454012693041857206046113283949847762202")
    private val BASE_Y = BigInteger("46316835694926478169428394003475163141307993866256225615783033603165251855960")

    private val SQRT_M1: BigInteger =
        BigInteger.TWO.modPow((FIELD_P - BigInteger.ONE) / BigInteger.valueOf(4), FIELD_P)

    private val CURVE_D: BigInteger =
        (FIELD_P - BigInteger.valueOf(121665)) *
            BigInteger.valueOf(121666).modInverse(FIELD_P) % FIELD_P

    private fun m(v: BigInteger): BigInteger = v.mod(FIELD_P)

    /** Extended twisted-Edwards point (X, Y, T, Z) with x = X/Z, y = Y/Z, t = T/Z. */
    private data class Ext(val x: BigInteger, val y: BigInteger, val t: BigInteger, val z: BigInteger)

    private fun toExt(x: BigInteger, y: BigInteger): Ext = Ext(x, y, m(x * y), BigInteger.ONE)

    private fun pointAdd(p: Ext, q: Ext): Ext {
        val d2 = m(BigInteger.TWO * CURVE_D)
        val a = m(m(p.y - p.x) * m(q.y - q.x))
        val b = m(m(p.y + p.x) * m(q.y + q.x))
        val c = m(m(d2 * p.t) * q.t)
        val dd = m(m(BigInteger.TWO * p.z) * q.z)
        val e = m(b - a)
        val f = m(dd - c)
        val g = m(dd + c)
        val h = m(b + a)
        return Ext(m(e * f), m(g * h), m(e * h), m(f * g))
    }

    private fun pointDouble(p: Ext): Ext {
        val a = m(p.x * p.x)
        val b = m(p.y * p.y)
        val c = m(BigInteger.TWO * m(p.z * p.z))
        val dd = m(-a)
        val eSquare = m(m(p.x + p.y) * m(p.x + p.y))
        val eFull = m(eSquare - a - b)
        val g = m(dd + b)
        val f = m(g - c)
        val h = m(dd - b)
        return Ext(m(eFull * f), m(g * h), m(eFull * h), m(f * g))
    }

    private fun scalarMult(point: Ext, scalar: BigInteger): Ext {
        var acc = Ext(BigInteger.ZERO, BigInteger.ONE, BigInteger.ZERO, BigInteger.ONE)
        var addend = point
        var s = scalar
        while (s > BigInteger.ZERO) {
            if (s.testBit(0)) acc = pointAdd(acc, addend)
            addend = pointDouble(addend)
            s = s.shiftRight(1)
        }
        return acc
    }

    private fun pointDecode(bytes: ByteArray): Ext? {
        if (bytes.size != 32) return null
        var y = leInt(bytes)
        val sign = (y.shiftRight(255) and BigInteger.ONE).toInt()
        y = y and (BigInteger.TWO.pow(255) - BigInteger.ONE)
        if (y >= FIELD_P) return null
        val y2 = m(y * y)
        val denominator = m(CURVE_D * y2 + BigInteger.ONE)
        // A zero denominator has no inverse (the BigInt reference's
        // modPow yields 0 there); fail closed like every other
        // undecodable encoding.
        if (denominator == BigInteger.ZERO) return null
        val xx = m(m(y2 - BigInteger.ONE) * denominator.modInverse(FIELD_P))
        var x = xx.modPow((FIELD_P + BigInteger.valueOf(3)) / BigInteger.valueOf(8), FIELD_P)
        if (m(x * x - xx) != BigInteger.ZERO) {
            x = m(x * SQRT_M1)
            if (m(x * x - xx) != BigInteger.ZERO) return null
        }
        if (x == BigInteger.ZERO && sign == 1) return null
        if (x.testBit(0) != (sign == 1)) x = m(FIELD_P - x)
        return toExt(x, y)
    }

    /** Little-endian unsigned integer of the given bytes. */
    internal fun leInt(bytes: ByteArray): BigInteger {
        if (bytes.isEmpty()) return BigInteger.ZERO
        val be = ByteArray(bytes.size)
        for (i in bytes.indices) be[i] = bytes[bytes.size - 1 - i]
        return BigInteger(1, be)
    }

    private fun sha512(bytes: ByteArray): ByteArray =
        MessageDigest.getInstance("SHA-512").digest(bytes)

    private fun isSmallOrder(point: Ext): Boolean {
        val p8 = scalarMult(point, BigInteger.valueOf(8))
        return p8.x == BigInteger.ZERO && p8.y == p8.z
    }

    private fun decodeCheckedPoint(bytes: ByteArray): Ext? {
        val point = pointDecode(bytes) ?: return null
        if (isSmallOrder(point)) return null
        val lTimes = scalarMult(point, GROUP_L)
        if (lTimes.x != BigInteger.ZERO || lTimes.y != lTimes.z) return null
        return point
    }

    /**
     * The reference's outer verification entry point: length checks,
     * checked-point decoding of the public key and of R, and S < L all
     * run before the verification equation.
     */
    fun verify(publicKey: ByteArray, message: ByteArray, signature: ByteArray): Boolean {
        if (publicKey.size != 32 || signature.size != 64) return false
        if (decodeCheckedPoint(publicKey) == null) return false
        if (decodeCheckedPoint(signature.copyOfRange(0, 32)) == null) return false
        if (leInt(signature.copyOfRange(32, 64)) >= GROUP_L) return false
        return verifyPure(publicKey, message, signature)
    }

    /** RFC 8032 verification: [S]B == R + [H(R,A,M)]A. */
    fun verifyPure(publicKey: ByteArray, message: ByteArray, signature: ByteArray): Boolean {
        if (signature.size != 64 || publicKey.size != 32) return false
        val rBytes = signature.copyOfRange(0, 32)
        val s = leInt(signature.copyOfRange(32, 64))
        if (s >= GROUP_L) return false
        val aPoint = decodeCheckedPoint(publicKey) ?: return false
        val rPoint = decodeCheckedPoint(rBytes) ?: return false
        val digestInput = ByteArray(64 + message.size)
        rBytes.copyInto(digestInput, 0)
        publicKey.copyInto(digestInput, 32)
        message.copyInto(digestInput, 64)
        val h = leInt(sha512(digestInput)) % GROUP_L
        val left = scalarMult(toExt(BASE_X, BASE_Y), s)
        val right = pointAdd(rPoint, scalarMult(aPoint, h))
        return m(left.x * right.z) == m(right.x * left.z) &&
            m(left.y * right.z) == m(right.y * left.z)
    }
}
