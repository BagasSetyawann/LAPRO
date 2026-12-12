enum LocalPhotoStatus {
  localSaved('local_saved', 'Tersimpan Lokal'),
  queued('queued', 'Menunggu Antrean'),
  uploading('uploading', 'Mengunggah'),
  uploaded('uploaded', 'Terkonfirmasi Server'),
  retryPending('retry_pending', 'Menunggu Ulang'),
  failed('failed', 'Gagal Upload');

  const LocalPhotoStatus(this.code, this.label);
  final String code;
  final String label;

  static LocalPhotoStatus fromCode(String code) {
    return LocalPhotoStatus.values.firstWhere(
      (e) => e.code == code,
      orElse: () => LocalPhotoStatus.queued,
    );
  }
}

class LaproUser {
  const LaproUser({
    required this.id,
    required this.googleEmail,
    required this.name,
    required this.role,
    required this.satkerCode,
    required this.satkerName,
    this.mitraId,
  });

  final String id;
  final String googleEmail;
  final String name;
  final String role;
  final String satkerCode;
  final String satkerName;
  final String? mitraId;

  factory LaproUser.fromJson(Map<String, dynamic> json) {
    return LaproUser(
      id: json['id'] as String,
      googleEmail: json['googleEmail'] as String,
      name: json['name'] as String,
      role: json['role'] as String,
      satkerCode: json['satkerCode'] as String,
      satkerName: (json['satkerName'] as String?) ?? 'BPS Satker ${json['satkerCode']}',
      mitraId: json['mitraId'] as String?,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'googleEmail': googleEmail,
        'name': name,
        'role': role,
        'satkerCode': satkerCode,
        'satkerName': satkerName,
        'mitraId': mitraId,
      };
}

class ActivityModel {
  const ActivityModel({
    required this.id,
    required this.activityCode,
    required this.name,
    this.description,
    required this.startDate,
    required this.endDate,
    required this.status,
    required this.myPhotoCount,
  });

  final String id;
  final String activityCode;
  final String name;
  final String? description;
  final String startDate;
  final String endDate;
  final String status;
  final int myPhotoCount;

  factory ActivityModel.fromJson(Map<String, dynamic> json) {
    return ActivityModel(
      id: json['id'] as String,
      activityCode: json['activityCode'] as String,
      name: json['name'] as String,
      description: json['description'] as String?,
      startDate: json['startDate'] as String,
      endDate: json['endDate'] as String,
      status: json['status'] as String,
      myPhotoCount: (json['myPhotoCount'] as num?)?.toInt() ?? 0,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'activityCode': activityCode,
        'name': name,
        'description': description,
        'startDate': startDate,
        'endDate': endDate,
        'status': status,
        'myPhotoCount': myPhotoCount,
      };
}

class OfflinePhotoRecord {
  const OfflinePhotoRecord({
    required this.id,
    required this.userId,
    required this.activityId,
    required this.activityName,
    required this.activityCode,
    required this.workerName,
    required this.originalPath,
    required this.watermarkedPath,
    required this.latitude,
    required this.longitude,
    required this.gpsAccuracy,
    required this.isMockLocation,
    required this.capturedAtIso,
    required this.deviceTimezone,
    required this.deviceIdentifier,
    required this.fileHash,
    required this.fileSize,
    required this.status,
    this.retryCount = 0,
    this.lastError,
    this.serverConfirmedAtIso,
  });

  final String id;
  final String userId;
  final String activityId;
  final String activityName;
  final String activityCode;
  final String workerName;
  final String originalPath;
  final String watermarkedPath;
  final double latitude;
  final double longitude;
  final double gpsAccuracy;
  final bool isMockLocation;
  final String capturedAtIso;
  final String deviceTimezone;
  final String deviceIdentifier;
  final String fileHash;
  final int fileSize;
  final LocalPhotoStatus status;
  final int retryCount;
  final String? lastError;
  final String? serverConfirmedAtIso;

