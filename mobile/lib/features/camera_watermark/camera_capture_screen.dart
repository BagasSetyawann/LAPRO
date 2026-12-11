// ignore_for_file: deprecated_member_use
import 'dart:async';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:image_picker/image_picker.dart';
import 'package:uuid/uuid.dart';
import '../../core/constants.dart';
import '../../data/local_database.dart';
import '../../data/models.dart';
import '../../workers/sync_worker.dart';
import 'watermark_service.dart';

class CameraCaptureScreen extends StatefulWidget {
  const CameraCaptureScreen({
    super.key,
    required this.activity,
    required this.user,
    required this.localDb,
    required this.syncWorker,
  });

  final ActivityModel activity;
  final LaproUser user;
  final LocalDatabase localDb;
  final SyncWorker syncWorker;

  @override
  State<CameraCaptureScreen> createState() => _CameraCaptureScreenState();
}

class _CameraCaptureScreenState extends State<CameraCaptureScreen> {
  final _picker = ImagePicker();
  final _uuid = const Uuid();

  bool _busy = false;
  String? _statusMessage;
  String? _error;

  String? _photoId;
  Position? _position;
  DateTime? _capturedAt;
  WatermarkResult? _processed;
  bool _showWatermarkedPreview = true;

  Future<void> _captureFromInternalCamera() async {
    setState(() {
      _busy = true;
      _error = null;
      _statusMessage = 'Mengambil koordinat GPS & membuka kamera internal...';
    });

    try {
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) {
        perm = await Geolocator.requestPermission();
      }
      if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
        setState(() {
          _error = 'Izin lokasi diperlukan sebelum mengambil foto kegiatan.';
          _busy = false;
        });
        return;
      }

      // Hanya kamera internal (dilarang menggunakan galeri sesuai Constitution 3.4)
      final xFile = await _picker.pickImage(
        source: ImageSource.camera,
        imageQuality: 85,
        maxWidth: 1920,
      );

      if (xFile == null) {
        setState(() {
          _busy = false;
          _statusMessage = null;
        });
        return;
      }

