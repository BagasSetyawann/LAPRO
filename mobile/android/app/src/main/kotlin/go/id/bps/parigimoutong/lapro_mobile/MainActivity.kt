package go.id.bps.parigimoutong.lapro_mobile

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Build
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.Executors

class MainActivity : FlutterActivity() {
    private val channelName = "lapro/notifications"
    private val mediaChannelName = "lapro/media"
    private val mediaExecutor = Executors.newSingleThreadExecutor()

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        PhotoReminderNotifier.ensureChannel(this)

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, channelName)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "requestPermission" -> {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) !=
                                PackageManager.PERMISSION_GRANTED
                            ) {
                                requestPermissions(
                                    arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                                    7208,
                                )
                            }
                        }
                        result.success(PhotoReminderNotifier.hasNotificationPermission(this))
                    }
                    "syncReminders" -> {
                        val missingCount = call.argument<Int>("missingCount") ?: 0
                        val title = call.argument<String>("title")
                            ?: "LAPRO · Foto Dokumentasi Belum Dikirim"
                        val body = call.argument<String>("body") ?: ""
                        val showNow = call.argument<Boolean>("showNow") ?: false

                        PhotoReminderNotifier.updateDailySchedule(this, missingCount, title, body)
                        if (showNow && missingCount > 0) {
                            PhotoReminderNotifier.showHeadsUp(this, title, body)
                        }
                        result.success(true)
                    }
                    "cancelReminders" -> {
                        PhotoReminderNotifier.updateDailySchedule(this, 0, "", "")
                        result.success(true)
                    }
                    else -> result.notImplemented()
                }
            }

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, mediaChannelName)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "getPhotosDir" -> {
                        val dir = File(filesDir, "lapro_photos")
                        if (!dir.exists()) {
                            dir.mkdirs()
                        }
                        result.success(dir.absolutePath)
                    }
                    "compressToJpeg" -> {
                        val inputPath = call.argument<String>("inputPath")
                        val outputPath = call.argument<String>("outputPath")
                        val quality = (call.argument<Int>("quality") ?: 82).coerceIn(10, 100)
                        if (inputPath.isNullOrBlank() || outputPath.isNullOrBlank()) {
                            result.success(false)
                            return@setMethodCallHandler
                        }
                        mediaExecutor.execute {
                            var ok = false
                            var bitmap: Bitmap? = null
                            try {
                                val inFile = File(inputPath)
                                if (inFile.exists()) {
                                    bitmap = BitmapFactory.decodeFile(inputPath)
                                    if (bitmap != null) {
                                        val outFile = File(outputPath)
                                        outFile.parentFile?.mkdirs()
                                        FileOutputStream(outFile).use { fos ->
                                            ok = bitmap.compress(Bitmap.CompressFormat.JPEG, quality, fos)
                                            fos.flush()
                                        }
                                    }
                                }
                            } catch (_: Exception) {
                                ok = false
                            } finally {
                                bitmap?.recycle()
                            }
                            runOnUiThread { result.success(ok) }
                        }
                    }
                    else -> result.notImplemented()
                }
            }
    }
}
