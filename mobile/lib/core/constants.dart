class LaproConstants {
  static const String appTitle = 'LAPRO BPS';
  static const String defaultSatkerCode = '7208';
  static const String defaultSatkerName = 'BPS Kabupaten Parigi Moutong';

  // Google Web Client ID untuk verifikasi ID Token server-side
  static const String googleClientId =
      '876815187833-r19le30lekeov11g3q2nlhgkohgeik9k.apps.googleusercontent.com';

  // Default 10.0.2.2 mengarah ke host laptop saat dijalankan di Android Emulator
  static const String defaultApiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://lapro7208.vercel.app/api/v1',
  );
  static const String defaultWebFrontendUrl = String.fromEnvironment(
    'WEB_FRONTEND_URL',
    defaultValue: 'https://lapro-iota.vercel.app',
  );

  // Ambang peringatan akurasi GPS (meter)
  static const double gpsAccuracyWarningMeters = 30.0;

  static String normalizeApiUrl(String rawUrl) {
    var trimmed = rawUrl.trim();
    if (trimmed.isEmpty) {
      return defaultApiBaseUrl;
    }
    while (trimmed.endsWith('/')) {
      trimmed = trimmed.substring(0, trimmed.length - 1);
    }
    if (!trimmed.endsWith('/api/v1')) {
      trimmed = '$trimmed/api/v1';
    }
    return trimmed;
  }
}
