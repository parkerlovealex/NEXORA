package com.nexora.browser.data.catalogremote

import android.content.Context
import android.os.Build
import java.io.File
import java.security.MessageDigest

/**
 * Android glue for the manually triggered "Export Catalog
 * Diagnostics" action in Settings: gather the coarse device/app
 * metadata, render the persisted diagnostics record as the JSON
 * report (see [CatalogDiagnosticsReport] for the field allowlist and
 * privacy contract), and write it to the app's private export
 * directory for the native share sheet.
 *
 * Manual initiation only: this runs solely from the Settings
 * action, never automatically, and nothing is uploaded anywhere —
 * the report leaves the device only if the user picks a destination
 * in the share sheet. Any failure returns null so the caller can
 * show a plain message; export can never crash the app.
 */
object CatalogDiagnosticsExport {

    /** Export directory under filesDir; covered by the
     *  "catalog_diagnostics" files-path in res/xml/file_paths.xml. */
    const val EXPORT_DIR_NAME = "catalog-diagnostics-export"
    const val EXPORT_FILE_NAME = "catalog-diagnostics.json"

    /** Prepare the report file, or null on any failure. */
    fun prepare(context: Context): File? {
        return try {
            val appContext = context.applicationContext
            val packageInfo = appContext.packageManager
                .getPackageInfo(appContext.packageName, 0)
            val versionCode = if (Build.VERSION.SDK_INT >= 28) {
                packageInfo.longVersionCode
            } else {
                @Suppress("DEPRECATION")
                packageInfo.versionCode.toLong()
            }
            val report = CatalogDiagnosticsReport.build(
                state = CatalogRemoteSync.loadDiagnostics(appContext),
                device = CatalogDeviceInfo(
                    manufacturer = Build.MANUFACTURER.orEmpty(),
                    model = Build.MODEL.orEmpty(),
                    androidVersion = Build.VERSION.RELEASE.orEmpty(),
                    apiLevel = Build.VERSION.SDK_INT,
                ),
                app = CatalogAppInfo(
                    versionName = packageInfo.versionName.orEmpty(),
                    versionCode = versionCode,
                    baseApkSha256 = sha256Hex(File(appContext.applicationInfo.sourceDir)),
                ),
                catalogSource = CatalogSource.KIND,
                generatedAtEpochMs = System.currentTimeMillis(),
            )
            val dir = File(appContext.filesDir, EXPORT_DIR_NAME)
            if (!dir.exists()) dir.mkdirs()
            val target = File(dir, EXPORT_FILE_NAME)
            val tmp = File(dir, "$EXPORT_FILE_NAME.tmp-${System.nanoTime()}")
            tmp.writeText(report, Charsets.UTF_8)
            if (!tmp.renameTo(target)) {
                tmp.delete()
                return null
            }
            target
        } catch (_: Exception) {
            null
        }
    }

    /** Streaming SHA-256 of a file, lowercase hex. */
    private fun sha256Hex(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { input ->
            val buffer = ByteArray(64 * 1024)
            while (true) {
                val read = input.read(buffer)
                if (read < 0) break
                digest.update(buffer, 0, read)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }
}
