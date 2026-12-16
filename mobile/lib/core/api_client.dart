import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import '../data/models.dart';
import 'constants.dart';
import 'doh_http_client.dart';
import 'token_storage.dart';

class ApiException implements Exception {
  ApiException(this.statusCode, this.message);
  final int statusCode;
  final String message;

  @override
  String toString() => '[$statusCode] $message';
}

class LaproApiClient {
  LaproApiClient({
    required this.tokenStorage,
    http.Client? httpClient,
    this.retryBaseDelay = const Duration(milliseconds: 600),
  }) : _client = httpClient ?? createResilientHttpClient();

  final TokenStorage tokenStorage;
  final http.Client _client;
  final Duration retryBaseDelay;

  static bool isTransientNetworkError(Object err) {
    return err is SocketException ||
        err is TimeoutException ||
        err is HandshakeException ||
        err is http.ClientException;
  }

  static String formatSyncError(Object error) {
    if (error is ApiException) {
      return error.toString();
    }
    final text = error.toString().toLowerCase();
    if (text.contains('failed host lookup') ||
        text.contains('no address associated with hostname')) {
      return 'Gagal menghubungi server (sinyal internet terputus atau DNS operator bermasalah). Foto aman tersimpan di HP dan akan dikirim otomatis saat sinyal stabil.';
    }
    if (error is TimeoutException || text.contains('timeoutexception')) {
      return 'Waktu unggah habis karena sinyal terlalu lambat. Foto aman tersimpan di HP dan akan dicoba ulang otomatis.';
    }
    if (isTransientNetworkError(error) ||
        text.contains('socketexception') ||
        text.contains('connection closed') ||
        text.contains('connection reset') ||
        text.contains('network is unreachable')) {
      return 'Koneksi internet terputus saat mengirim data. Foto aman tersimpan di HP dan akan dikirim ulang otomatis saat sinyal stabil.';
    }
    return error.toString();
  }

