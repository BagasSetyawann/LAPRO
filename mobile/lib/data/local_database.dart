import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import 'models.dart';

/// Repositori penyimpanan lokal offline-first untuk kegiatan & antrean foto.
class LocalDatabase {
  static const String _keyActivities = 'lapro_cached_activities';
  static const String _keyPhotoQueue = 'lapro_offline_photos';

  Future<void> cacheActivities(List<ActivityModel> activities) async {
    final prefs = await SharedPreferences.getInstance();
    final encoded = jsonEncode(activities.map((a) => a.toJson()).toList());
    await prefs.setString(_keyActivities, encoded);
  }

  Future<List<ActivityModel>> getCachedActivities() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_keyActivities);
    if (raw == null || raw.isEmpty) return [];
    final list = jsonDecode(raw) as List<dynamic>;
    return list
        .map((e) => ActivityModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<List<OfflinePhotoRecord>> getAllPhotos() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_keyPhotoQueue);
    if (raw == null || raw.isEmpty) return [];
    final list = jsonDecode(raw) as List<dynamic>;
    return list
        .map((e) => OfflinePhotoRecord.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> upsertPhoto(OfflinePhotoRecord record) async {
    final all = await getAllPhotos();
    final idx = all.indexWhere((p) => p.id == record.id);
    if (idx >= 0) {
      all[idx] = record;
    } else {
      all.insert(0, record);
    }
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_keyPhotoQueue, jsonEncode(all.map((p) => p.toJson()).toList()));
  }

  Future<List<OfflinePhotoRecord>> getPendingSyncPhotos() async {
    final all = await getAllPhotos();
    return all
        .where((p) =>
            p.status == LocalPhotoStatus.localSaved ||
            p.status == LocalPhotoStatus.queued ||
            p.status == LocalPhotoStatus.retryPending ||
            p.status == LocalPhotoStatus.failed)
        .toList();
  }
}