      setState(() => _statusMessage = 'Membaca koordinat GPS dan merender watermark...');

      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 15),
        ),
      );

      final now = DateTime.now();
      final photoId = _uuid.v4();
      final tz = now.timeZoneName;

      final processed = await WatermarkService.processCapturedPhoto(
        capturedFile: File(xFile.path),
        photoId: photoId,
        activityName: widget.activity.name,
        workerName: widget.user.name,
        capturedAt: now,
        timezone: tz,
        latitude: position.latitude,
        longitude: position.longitude,
        gpsAccuracy: position.accuracy,
      );

      if (!mounted) return;
      setState(() {
        _photoId = photoId;
        _position = position;
        _capturedAt = now;
        _processed = processed;
        _busy = false;
        _statusMessage = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = 'Gagal memproses kamera/GPS: $e';
        _busy = false;
        _statusMessage = null;
      });
    }
  }

  Future<void> _saveToOfflineQueue() async {
    if (_photoId == null || _position == null || _capturedAt == null || _processed == null) {
      return;
    }

    setState(() => _busy = true);
    final record = OfflinePhotoRecord(
      id: _photoId!,
      userId: widget.user.id,
      activityId: widget.activity.id,
      activityName: widget.activity.name,
      activityCode: widget.activity.activityCode,
      workerName: widget.user.name,
      originalPath: _processed!.originalPath,
      watermarkedPath: _processed!.watermarkedPath,
      latitude: _position!.latitude,
      longitude: _position!.longitude,
      gpsAccuracy: _position!.accuracy,
      isMockLocation: _position!.isMocked,
      capturedAtIso: _capturedAt!.toUtc().toIso8601String(),
      deviceTimezone: _capturedAt!.timeZoneName,
      deviceIdentifier: 'android-${widget.user.mitraId ?? widget.user.id.substring(0, 8)}',
      fileHash: _processed!.fileHash,
      fileSize: _processed!.fileSize,
      status: LocalPhotoStatus.queued,
    );

    await widget.localDb.upsertPhoto(record);
    // Mulai percobaan sinkronisasi otomatis di background tanpa menghalangi petugas
    unawaited(widget.syncWorker.syncSinglePhoto(record.id));

    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Dokumentasi tersimpan ke antrean offline dan mulai disinkronkan.'),
      ),
    );
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final accuracy = _position?.accuracy ?? 0;
    final hasAccuracyWarning = _position != null && accuracy > LaproConstants.gpsAccuracyWarningMeters;

    return Scaffold(
      backgroundColor: const Color(0xFFF6F7F5),
      appBar: AppBar(
        backgroundColor: Colors.white,
        foregroundColor: const Color(0xFF141A17),
        elevation: 0,
        title: Text(widget.activity.activityCode, style: const TextStyle(fontSize: 16)),
      ),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              widget.activity.name,
              style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 15),
            ),
            const SizedBox(height: 4),
            const Text(
              'Hanya kamera internal yang diizinkan (foto galeri dinonaktifkan).',
              style: TextStyle(fontSize: 12, color: Color(0xFF424A45)),
            ),
            const SizedBox(height: 16),
            if (_error != null)
              Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: const Color(0xFFFEE2E2),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: const Color(0xFFEF4444)),
                ),
                child: Text(_error!, style: const TextStyle(color: Color(0xFF7F1D1D), fontSize: 12)),
              ),
            if (hasAccuracyWarning)
              Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: const Color(0xFFFEF3C7),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: const Color(0xFFF59E0B)),
                ),
                child: Text(
                  'Peringatan Akurasi GPS: ±${accuracy.toStringAsFixed(1)} m (>30 m). Anda tetap dapat menyimpan dokumentasi dan flag ini akan dicatat.',
                  style: const TextStyle(color: Color(0xFF92400E), fontSize: 12),
                ),
              ),
            Expanded(
              child: _busy
                  ? Center(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const CircularProgressIndicator(),
                          const SizedBox(height: 12),
                          Text(_statusMessage ?? 'Memproses...', style: const TextStyle(fontSize: 13)),
                        ],
                      ),
                    )
                  : _processed == null
                      ? Container(
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: const Color(0xFFD4DAD6)),
                          ),
                          alignment: Alignment.center,
                          padding: const EdgeInsets.all(24),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(Icons.camera_enhance_outlined, size: 52, color: Color(0xFF0066A1)),
                              const SizedBox(height: 12),
                              const Text(
                                'Siap Mengambil Dokumentasi',
                                style: TextStyle(fontWeight: FontWeight.w600, fontSize: 15),
                              ),
                              const SizedBox(height: 6),
                              const Text(
                                'Koordinat GPS, waktu, hash SHA-256, dan watermark disisipkan ke salinan terpisah.',
                                textAlign: TextAlign.center,
                                style: TextStyle(fontSize: 12, color: Color(0xFF424A45)),
                              ),
                              const SizedBox(height: 16),
                              ElevatedButton.icon(
                                onPressed: _captureFromInternalCamera,
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: const Color(0xFF0066A1),
                                  foregroundColor: Colors.white,
                                ),
                                icon: const Icon(Icons.camera_alt),
                                label: const Text('Buka Kamera Internal'),
                              ),
                            ],
                          ),
                        )
                      : Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            SegmentedButton<bool>(
                              segments: const [
                                ButtonSegment(value: true, label: Text('Pratinjau Watermark')),
                                ButtonSegment(value: false, label: Text('Foto Asli')),
                              ],
                              selected: {_showWatermarkedPreview},
                              onSelectionChanged: (sel) {
                                setState(() => _showWatermarkedPreview = sel.first);
                              },
                            ),
                            const SizedBox(height: 10),
                            Expanded(
                              child: ClipRRect(
                                borderRadius: BorderRadius.circular(12),
                                child: Image.file(
                                  File(
                                    _showWatermarkedPreview
                                        ? _processed!.watermarkedPath
                                        : _processed!.originalPath,
                                  ),
                                  fit: BoxFit.contain,
                                ),
                              ),
                            ),
                            const SizedBox(height: 10),
                            Text(
                              'GPS: ${_position!.latitude.toStringAsFixed(5)}, ${_position!.longitude.toStringAsFixed(5)} (±${accuracy.toStringAsFixed(1)}m)',
                              style: const TextStyle(fontSize: 11, color: Color(0xFF424A45)),
                            ),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                Expanded(
                                  child: OutlinedButton(
                                    onPressed: _captureFromInternalCamera,
                                    child: const Text('Foto Ulang'),
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: ElevatedButton(
                                    onPressed: _saveToOfflineQueue,
                                    style: ElevatedButton.styleFrom(
                                      backgroundColor: const Color(0xFF0066A1),
                                      foregroundColor: Colors.white,
                                    ),
                                    child: const Text('Simpan & Sinkron'),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
            ),
          ],
        ),
      ),
    );
  }
}
