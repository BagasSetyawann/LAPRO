package go.id.bps.parigimoutong.lapro_mobile

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private val channelName = "lapro/notifications"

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
    }
}
