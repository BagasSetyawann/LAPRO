package go.id.bps.parigimoutong.lapro_mobile

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import java.util.Calendar

object PhotoReminderNotifier {
    const val CHANNEL_ID = "lapro_photo_reminders_v1"
    const val CHANNEL_NAME = "Pengingat Dokumentasi LAPRO"
    const val NOTIFICATION_ID = 720801
    const val ACTION_PHOTO_REMINDER = "go.id.bps.parigimoutong.lapro_mobile.PHOTO_REMINDER"

    private const val PREFS_NAME = "lapro_reminder_prefs"
    private const val KEY_MISSING_COUNT = "missing_count"
    private const val KEY_TITLE = "reminder_title"
    private const val KEY_BODY = "reminder_body"

    private const val ALARM_MORNING_REQ = 720810
    private const val ALARM_AFTERNOON_REQ = 720811

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (nm.getNotificationChannel(CHANNEL_ID) != null) return

        val soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
        val audioAttrs = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION_COMMUNICATION_INSTANT)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()

        val channel = NotificationChannel(
            CHANNEL_ID,
            CHANNEL_NAME,
            NotificationManager.IMPORTANCE_HIGH,
        ).apply {
            description = "Notifikasi pengingat jika foto dokumentasi kegiatan belum dikirim"
            enableVibration(true)
            vibrationPattern = longArrayOf(0L, 250L, 150L, 250L)
            enableLights(true)
            lightColor = Color.rgb(0, 102, 161)
            setSound(soundUri, audioAttrs)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            setShowBadge(true)
        }
        nm.createNotificationChannel(channel)
    }

    fun hasNotificationPermission(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true
        return context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED
    }

    fun showHeadsUp(context: Context, title: String, body: String) {
        if (!hasNotificationPermission(context)) return
        ensureChannel(context)

        val launchIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val piFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }
        val contentIntent = PendingIntent.getActivity(context, 0, launchIntent, piFlags)

        val smallIcon = if (context.applicationInfo.icon != 0) {
            context.applicationInfo.icon
        } else {
            android.R.drawable.ic_dialog_info
        }

        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(context, CHANNEL_ID)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(context)
                .setPriority(Notification.PRIORITY_HIGH)
                .setDefaults(Notification.DEFAULT_ALL)
                .setVibrate(longArrayOf(0L, 250L, 150L, 250L))
                .setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION))
        }

        builder
            .setSmallIcon(smallIcon)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(Notification.BigTextStyle().bigText(body))
            .setAutoCancel(true)
            .setContentIntent(contentIntent)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            builder
                .setCategory(Notification.CATEGORY_MESSAGE)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
        }

        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.notify(NOTIFICATION_ID, builder.build())
    }

    fun updateDailySchedule(context: Context, missingCount: Int, title: String, body: String) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit()
            .putInt(KEY_MISSING_COUNT, missingCount)
            .putString(KEY_TITLE, title)
            .putString(KEY_BODY, body)
            .apply()

        if (missingCount <= 0) {
            cancelAlarms(context)
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.cancel(NOTIFICATION_ID)
            return
        }

        ensureChannel(context)
        scheduleDailyAlarm(context, ALARM_MORNING_REQ, 9, 0)
        scheduleDailyAlarm(context, ALARM_AFTERNOON_REQ, 16, 0)
    }

    fun restoreScheduleIfNeeded(context: Context) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val count = prefs.getInt(KEY_MISSING_COUNT, 0)
        if (count > 0) {
            ensureChannel(context)
            scheduleDailyAlarm(context, ALARM_MORNING_REQ, 9, 0)
            scheduleDailyAlarm(context, ALARM_AFTERNOON_REQ, 16, 0)
        }
    }

    fun showSavedReminderIfNeeded(context: Context) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val count = prefs.getInt(KEY_MISSING_COUNT, 0)
        if (count <= 0) return
        val title = prefs.getString(KEY_TITLE, null)
            ?: "LAPRO · Foto Dokumentasi Belum Dikirim"
        val body = prefs.getString(KEY_BODY, null)
            ?: "Ada $count kegiatan yang belum memiliki foto dokumentasi."
        showHeadsUp(context, title, body)
    }

    private fun buildAlarmPendingIntent(context: Context, reqCode: Int): PendingIntent {
        val intent = Intent(context, PhotoReminderReceiver::class.java).apply {
            action = ACTION_PHOTO_REMINDER
        }
        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }
        return PendingIntent.getBroadcast(context, reqCode, intent, flags)
    }

    private fun scheduleDailyAlarm(context: Context, reqCode: Int, hour: Int, minute: Int) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val cal = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, hour)
            set(Calendar.MINUTE, minute)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            if (timeInMillis <= System.currentTimeMillis()) {
                add(Calendar.DAY_OF_YEAR, 1)
            }
        }
        val pi = buildAlarmPendingIntent(context, reqCode)
        alarmManager.setInexactRepeating(
            AlarmManager.RTC_WAKEUP,
            cal.timeInMillis,
            AlarmManager.INTERVAL_DAY,
            pi,
        )
    }

    private fun cancelAlarms(context: Context) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        alarmManager.cancel(buildAlarmPendingIntent(context, ALARM_MORNING_REQ))
        alarmManager.cancel(buildAlarmPendingIntent(context, ALARM_AFTERNOON_REQ))
    }
}
