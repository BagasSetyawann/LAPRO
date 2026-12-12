package go.id.bps.parigimoutong.lapro_mobile

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class PhotoReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED -> {
                PhotoReminderNotifier.restoreScheduleIfNeeded(context)
            }
            PhotoReminderNotifier.ACTION_PHOTO_REMINDER -> {
                PhotoReminderNotifier.showSavedReminderIfNeeded(context)
            }
        }
    }
}
