// ignore_for_file: deprecated_member_use
import 'dart:io';
import 'dart:ui' as ui;
import 'package:crypto/crypto.dart';
import 'package:flutter/material.dart';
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
    final docsDir = Directory(p.join(Directory.systemTemp.path, 'lapro_photos'));
    if (!await docsDir.exists()) {
      await docsDir.create(recursive: true);
    }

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

    final wmDest = File(p.join(docsDir.path, '${photoId}_watermarked.png'));
    if (byteData != null) {
      await wmDest.writeAsBytes(byteData.buffer.asUint8List());
    } else {
      await originalDest.copy(wmDest.path);
    }

    return WatermarkResult(
      originalPath: originalDest.path,
      watermarkedPath: wmDest.path,
      fileHash: fileHash,
      fileSize: origBytes.length,
    );
  }
}
