class LaproConstants {
  static const String appTitle = 'LAPRO BPS';
  static const String defaultSatkerCode = '7208';
  static const String defaultSatkerName = 'BPS Kabupaten Parigi Moutong';

  // Google Web Client ID untuk verifikasi ID Token server-side
  static const String googleClientId =
      '876815187833-r19le30lekeov11g3q2nlhgkohgeik9k.apps.googleusercontent.com';

  // Default 10.0.2.2 mengarah ke host laptop saat dijalankan di Android Emulator
  static const String defaultApiBaseUrl = 'https://lapro7208.vercel.app/api/v1';

  // Ambang peringatan akurasi GPS (meter)
  static const double gpsAccuracyWarningMeters = 30.0;
}
