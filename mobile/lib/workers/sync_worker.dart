import 'dart:async';
import 'dart:io';
import '../core/api_client.dart';
import '../data/local_database.dart';
import '../data/models.dart';

class SyncWorker {
  SyncWorker({
    required this.apiClient,
    required this.localDb,
  });

  final LaproApiClient apiClient;
  final LocalDatabase localDb;

  bool _isRunning = false;
  Timer? _periodicTimer;
  final Set<String> _inFlightPhotoIds = <String>{};

  bool get isRunning => _isRunning;
  bool isPhotoSyncing(String photoId) => _inFlightPhotoIds.contains(photoId);

  void startAutoSync({Duration interval = const Duration(seconds: 30)}) {
    _periodicTimer?.cancel();
    _periodicTimer = Timer.periodic(interval, (_) {
      unawaited(syncAllPending());
    });
    unawaited(syncAllPending());
  }

  void stopAutoSync() {
    _periodicTimer?.cancel();
    _periodicTimer = null;
  }

  Future<int> syncAllPending() async {
    if (_isRunning) return 0;
    _isRunning = true;
    var syncedCount = 0;

    try {
      final all = await localDb.getAllPhotos();
      final pending = all
          .where((p) => p.status != LocalPhotoStatus.uploaded && !_inFlightPhotoIds.contains(p.id))
          .toList();
      for (final item in pending) {
        final ok = await syncSinglePhoto(item.id);
        if (ok) syncedCount++;
      }
    } finally {
      _isRunning = false;
    }

    return syncedCount;
  }

  Future<bool> syncSinglePhoto(String photoId) async {
    if (_inFlightPhotoIds.contains(photoId)) return false;
    _inFlightPhotoIds.add(photoId);

    try {
      final all = await localDb.getAllPhotos();
      final idx = all.indexWhere((p) => p.id == photoId);
      if (idx < 0) return false;
      var record = all[idx];

      if (record.status == LocalPhotoStatus.uploaded) return true;

      final prevError = record.lastError;
      record = record.copyWith(status: LocalPhotoStatus.uploading, clearError: true);
      await localDb.upsertPhoto(record);

      try {
        final initResp = await apiClient.initiatePhotoUpload(record);
        final initStatus = initResp['status'] as String?;

        if (initStatus == 'already_uploaded') {
          await _cleanupLocalFilesAfterServerConfirm(record);
          await localDb.upsertPhoto(
            record.copyWith(
              status: LocalPhotoStatus.uploaded,
              serverConfirmedAtIso: DateTime.now().toUtc().toIso8601String(),
              clearError: true,
            ),
          );
          return true;
        }

        final forceReupload = prevError?.contains('[422]') == true ||
            prevError?.contains('OBJECTS_NOT_FOUND') == true ||
            prevError?.contains('belum diunggah ke object storage') == true;
        final needOrigUpload = forceReupload || initResp['originalUploaded'] != true;
        final needWmUpload = forceReupload || initResp['watermarkedUploaded'] != true;

        final origFile = File(record.originalPath);
        final wmFile = File(record.watermarkedPath);
        if ((needOrigUpload && !await origFile.exists()) ||
            (needWmUpload && !await wmFile.exists())) {
          await localDb.upsertPhoto(
            record.copyWith(
              status: LocalPhotoStatus.failed,
              retryCount: record.retryCount + 1,
              lastError: 'Berkas foto lokal tidak ditemukan sebelum konfirmasi server.',
            ),
          );
          return false;
        }

        final origPutUrl = initResp['originalUploadUrl'] as String;
        final wmPutUrl = initResp['watermarkedUploadUrl'] as String;

        if (needOrigUpload) {
          await apiClient.uploadFileToPresignedUrl(origPutUrl, origFile);
        }
        if (needWmUpload) {
          await apiClient.uploadFileToPresignedUrl(wmPutUrl, wmFile);
        }

        // Constitution 3.3: Hanya boleh hapus file lokal SETELAH /photos/:id/complete sukses 200 OK
        await apiClient.completePhotoUpload(record.id);
        await _cleanupLocalFilesAfterServerConfirm(record);

        await localDb.upsertPhoto(
          record.copyWith(
            status: LocalPhotoStatus.uploaded,
            serverConfirmedAtIso: DateTime.now().toUtc().toIso8601String(),
            clearError: true,
          ),
        );
        return true;
      } catch (e) {
        await localDb.upsertPhoto(
          record.copyWith(
            status: LocalPhotoStatus.retryPending,
            retryCount: record.retryCount + 1,
            lastError: LaproApiClient.formatSyncError(e),
          ),
        );
        return false;
      }
    } finally {
      _inFlightPhotoIds.remove(photoId);
    }
  }

  /// Menghapus berkas foto asli & watermark lokal secara aman HANYA setelah konfirmasi server.
  Future<void> _cleanupLocalFilesAfterServerConfirm(OfflinePhotoRecord record) async {
    for (final p in [record.originalPath, record.watermarkedPath]) {
      try {
        final f = File(p);
        if (await f.exists()) {
          await f.delete();
        }
      } catch (_) {}
    }
  }
}
