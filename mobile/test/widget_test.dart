// ignore_for_file: deprecated_member_use
import 'dart:convert';
import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:lapro_mobile/core/api_client.dart';
import 'package:lapro_mobile/core/token_storage.dart';
import 'package:lapro_mobile/data/local_database.dart';
import 'package:lapro_mobile/data/models.dart';
import 'package:lapro_mobile/main.dart';
import 'package:lapro_mobile/workers/sync_worker.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('LaproApp shows Login screen when no session exists', (tester) async {
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(const LaproApp());
    await tester.pump(const Duration(milliseconds: 200));

    expect(find.text('LAPRO Mobile Petugas'), findsOneWidget);
    expect(find.text('Username / ID Mitra / Email'), findsOneWidget);
    expect(find.text('Password'), findsOneWidget);
    expect(find.text('Masuk'), findsOneWidget);
    expect(find.text('Sign in with Google'), findsOneWidget);
  });

  test('LaproApiClient supports loginWithPassword and pollMobileGoogleAuth', () async {
    SharedPreferences.setMockInitialValues({});
    var pollCall = 0;
    final mockHttp = MockClient((req) async {
      if (req.url.path.endsWith('/auth/login')) {
        final body = jsonDecode(req.body) as Map<String, dynamic>;
        expect(body['username'], 'mitra1');
        expect(body['password'], 'lapro7208');
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'accessToken': 'jwt-access-1',
              'refreshToken': 'jwt-refresh-1',
              'user': {
                'id': 'u1',
                'googleEmail': 'mitra1.7208@gmail.com',
                'name': 'Andi Pratama',
                'role': 'field_worker',
                'satkerCode': '7208',
                'satkerName': 'BPS Kabupaten Parigi Moutong',
                'mitraId': 'MITRA-7208-001',
              },
            },
          }),
          200,
        );
      }
      if (req.url.path.endsWith('/auth/mobile-google/poll')) {
        pollCall++;
        if (pollCall == 1) {
          return http.Response(
            jsonEncode({'success': true, 'data': {'status': 'pending'}}),
            200,
          );
        }
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'status': 'authenticated',
              'accessToken': 'jwt-google-1',
              'refreshToken': 'jwt-google-ref-1',
              'user': {
                'id': 'u1',
                'googleEmail': 'mitra1.7208@gmail.com',
                'name': 'Andi Pratama',
                'role': 'field_worker',
                'satkerCode': '7208',
                'satkerName': 'BPS Kabupaten Parigi Moutong',
              },
            },
          }),
          200,
        );
      }
      return http.Response('Not found', 404);
    });

    final storage = TokenStorage();
    final api = LaproApiClient(tokenStorage: storage, httpClient: mockHttp);

    final user = await api.loginWithPassword(
      username: 'mitra1',
      password: 'lapro7208',
    );
    expect(user.name, 'Andi Pratama');
    expect(await storage.getAccessToken(), 'jwt-access-1');

    final pending = await api.pollMobileGoogleAuth('attempt-123');
    expect(pending, isNull);

    final authed = await api.pollMobileGoogleAuth('attempt-123');
    expect(authed?.googleEmail, 'mitra1.7208@gmail.com');
    expect(await storage.getAccessToken(), 'jwt-google-1');
  });

  test('SyncWorker retains local files if /complete fails and deletes ONLY after /complete 200 OK', () async {
    SharedPreferences.setMockInitialValues({
      'lapro_access_token': 'test-jwt',
      'lapro_refresh_token': 'test-refresh',
    });

    final tempDir = await Directory.systemTemp.createTemp('lapro_sync_test_');
    final origFile = File('${tempDir.path}/orig.jpg')..writeAsBytesSync([1, 2, 3, 4]);
    final wmFile = File('${tempDir.path}/wm.png')..writeAsBytesSync([5, 6, 7, 8]);

    final localDb = LocalDatabase();
    final record = OfflinePhotoRecord(
      id: '22222222-2222-4222-8222-222222222201',
      userId: 'u1',
      activityId: 'a1',
      activityName: 'Ubinan',
      activityCode: 'UBINAN-01',
      workerName: 'Andi',
      originalPath: origFile.path,
      watermarkedPath: wmFile.path,
      latitude: -0.82,
      longitude: 120.17,
      gpsAccuracy: 7.5,
      isMockLocation: false,
      capturedAtIso: '2026-12-11T00:00:00Z',
      deviceTimezone: 'WITA',
      deviceIdentifier: 'android-test',
      fileHash: 'a' * 64,
      fileSize: 4,
      status: LocalPhotoStatus.queued,
    );
    await localDb.upsertPhoto(record);

    var completeStatusCode = 500;
    final mockHttp = MockClient((req) async {
      if (req.url.path.endsWith('/photos/initiate')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'status': 'initiated',
              'originalUploadUrl': 'http://127.0.0.1:9999/put/orig',
              'watermarkedUploadUrl': 'http://127.0.0.1:9999/put/wm',
            },
          }),
          200,
        );
      }
      if (req.url.path.startsWith('/put/')) {
        return http.Response('ok', 200);
      }
      if (req.url.path.endsWith('/complete')) {
        if (completeStatusCode != 200) {
          return http.Response(
            jsonEncode({
              'success': false,
              'error': {'code': 'ERR', 'message': 'Temporary outage'},
            }),
            500,
          );
        }
        return http.Response(
          jsonEncode({'success': true, 'data': {'status': 'uploaded'}}),
          200,
        );
      }
      return http.Response('Not found', 404);
    });

    final api = LaproApiClient(tokenStorage: TokenStorage(), httpClient: mockHttp);
    final worker = SyncWorker(apiClient: api, localDb: localDb);

    // Attempt 1: /complete fails -> files MUST still exist locally!
    final ok1 = await worker.syncSinglePhoto(record.id);
    expect(ok1, isFalse);
    expect(await origFile.exists(), isTrue);
    expect(await wmFile.exists(), isTrue);

    // Attempt 2: /complete returns 200 OK -> local files deleted and status = uploaded
    completeStatusCode = 200;
    final ok2 = await worker.syncSinglePhoto(record.id);
    expect(ok2, isTrue);
    expect(await origFile.exists(), isFalse);
    expect(await wmFile.exists(), isFalse);

    final updated = (await localDb.getAllPhotos()).firstWhere((p) => p.id == record.id);
    expect(updated.status, LocalPhotoStatus.uploaded);

    await tempDir.delete(recursive: true);
  });

  test('formatIdr and LaproApiClient.fetchMyHonorarium format and decode worker honorarium', () async {
    SharedPreferences.setMockInitialValues({
      'lapro_access_token': 'jwt-access-1',
      'lapro_refresh_token': 'jwt-refresh-1',
    });

    expect(formatIdr(3108000), 'Rp 3.108.000');
    expect(formatIdr(0), 'Rp 0');
    expect(formatIdr(-159000), '-Rp 159.000');

    final mockHttp = MockClient((req) async {
      if (req.url.path.endsWith('/honorarium/me')) {
        expect(req.url.queryParameters['month'], 'APRIL 2026');
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'month': 'APRIL 2026',
              'year': 2026,
              'monthlyLimit': 3108000,
              'availableMonths': ['JANUARI 2026', 'FEBRUARI 2026', 'MARET 2026', 'APRIL 2026'],
              'matched': true,
              'sheetError': null,
              'record': {
                'nama': 'Sueb',
                'totalHonor': 832000,
                'totalKegiatan': 2,
                'status': 'AMAN',
                'remainingQuota': 2276000,
                'excessAmount': 0,
                'activities': [
                  {
                    'name': 'KSA PADI',
                    'volume': 4,
                    'nominal': 440000,
                    'honorPerActivity': 110000,
                  },
                ],
              },
            },
          }),
          200,
        );
      }
      return http.Response('Not found', 404);
    });

    final api = LaproApiClient(tokenStorage: TokenStorage(), httpClient: mockHttp);
    final res = await api.fetchMyHonorarium(month: 'APRIL 2026');

    expect(res.matched, isTrue);
    expect(res.locked, isFalse);
    expect(res.nama, 'Sueb');
    expect(res.totalHonor, 832000);
    expect(res.status, 'AMAN');
    expect(res.availableMonths, contains('APRIL 2026'));
    expect(res.activities.first.name, 'KSA PADI');
  });

  test('WorkerHonorariumModel handles locked previous-month state and fetchWorkerCompliance', () async {
    SharedPreferences.setMockInitialValues({
      'lapro_access_token': 'jwt-access-1',
      'lapro_refresh_token': 'jwt-refresh-1',
    });

    final lockedModel = WorkerHonorariumModel.fromJson({
      'month': 'DESEMBER 2026',
      'year': 2026,
      'monthlyLimit': 3108000,
      'availableMonths': ['JANUARI 2026', 'DESEMBER 2026'],
      'matched': false,
      'locked': true,
      'lockReason': 'Belum mengirim foto kegiatan bulan NOVEMBER 2026.',
      'previousMonth': 'NOVEMBER 2026',
      'missingPreviousActivities': [
        {
          'id': 'act-prev-1',
          'activityCode': '7208-202611-KSA',
          'name': 'KSA PADI (NOVEMBER 2026)',
          'startDate': '2026-11-01',
          'endDate': '2026-11-30',
          'status': 'active',
          'myPhotoCount': 0,
        },
      ],
      'record': null,
    });
    expect(lockedModel.locked, isTrue);
    expect(lockedModel.previousMonth, 'NOVEMBER 2026');
    expect(lockedModel.missingPreviousActivities, hasLength(1));
    expect(lockedModel.missingPreviousActivities.first.name, 'KSA PADI (NOVEMBER 2026)');

    final mockHttp = MockClient((req) async {
      if (req.url.path.endsWith('/activities/compliance')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'currentMonth': 'DESEMBER 2026',
              'previousMonth': 'NOVEMBER 2026',
              'missingCurrentMonthCount': 1,
              'missingCurrentActivities': [],
              'missingPreviousCount': 1,
              'missingPreviousActivities': [
                {
                  'id': 'act-prev-1',
                  'activityCode': '7208-202611-KSA',
                  'name': 'KSA PADI (NOVEMBER 2026)',
                  'startDate': '2026-11-01',
                  'endDate': '2026-11-30',
                  'status': 'active',
                  'myPhotoCount': 0,
                },
              ],
              'honorariumLocked': true,
            },
          }),
          200,
        );
      }
      return http.Response('Not found', 404);
    });

    final api = LaproApiClient(tokenStorage: TokenStorage(), httpClient: mockHttp);
    final comp = await api.fetchWorkerCompliance();
    expect(comp.honorariumLocked, isTrue);
    expect(comp.missingCurrentMonthCount, 1);
    expect(comp.missingPreviousCount, 1);
    expect(comp.missingPreviousActivities.first.activityCode, '7208-202611-KSA');
  });

  test('SyncWorker per-photo lock deduplicates concurrent syncSinglePhoto calls', () async {
    SharedPreferences.setMockInitialValues({
      'lapro_access_token': 'test-jwt',
      'lapro_refresh_token': 'test-refresh',
    });

    final tempDir = await Directory.systemTemp.createTemp('lapro_lock_test_');
    final origFile = File('${tempDir.path}/orig.jpg')..writeAsBytesSync([1, 2, 3, 4]);
    final wmFile = File('${tempDir.path}/wm.jpg')..writeAsBytesSync([5, 6, 7, 8]);

    final localDb = LocalDatabase();
    final record = OfflinePhotoRecord(
      id: '33333333-3333-4333-8333-333333333301',
      userId: 'u1',
      activityId: 'a1',
      activityName: 'Ubinan',
      activityCode: 'UBINAN-01',
      workerName: 'Andi',
      originalPath: origFile.path,
      watermarkedPath: wmFile.path,
      latitude: -0.82,
      longitude: 120.17,
      gpsAccuracy: 7.5,
      isMockLocation: false,
      capturedAtIso: '2026-12-16T00:00:00Z',
      deviceTimezone: 'WITA',
      deviceIdentifier: 'android-test',
      fileHash: 'b' * 64,
      fileSize: 4,
      status: LocalPhotoStatus.queued,
    );
    await localDb.upsertPhoto(record);

    var initCalls = 0;
    var putOrigCalls = 0;
    var putWmCalls = 0;
    var completeCalls = 0;
    final mockHttp = MockClient((req) async {
      if (req.url.path.endsWith('/photos/initiate')) {
        initCalls++;
        await Future<void>.delayed(const Duration(milliseconds: 50));
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'status': 'initiated',
              'originalUploadUrl': 'http://127.0.0.1:9999/put/orig',
              'watermarkedUploadUrl': 'http://127.0.0.1:9999/put/wm',
              'originalUploaded': false,
              'watermarkedUploaded': false,
            },
          }),
          200,
        );
      }
      if (req.url.path.endsWith('/put/orig')) {
        putOrigCalls++;
        return http.Response('ok', 200);
      }
      if (req.url.path.endsWith('/put/wm')) {
        putWmCalls++;
        return http.Response('ok', 200);
      }
      if (req.url.path.endsWith('/complete')) {
        completeCalls++;
        return http.Response(jsonEncode({'success': true, 'data': {'status': 'uploaded'}}), 200);
      }
      return http.Response('Not found', 404);
    });

    final worker = SyncWorker(
      apiClient: LaproApiClient(tokenStorage: TokenStorage(), httpClient: mockHttp),
      localDb: localDb,
    );

    final results = await Future.wait([
      worker.syncSinglePhoto(record.id),
      worker.syncSinglePhoto(record.id),
    ]);
    expect(results, equals([true, false]));
    expect(initCalls, 1);
    expect(putOrigCalls, 1);
    expect(putWmCalls, 1);
    expect(completeCalls, 1);

    await tempDir.delete(recursive: true);
  });

  test('SyncWorker skips S3 PUT when initiate reports files already uploaded', () async {
    SharedPreferences.setMockInitialValues({
      'lapro_access_token': 'test-jwt',
      'lapro_refresh_token': 'test-refresh',
    });

    final tempDir = await Directory.systemTemp.createTemp('lapro_skip_put_test_');
    final origFile = File('${tempDir.path}/orig.jpg')..writeAsBytesSync([1, 2, 3, 4]);
    final wmFile = File('${tempDir.path}/wm.jpg')..writeAsBytesSync([5, 6, 7, 8]);

    final localDb = LocalDatabase();
    final record = OfflinePhotoRecord(
      id: '44444444-4444-4444-8444-444444444401',
      userId: 'u1',
      activityId: 'a1',
      activityName: 'Ubinan',
      activityCode: 'UBINAN-01',
      workerName: 'Andi',
      originalPath: origFile.path,
      watermarkedPath: wmFile.path,
      latitude: -0.82,
      longitude: 120.17,
      gpsAccuracy: 7.5,
      isMockLocation: false,
      capturedAtIso: '2026-12-16T00:00:00Z',
      deviceTimezone: 'WITA',
      deviceIdentifier: 'android-test',
      fileHash: 'c' * 64,
      fileSize: 4,
      status: LocalPhotoStatus.retryPending,
      lastError: '[503] Object storage sedang sibuk',
    );
    await localDb.upsertPhoto(record);

    var putCalls = 0;
    var completeCalls = 0;
    final mockHttp = MockClient((req) async {
      if (req.url.path.endsWith('/photos/initiate')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'status': 'initiated',
              'originalUploadUrl': 'http://127.0.0.1:9999/put/orig',
              'watermarkedUploadUrl': 'http://127.0.0.1:9999/put/wm',
              'originalUploaded': true,
              'watermarkedUploaded': true,
            },
          }),
          200,
        );
      }
      if (req.url.path.startsWith('/put/')) {
        putCalls++;
        return http.Response('ok', 200);
      }
      if (req.url.path.endsWith('/complete')) {
        completeCalls++;
        return http.Response(jsonEncode({'success': true, 'data': {'status': 'uploaded'}}), 200);
      }
      return http.Response('Not found', 404);
    });

    final worker = SyncWorker(
      apiClient: LaproApiClient(tokenStorage: TokenStorage(), httpClient: mockHttp),
      localDb: localDb,
    );

    final ok = await worker.syncSinglePhoto(record.id);
    expect(ok, isTrue);
    expect(putCalls, 0);
    expect(completeCalls, 1);
    expect(await origFile.exists(), isFalse);
    expect(await wmFile.exists(), isFalse);

    await tempDir.delete(recursive: true);
  });

  test('SyncWorker.syncAllPending recovers stale uploading records not in flight', () async {
    SharedPreferences.setMockInitialValues({
      'lapro_access_token': 'test-jwt',
      'lapro_refresh_token': 'test-refresh',
    });

    final tempDir = await Directory.systemTemp.createTemp('lapro_stale_test_');
    final origFile = File('${tempDir.path}/orig.jpg')..writeAsBytesSync([1, 2, 3, 4]);
    final wmFile = File('${tempDir.path}/wm.jpg')..writeAsBytesSync([5, 6, 7, 8]);

    final localDb = LocalDatabase();
    final record = OfflinePhotoRecord(
      id: '55555555-5555-4555-8555-555555555501',
      userId: 'u1',
      activityId: 'a1',
      activityName: 'Ubinan',
      activityCode: 'UBINAN-01',
      workerName: 'Andi',
      originalPath: origFile.path,
      watermarkedPath: wmFile.path,
      latitude: -0.82,
      longitude: 120.17,
      gpsAccuracy: 7.5,
      isMockLocation: false,
      capturedAtIso: '2026-12-16T00:00:00Z',
      deviceTimezone: 'WITA',
      deviceIdentifier: 'android-test',
      fileHash: 'd' * 64,
      fileSize: 4,
      status: LocalPhotoStatus.uploading,
    );
    await localDb.upsertPhoto(record);

    final mockHttp = MockClient((req) async {
      if (req.url.path.endsWith('/photos/initiate')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'status': 'initiated',
              'originalUploadUrl': 'http://127.0.0.1:9999/put/orig',
              'watermarkedUploadUrl': 'http://127.0.0.1:9999/put/wm',
            },
          }),
          200,
        );
      }
      if (req.url.path.startsWith('/put/')) {
        return http.Response('ok', 200);
      }
      if (req.url.path.endsWith('/complete')) {
        return http.Response(jsonEncode({'success': true, 'data': {'status': 'uploaded'}}), 200);
      }
      return http.Response('Not found', 404);
    });

    final worker = SyncWorker(
      apiClient: LaproApiClient(tokenStorage: TokenStorage(), httpClient: mockHttp),
      localDb: localDb,
    );

    final syncedCount = await worker.syncAllPending();
    expect(syncedCount, 1);
    final updated = (await localDb.getAllPhotos()).firstWhere((p) => p.id == record.id);
    expect(updated.status, LocalPhotoStatus.uploaded);

    await tempDir.delete(recursive: true);
  });

  test('LaproApiClient retries transient Failed host lookup and formats friendly error if offline', () async {
    SharedPreferences.setMockInitialValues({
      'lapro_access_token': 'test-jwt',
      'lapro_refresh_token': 'test-refresh',
    });

    final tempDir = await Directory.systemTemp.createTemp('lapro_dns_test_');
    final origFile = File('${tempDir.path}/orig.jpg')..writeAsBytesSync([1, 2, 3, 4]);
    final wmFile = File('${tempDir.path}/wm.jpg')..writeAsBytesSync([5, 6, 7, 8]);

    final localDb = LocalDatabase();
    final record = OfflinePhotoRecord(
      id: '66666666-6666-4666-8666-666666666601',
      userId: 'u1',
      activityId: 'a1',
      activityName: 'Ubinan Palawija',
      activityCode: '7208-202612-UPDATING-UBINAN-PALAWIJA-SR-I-2027',
      workerName: 'Hasrudin',
      originalPath: origFile.path,
      watermarkedPath: wmFile.path,
      latitude: 0.02506,
      longitude: 120.07984,
      gpsAccuracy: 72.9,
      isMockLocation: false,
      capturedAtIso: '2026-12-16T02:32:58Z',
      deviceTimezone: 'WITA',
      deviceIdentifier: 'android-test',
      fileHash: 'e' * 64,
      fileSize: 4,
      status: LocalPhotoStatus.queued,
    );
    await localDb.upsertPhoto(record);

    var alwaysOffline = true;
    var attemptCount = 0;
    final mockHttp = MockClient((req) async {
      attemptCount++;
      if (alwaysOffline || attemptCount == 1) {
        throw const SocketException(
          "Failed host lookup: 'lapro7208.vercel.app' (OS Error: No address associated with hostname, errno = 7)",
        );
      }
      return http.Response(
        jsonEncode({
          'success': true,
          'data': {'status': 'already_uploaded'},
        }),
        200,
      );
    });

    final worker = SyncWorker(
      apiClient: LaproApiClient(
        tokenStorage: TokenStorage(),
        httpClient: mockHttp,
        retryBaseDelay: Duration.zero,
      ),
      localDb: localDb,
    );

    // 1. Completely offline -> retries 3x (1 + 2 retries), stores friendly Indonesian message
    final okOffline = await worker.syncSinglePhoto(record.id);
    expect(okOffline, isFalse);
    expect(attemptCount, 3);
    final failedRec = (await localDb.getAllPhotos()).firstWhere((p) => p.id == record.id);
    expect(failedRec.lastError, contains('DNS operator bermasalah'));
    expect(failedRec.lastError, isNot(contains('ClientException')));

    // 2. Intermittent DNS blip (1st fails, 2nd succeeds) -> recovers automatically!
    alwaysOffline = false;
    attemptCount = 0;
    final okRecovered = await worker.syncSinglePhoto(record.id);
    expect(okRecovered, isTrue);
    expect(attemptCount, 2);

    await tempDir.delete(recursive: true);
  });
}
