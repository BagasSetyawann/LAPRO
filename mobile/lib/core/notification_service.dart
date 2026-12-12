import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';

class NotificationService {
  static const MethodChannel _channel = MethodChannel('lapro/notifications');
  static const String _prefLastShownMs = 'lapro_last_reminder_notif_ms';
  static const String _prefLastSignature = 'lapro_last_reminder_sig';
  static const Duration _cooldown = Duration(minutes: 30);

  static Future<void> requestPermission() async {
    try {
      await _channel.invokeMethod('requestPermission');
    } on MissingPluginException {
      // Abaikan pada environment unit test tanpa platform channel Android
    } on PlatformException {
      // Abaikan kegagalan izin
    }
  }

  static Future<void> syncPhotoReminders({
    required int missingCurrentCount,
    required int missingPreviousCount,
    required List<String> missingNames,
  }) async {
    final totalMissing = missingCurrentCount + missingPreviousCount;
    if (totalMissing <= 0) {
      await cancelAll();
      return;
    }

    final preview = missingNames.take(2).join(', ');
    final extra = missingNames.length > 2 ? ' (+${missingNames.length - 2} lainnya)' : '';

    final String title = missingPreviousCount > 0
        ? 'LAPRO · Honorarium Terkunci (Foto Belum Dikirim)'
        : 'LAPRO · $totalMissing Kegiatan Belum Ada Foto';

    final String body;
    if (missingPreviousCount > 0 && missingCurrentCount > 0) {
      body =
          '$missingPreviousCount kegiatan bulan lalu ($preview$extra) dan $missingCurrentCount kegiatan bulan ini belum difoto. Kirim sekarang agar honor bulan ini terbuka.';
    } else if (missingPreviousCount > 0) {
      body =
          'Kegiatan bulan lalu belum difoto: $preview$extra. Kirim foto susulan agar honorarium bulan ini terbuka.';
    } else {
      body =
          'Segera kirim foto dokumentasi untuk kegiatan bulan ini: $preview$extra.';
    }

    final signature = '$missingCurrentCount|$missingPreviousCount|${missingNames.join(",")}';
    var showNow = false;
    try {
      final prefs = await SharedPreferences.getInstance();
      final lastMs = prefs.getInt(_prefLastShownMs) ?? 0;
      final lastSig = prefs.getString(_prefLastSignature) ?? '';
      final nowMs = DateTime.now().millisecondsSinceEpoch;
      final elapsedOk = nowMs - lastMs >= _cooldown.inMilliseconds;
      if (elapsedOk || lastSig != signature) {
        showNow = true;
        await prefs.setInt(_prefLastShownMs, nowMs);
        await prefs.setString(_prefLastSignature, signature);
      }
    } catch (_) {
      showNow = true;
    }

    try {
      await _channel.invokeMethod('syncReminders', {
        'missingCount': totalMissing,
        'title': title,
        'body': body,
        'showNow': showNow,
      });
    } on MissingPluginException {
      // Abaikan di unit test
    } on PlatformException {
      // Abaikan di unit test / perangkat non-support
    }
  }

  static Future<void> cancelAll() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_prefLastSignature);
    } catch (_) {}

    try {
      await _channel.invokeMethod('cancelReminders');
    } on MissingPluginException {
      // Abaikan di unit test
    } on PlatformException {
      // Abaikan di unit test
    }
  }
}
