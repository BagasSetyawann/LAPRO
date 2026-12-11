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
    expect(find.text('Verifikasi Google Token'), findsOneWidget);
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
}
