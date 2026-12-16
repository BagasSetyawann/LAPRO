// ignore_for_file: deprecated_member_use
import 'dart:io';
import 'dart:ui' as ui;
import 'package:crypto/crypto.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path/path.dart' as p;

class WatermarkResult {
  const WatermarkResult({
    required this.originalPath,
    required this.watermarkedPath,
    required this.fileHash,
    required this.fileSize,
  });

  final String originalPath;
  final String watermarkedPath;
  final String fileHash;
  final int fileSize;
}

class WatermarkService {
  static const MethodChannel _mediaChannel = MethodChannel('lapro/media');

  static Future<Directory> _resolvePhotosDir() async {
    try {
      final persistentPath = await _mediaChannel.invokeMethod<String>('getPhotosDir');
      if (persistentPath != null && persistentPath.isNotEmpty) {
        final dir = Directory(persistentPath);
        if (!await dir.exists()) {
          await dir.create(recursive: true);
        }
        return dir;
      }
    } catch (_) {}

    final fallbackDir = Directory(p.join(Directory.systemTemp.path, 'lapro_photos'));
    if (!await fallbackDir.exists()) {
      await fallbackDir.create(recursive: true);
    }
    return fallbackDir;
  }
  /// Menghasilkan salinan foto ber-watermark secara non-destruktif tanpa mengubah berkas asli.
  static Future<WatermarkResult> processCapturedPhoto({
    required File capturedFile,
    required String photoId,
    required String activityName,
    required String workerName,
    required DateTime capturedAt,
    required String timezone,
    required double latitude,
    required double longitude,
    required double gpsAccuracy,
  }) async {
    final docsDir = await _resolvePhotosDir();

    final originalDest = File(p.join(docsDir.path, '${photoId}_original.jpg'));
    await capturedFile.copy(originalDest.path);

    final origBytes = await originalDest.readAsBytes();
    final fileHash = sha256.convert(origBytes).toString();

    final codec = await ui.instantiateImageCodec(
      origBytes,
      targetWidth: 1600,
    );
    final frame = await codec.getNextFrame();
    final srcImage = frame.image;
    final width = srcImage.width.toDouble();
    final height = srcImage.height.toDouble();

    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder);
    canvas.drawImage(srcImage, Offset.zero, Paint());

    final boxHeight = (height * 0.22).clamp(150.0, 260.0);
    final boxTop = height - boxHeight;
    canvas.drawRect(
      Rect.fromLTWH(0, boxTop, width, boxHeight),
      Paint()..color = const Color(0xCC101613),
    );
    canvas.drawRect(
      Rect.fromLTWH(18, boxTop + 14, 6, boxHeight - 28),
      Paint()..color = const Color(0xFF0066A1),
    );

    final lines = [
      'LAPRO | BPS — DOKUMENTASI KEGIATAN',
      'Kegiatan : $activityName',
      'Petugas  : $workerName',
      'Waktu    : ${capturedAt.toLocal().toString().substring(0, 19)} ($timezone)',
      'GPS      : ${latitude.toStringAsFixed(6)}, ${longitude.toStringAsFixed(6)} (±${gpsAccuracy.toStringAsFixed(1)} m)',
    ];

    final fontSize = (width * 0.019).clamp(13.0, 24.0);
    var currentY = boxTop + 14;
    for (var i = 0; i < lines.length; i++) {
      final tp = TextPainter(
        text: TextSpan(
          text: lines[i],
          style: TextStyle(
            color: i == 0 ? const Color(0xFFFFFFFF) : const Color(0xFFE5ECE8),
            fontSize: i == 0 ? fontSize * 1.08 : fontSize,
            fontWeight: i == 0 ? FontWeight.bold : FontWeight.w500,
          ),
        ),
        textDirection: TextDirection.ltr,
        maxLines: 1,
        ellipsis: '...',
      )..layout(maxWidth: width - 52);

      tp.paint(canvas, Offset(36, currentY));
      currentY += tp.height + 4;
    }

    final picture = recorder.endRecording();
    final outImage = await picture.toImage(srcImage.width, srcImage.height);
    final byteData = await outImage.toByteData(format: ui.ImageByteFormat.png);

    String finalWmPath;
    if (byteData != null) {
      final tmpPng = File(p.join(docsDir.path, '${photoId}_watermarked_tmp.png'));
      await tmpPng.writeAsBytes(byteData.buffer.asUint8List());
      final wmJpg = File(p.join(docsDir.path, '${photoId}_watermarked.jpg'));

      var compressedToJpg = false;
      try {
        final ok = await _mediaChannel.invokeMethod<bool>('compressToJpeg', {
          'inputPath': tmpPng.path,
          'outputPath': wmJpg.path,
          'quality': 82,
        });
        compressedToJpg = ok == true && await wmJpg.exists() && await wmJpg.length() > 0;
      } catch (_) {
        compressedToJpg = false;
      }

      if (compressedToJpg) {
        try {
          if (await tmpPng.exists()) await tmpPng.delete();
        } catch (_) {}
        finalWmPath = wmJpg.path;
      } else {
        final wmPng = File(p.join(docsDir.path, '${photoId}_watermarked.png'));
        if (await wmPng.exists()) await wmPng.delete();
        await tmpPng.rename(wmPng.path);
        finalWmPath = wmPng.path;
      }
    } else {
      final wmFallback = File(p.join(docsDir.path, '${photoId}_watermarked.jpg'));
      await originalDest.copy(wmFallback.path);
      finalWmPath = wmFallback.path;
    }

    return WatermarkResult(
      originalPath: originalDest.path,
      watermarkedPath: finalWmPath,
      fileHash: fileHash,
      fileSize: origBytes.length,
    );
  }
}