  OfflinePhotoRecord copyWith({
    LocalPhotoStatus? status,
    int? retryCount,
    String? lastError,
    bool clearError = false,
    String? serverConfirmedAtIso,
  }) {
    return OfflinePhotoRecord(
      id: id,
      userId: userId,
      activityId: activityId,
      activityName: activityName,
      activityCode: activityCode,
      workerName: workerName,
      originalPath: originalPath,
      watermarkedPath: watermarkedPath,
      latitude: latitude,
      longitude: longitude,
      gpsAccuracy: gpsAccuracy,
      isMockLocation: isMockLocation,
      capturedAtIso: capturedAtIso,
      deviceTimezone: deviceTimezone,
      deviceIdentifier: deviceIdentifier,
      fileHash: fileHash,
      fileSize: fileSize,
      status: status ?? this.status,
      retryCount: retryCount ?? this.retryCount,
      lastError: clearError ? null : (lastError ?? this.lastError),
      serverConfirmedAtIso: serverConfirmedAtIso ?? this.serverConfirmedAtIso,
    );
  }

  factory OfflinePhotoRecord.fromJson(Map<String, dynamic> json) {
    return OfflinePhotoRecord(
      id: json['id'] as String,
      userId: json['userId'] as String,
      activityId: json['activityId'] as String,
      activityName: json['activityName'] as String,
      activityCode: json['activityCode'] as String,
      workerName: json['workerName'] as String,
      originalPath: json['originalPath'] as String,
      watermarkedPath: json['watermarkedPath'] as String,
      latitude: (json['latitude'] as num).toDouble(),
      longitude: (json['longitude'] as num).toDouble(),
      gpsAccuracy: (json['gpsAccuracy'] as num).toDouble(),
      isMockLocation: (json['isMockLocation'] as bool?) ?? false,
      capturedAtIso: json['capturedAtIso'] as String,
      deviceTimezone: json['deviceTimezone'] as String,
      deviceIdentifier: json['deviceIdentifier'] as String,
      fileHash: json['fileHash'] as String,
      fileSize: (json['fileSize'] as num).toInt(),
      status: LocalPhotoStatus.fromCode(json['status'] as String),
      retryCount: (json['retryCount'] as num?)?.toInt() ?? 0,
      lastError: json['lastError'] as String?,
      serverConfirmedAtIso: json['serverConfirmedAtIso'] as String?,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'userId': userId,
        'activityId': activityId,
        'activityName': activityName,
        'activityCode': activityCode,
        'workerName': workerName,
        'originalPath': originalPath,
        'watermarkedPath': watermarkedPath,
        'latitude': latitude,
        'longitude': longitude,
        'gpsAccuracy': gpsAccuracy,
        'isMockLocation': isMockLocation,
        'capturedAtIso': capturedAtIso,
        'deviceTimezone': deviceTimezone,
        'deviceIdentifier': deviceIdentifier,
        'fileHash': fileHash,
        'fileSize': fileSize,
        'status': status.code,
        'retryCount': retryCount,
        'lastError': lastError,
        'serverConfirmedAtIso': serverConfirmedAtIso,
      };
}

String formatIdr(num value) {
  final rounded = value.round();
  final isNeg = rounded < 0;
  final digits = rounded.abs().toString();
  final buf = StringBuffer();
  for (var i = 0; i < digits.length; i++) {
    final posFromRight = digits.length - i;
    if (i > 0 && posFromRight % 3 == 0) {
      buf.write('.');
    }
    buf.write(digits[i]);
  }
  return '${isNeg ? '-Rp ' : 'Rp '}${buf.toString()}';
}

class HonorariumActivityModel {
  const HonorariumActivityModel({
    required this.name,
    required this.volume,
    required this.nominal,
    required this.honorPerActivity,
  });

  final String name;
  final double volume;
  final double nominal;
  final double honorPerActivity;

  factory HonorariumActivityModel.fromJson(Map<String, dynamic> json) {
    return HonorariumActivityModel(
      name: json['name'] as String,
      volume: (json['volume'] as num).toDouble(),
      nominal: (json['nominal'] as num).toDouble(),
      honorPerActivity: (json['honorPerActivity'] as num).toDouble(),
    );
  }
}

class WorkerHonorariumModel {
  const WorkerHonorariumModel({
    required this.month,
    required this.year,
    required this.monthlyLimit,
    required this.availableMonths,
    required this.matched,
    this.locked = false,
    this.lockReason,
    this.previousMonth,
    this.missingPreviousActivities = const [],
    this.sheetError,
    this.nama,
    required this.totalHonor,
    required this.totalKegiatan,
    required this.status,
    required this.remainingQuota,
    required this.excessAmount,
    required this.activities,
  });