  Future<T> _withTransientRetry<T>(
    Future<T> Function() action, {
    int maxRetries = 2,
  }) async {
    for (var attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await action();
      } catch (err) {
        if (!isTransientNetworkError(err) || attempt >= maxRetries) {
          rethrow;
        }
        final waitMs = retryBaseDelay.inMilliseconds * (attempt + 1);
        if (waitMs > 0) {
          await Future<void>.delayed(Duration(milliseconds: waitMs));
        }
      }
    }
    throw StateError('Unreachable retry state');
  }

  Future<String> getBaseUrl() async {
    final stored = await tokenStorage.getBaseUrl();
    return LaproConstants.normalizeApiUrl(
      stored ?? LaproConstants.defaultApiBaseUrl,
    );
  }

  Future<Map<String, dynamic>> getAuthConfig() async {
    final base = await getBaseUrl();
    final res = await _client.get(Uri.parse('$base/auth/config'));
    return _decodeEnvelope(res) as Map<String, dynamic>;
  }

  Future<LaproUser> loginWithPassword({
    required String username,
    required String password,
  }) async {
    final base = await getBaseUrl();
    final res = await _client.post(
      Uri.parse('$base/auth/login'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'username': username.trim(),
        'password': password,
        'platform': 'android',
        'deviceIdentifier': 'android-${Platform.localHostname}',
        'deviceName': 'Android LAPRO Field App',
      }),
    );
    final data = _decodeEnvelope(res) as Map<String, dynamic>;
    final user = LaproUser.fromJson(data['user'] as Map<String, dynamic>);
    await tokenStorage.saveSession(
      accessToken: data['accessToken'] as String,
      refreshToken: data['refreshToken'] as String,
      user: user,
    );
    return user;
  }

  Future<LaproUser?> pollMobileGoogleAuth(String attemptId) async {
    final base = await getBaseUrl();
    final uri = Uri.parse('$base/auth/mobile-google/poll').replace(
      queryParameters: {'attemptId': attemptId},
    );
    final res = await _client.get(uri);
    final data = _decodeEnvelope(res) as Map<String, dynamic>;
    if (data['status'] == 'authenticated') {
      final user = LaproUser.fromJson(data['user'] as Map<String, dynamic>);
      await tokenStorage.saveSession(
        accessToken: data['accessToken'] as String,
        refreshToken: data['refreshToken'] as String,
        user: user,
      );
      return user;
    }
    return null;
  }

  Future<LaproUser> loginWithGoogleToken(String idToken) async {
    final base = await getBaseUrl();
    final res = await _client.post(
      Uri.parse('$base/auth/google'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'idToken': idToken,
        'platform': 'android',
        'deviceIdentifier': 'android-${Platform.localHostname}',
        'deviceName': 'Android LAPRO Field App',
      }),
    );
    final data = _decodeEnvelope(res) as Map<String, dynamic>;
    final user = LaproUser.fromJson(data['user'] as Map<String, dynamic>);
    await tokenStorage.saveSession(
      accessToken: data['accessToken'] as String,
      refreshToken: data['refreshToken'] as String,
      user: user,
    );
    return user;
  }

  Future<LaproUser> devLogin(String email) async {
    final base = await getBaseUrl();
    final res = await _client.post(
      Uri.parse('$base/auth/dev-login'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'email': email,
        'platform': 'android',
        'deviceIdentifier': 'android-dev-unit',
        'deviceName': 'Android Development Emulator',
      }),
    );
    final data = _decodeEnvelope(res) as Map<String, dynamic>;
    final user = LaproUser.fromJson(data['user'] as Map<String, dynamic>);
    await tokenStorage.saveSession(
      accessToken: data['accessToken'] as String,
      refreshToken: data['refreshToken'] as String,
      user: user,
    );
    return user;
  }

  Future<void> logout() async {
    try {
      await _authorizedPost('/auth/logout', {});
    } catch (_) {}
    await tokenStorage.clearSession();
  }

  Future<List<ActivityModel>> fetchAssignedActivities() async {
    final data = await _authorizedGet('/activities') as List<dynamic>;
    return data
        .map((e) => ActivityModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<WorkerComplianceModel> fetchWorkerCompliance() async {
    final data = await _authorizedGet('/activities/compliance') as Map<String, dynamic>;
    return WorkerComplianceModel.fromJson(data);
  }

  Future<WorkerHonorariumModel> fetchMyHonorarium({
    String? month,
    bool refresh = false,
  }) async {
    final params = <String, String>{};
    if (month != null && month.trim().isNotEmpty) {
      params['month'] = month.trim();
    }
    if (refresh) {
      params['refresh'] = 'true';
    }
    final query = params.isEmpty
        ? ''
        : '?${Uri(queryParameters: params).query}';
    final data = await _authorizedGet('/honorarium/me$query') as Map<String, dynamic>;
    return WorkerHonorariumModel.fromJson(data);
  }

  Future<Map<String, dynamic>> initiatePhotoUpload(OfflinePhotoRecord record) async {
    final data = await _authorizedPost('/photos/initiate', {
      'id': record.id,
      'activityId': record.activityId,
      'latitude': record.latitude,
      'longitude': record.longitude,
      'gpsAccuracy': record.gpsAccuracy,
      'capturedAt': record.capturedAtIso,
      'deviceTimezone': record.deviceTimezone,
      'deviceIdentifier': record.deviceIdentifier,
      'fileHash': record.fileHash,
      'fileSize': record.fileSize,
      'mimeType': 'image/jpeg',
      'metadata': {
        'isMockLocation': record.isMockLocation,
        'gpsAccuracyWarning':
            record.gpsAccuracy > LaproConstants.gpsAccuracyWarningMeters,
      },
    });
    return data as Map<String, dynamic>;
  }

  Future<void> uploadFileToPresignedUrl(String url, File file) async {
    final bytes = await file.readAsBytes();
    final res = await _withTransientRetry(
      () => _client
          .put(
            Uri.parse(url),
            headers: {'Content-Type': 'image/jpeg'},
            body: bytes,
          )
          .timeout(const Duration(seconds: 60)),
    );
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw ApiException(res.statusCode, 'Gagal mengunggah berkas ke object storage');
    }
  }

  Future<Map<String, dynamic>> completePhotoUpload(String photoId) async {
    final data = await _authorizedPost('/photos/$photoId/complete', {});
    return data as Map<String, dynamic>;
  }

  Future<dynamic> _authorizedGet(String path) async {
    return _withAuthRetry((token, base) {
      return _client.get(
        Uri.parse('$base$path'),
        headers: {'Authorization': 'Bearer $token'},
      );
    });
  }

  Future<dynamic> _authorizedPost(String path, Map<String, dynamic> body) async {
    return _withAuthRetry((token, base) {
      return _client.post(
        Uri.parse('$base$path'),
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
        body: jsonEncode(body),
      );
    });
  }

  Future<dynamic> _withAuthRetry(
    Future<http.Response> Function(String token, String base) send,
  ) async {
    final base = await getBaseUrl();
    var token = await tokenStorage.getAccessToken();
    if (token == null) {
      throw ApiException(401, 'Sesi login belum tersedia');
    }

    final initialToken = token;
    var res = await _withTransientRetry(
      () => send(initialToken, base).timeout(const Duration(seconds: 30)),
    );
    if (res.statusCode == 401) {
      final refreshed = await _tryRefresh(base);
      if (refreshed) {
        final refreshedToken = await tokenStorage.getAccessToken();
        if (refreshedToken != null) {
          res = await _withTransientRetry(
            () => send(refreshedToken, base).timeout(const Duration(seconds: 30)),
          );
        }
      }
    }
    return _decodeEnvelope(res);
  }

  Future<bool> _tryRefresh(String base) async {
    final refreshToken = await tokenStorage.getRefreshToken();
    if (refreshToken == null) return false;
    final res = await _client.post(
      Uri.parse('$base/auth/refresh'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'refreshToken': refreshToken}),
    );
    if (res.statusCode != 200) {
      await tokenStorage.clearSession();
      return false;
    }
    final data = _decodeEnvelope(res) as Map<String, dynamic>;
    final user = LaproUser.fromJson(data['user'] as Map<String, dynamic>);
    await tokenStorage.saveSession(
      accessToken: data['accessToken'] as String,
      refreshToken: data['refreshToken'] as String,
      user: user,
    );
    return true;
  }

  dynamic _decodeEnvelope(http.Response res) {
    Map<String, dynamic> json;
    try {
      json = jsonDecode(res.body) as Map<String, dynamic>;
    } catch (_) {
      throw ApiException(
        res.statusCode,
        'Respons server tidak valid (${res.statusCode}). Periksa alamat API.',
      );
    }
    if (res.statusCode >= 200 && res.statusCode < 300 && json['success'] == true) {
      return json['data'];
    }
    final err = json['error'] as Map<String, dynamic>?;
    throw ApiException(
      res.statusCode,
      (err?['message'] as String?) ?? 'Permintaan ke server gagal (${res.statusCode})',
    );
  }
}
