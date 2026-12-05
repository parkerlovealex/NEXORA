package com.nexora.browser.data

import android.content.SharedPreferences
import com.nexora.browser.NexoraApp
import java.lang.reflect.Proxy
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test

class DeviceDataUpdaterStampTest {
    private val values = mutableMapOf<String, Any?>()

    private fun prefs(): SharedPreferences =
        proxy(SharedPreferences::class.java) { _, method, args ->
            when (method) {
                "getAll" -> values.toMap()
                "contains" -> args[0] in values
                "getLong" -> values[args[0]] ?: args[1]
                "edit" -> {
                    val changes = mutableMapOf<String, Any?>()
                    proxy(SharedPreferences.Editor::class.java) { editor, operation, params ->
                        when (operation) {
                            "apply", "commit" -> { values.putAll(changes); true }
                            else -> {
                                check(operation.startsWith("put"))
                                changes[params[0] as String] = params[1]
                                editor
                            }
                        }
                    }
                }
                else -> error("Unexpected preferences call " + method)
            }
        }

    private fun <T> proxy(type: Class<T>, call: (Any, String, Array<out Any?>) -> Any?): T =
        type.cast(Proxy.newProxyInstance(type.classLoader, arrayOf(type)) { receiver, method, args ->
            call(receiver, method.name, args ?: emptyArray())
        })

    // A35: a failed fetch must not stamp the last-check time. checkNow
    // used to commit the timestamp before the network request, so a
    // temporary outage suppressed the automatic retry for a full day.
    @Test fun aFailedFetchDoesNotStampTheLastCheckTime() {
        val prefs = prefs()
        DeviceDataUpdater.stampLastCheck(prefs, DeviceDataUpdater.Result.OFFLINE_OR_ERROR, 1234L)
        assertFalse(prefs.contains(NexoraApp.KEY_DATA_LAST_CHECK))
    }

    // A35: a successful fetch is a completed check and still stamps, so
    // automatic checks stay spaced by the interval after real checks.
    @Test fun aSuccessfulFetchStampsTheLastCheckTime() {
        val prefs = prefs()
        DeviceDataUpdater.stampLastCheck(prefs, DeviceDataUpdater.Result.UPDATED, 1234L)
        assertEquals(1234L, prefs.getLong(NexoraApp.KEY_DATA_LAST_CHECK, -1L))
    }

    @Test fun aCompletedCheckWithoutAnUpdateStampsTheLastCheckTime() {
        val prefs = prefs()
        DeviceDataUpdater.stampLastCheck(prefs, DeviceDataUpdater.Result.ALREADY_CURRENT, 1234L)
        assertEquals(1234L, prefs.getLong(NexoraApp.KEY_DATA_LAST_CHECK, -1L))
    }
}