  final String? month;
  final int year;
  final int monthlyLimit;
  final List<String> availableMonths;
  final bool matched;
  final bool locked;
  final String? lockReason;
  final String? previousMonth;
  final List<ActivityModel> missingPreviousActivities;
  final String? sheetError;
  final String? nama;
  final double totalHonor;
  final int totalKegiatan;
  final String status;
  final double remainingQuota;
  final double excessAmount;
  final List<HonorariumActivityModel> activities;

  factory WorkerHonorariumModel.fromJson(Map<String, dynamic> json) {
    final record = json['record'] as Map<String, dynamic>?;
    final rawMonths = (json['availableMonths'] as List<dynamic>? ?? [])
        .map((e) => e.toString())
        .toList();
    final rawActivities =
        (record?['activities'] as List<dynamic>? ?? [])
            .map((e) => HonorariumActivityModel.fromJson(e as Map<String, dynamic>))
            .toList();
    final rawMissingPrev =
        (json['missingPreviousActivities'] as List<dynamic>? ?? [])
            .map((e) => ActivityModel.fromJson(e as Map<String, dynamic>))
            .toList();

    return WorkerHonorariumModel(
      month: json['month'] as String?,
      year: (json['year'] as num?)?.toInt() ?? 2026,
      monthlyLimit: (json['monthlyLimit'] as num?)?.toInt() ?? 3108000,
      availableMonths: rawMonths,
      matched: (json['matched'] as bool?) ?? false,
      locked: (json['locked'] as bool?) ?? false,
      lockReason: json['lockReason'] as String?,
      previousMonth: json['previousMonth'] as String?,
      missingPreviousActivities: rawMissingPrev,
      sheetError: json['sheetError'] as String?,
      nama: record?['nama'] as String?,
      totalHonor: (record?['totalHonor'] as num?)?.toDouble() ?? 0,
      totalKegiatan: (record?['totalKegiatan'] as num?)?.toInt() ?? 0,
      status: (record?['status'] as String?) ?? 'AMAN',
      remainingQuota: (record?['remainingQuota'] as num?)?.toDouble() ?? 0,
      excessAmount: (record?['excessAmount'] as num?)?.toDouble() ?? 0,
      activities: rawActivities,
    );
  }
}

class WorkerComplianceModel {
  const WorkerComplianceModel({
    required this.currentMonth,
    required this.previousMonth,
    required this.missingCurrentMonthCount,
    required this.missingCurrentActivities,
    required this.missingPreviousCount,
    required this.missingPreviousActivities,
    required this.honorariumLocked,
  });

  final String currentMonth;
  final String previousMonth;
  final int missingCurrentMonthCount;
  final List<ActivityModel> missingCurrentActivities;
  final int missingPreviousCount;
  final List<ActivityModel> missingPreviousActivities;
  final bool honorariumLocked;

  factory WorkerComplianceModel.fromJson(Map<String, dynamic> json) {
    final curMissing = (json['missingCurrentActivities'] as List<dynamic>? ?? [])
        .map((e) => ActivityModel.fromJson(e as Map<String, dynamic>))
        .toList();
    final prevMissing = (json['missingPreviousActivities'] as List<dynamic>? ?? [])
        .map((e) => ActivityModel.fromJson(e as Map<String, dynamic>))
        .toList();

    return WorkerComplianceModel(
      currentMonth: (json['currentMonth'] as String?) ?? '',
      previousMonth: (json['previousMonth'] as String?) ?? '',
      missingCurrentMonthCount:
          (json['missingCurrentMonthCount'] as num?)?.toInt() ?? curMissing.length,
      missingCurrentActivities: curMissing,
      missingPreviousCount:
          (json['missingPreviousCount'] as num?)?.toInt() ?? prevMissing.length,
      missingPreviousActivities: prevMissing,
      honorariumLocked: (json['honorariumLocked'] as bool?) ?? false,
    );
  }
}

