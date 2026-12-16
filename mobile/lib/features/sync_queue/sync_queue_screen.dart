// ignore_for_file: deprecated_member_use
import 'package:flutter/material.dart';
import '../../data/local_database.dart';
import '../../data/models.dart';
import '../../workers/sync_worker.dart';

class SyncQueueScreen extends StatefulWidget {
  const SyncQueueScreen({
    super.key,
    required this.localDb,
    required this.syncWorker,
  });

  final LocalDatabase localDb;
  final SyncWorker syncWorker;

  @override
  State<SyncQueueScreen> createState() => _SyncQueueScreenState();
}

class _SyncQueueScreenState extends State<SyncQueueScreen> {
  List<OfflinePhotoRecord> _items = [];
  bool _syncing = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final rows = await widget.localDb.getAllPhotos();
    if (mounted) setState(() => _items = rows);
  }

  Future<void> _syncAll() async {
    setState(() => _syncing = true);
    await widget.syncWorker.syncAllPending();
    await _load();
    if (mounted) setState(() => _syncing = false);
  }

  Future<void> _retryItem(String id) async {
    setState(() => _syncing = true);
    await widget.syncWorker.syncSinglePhoto(id);
    await _load();
    if (mounted) setState(() => _syncing = false);
  }

  Color _statusColor(LocalPhotoStatus s) {
    switch (s) {
      case LocalPhotoStatus.uploaded:
        return const Color(0xFF15803D);
      case LocalPhotoStatus.failed:
        return const Color(0xFFB91C1C);
      case LocalPhotoStatus.retryPending:
        return const Color(0xFFD97706);
      default:
        return const Color(0xFF0066A1);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF6F7F5),
      appBar: AppBar(
        backgroundColor: Colors.white,
        foregroundColor: const Color(0xFF141A17),
        elevation: 0,
        title: const Text('Status Sinkronisasi', style: TextStyle(fontSize: 16)),
        actions: [
          TextButton.icon(
            onPressed: _syncing ? null : _syncAll,
            icon: const Icon(Icons.sync),
            label: Text(_syncing ? 'Menyinkronkan...' : 'Sinkronkan'),
          ),
        ],
      ),
      body: _items.isEmpty
          ? const Center(
              child: Text(
                'Belum ada riwayat pengambilan foto pada perangkat ini.',
                style: TextStyle(fontSize: 13, color: Color(0xFF424A45)),
              ),
            )
          : ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: _items.length,
              separatorBuilder: (_, __) => const SizedBox(height: 10),
              itemBuilder: (_, idx) {
                final item = _items[idx];
                return Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFD4DAD6)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: Text(
                              item.activityCode,
                              style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(
                              color: _statusColor(item.status).withValues(alpha: 0.12),
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              item.status.label,
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                                color: _statusColor(item.status),
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'UUID: ${item.id}',
                        style: const TextStyle(fontSize: 11, color: Color(0xFF424A45)),
                      ),
                      Text(
                        'GPS: ${item.latitude.toStringAsFixed(5)}, ${item.longitude.toStringAsFixed(5)} (±${item.gpsAccuracy.toStringAsFixed(1)}m)',
                        style: const TextStyle(fontSize: 11, color: Color(0xFF424A45)),
                      ),
                      if (item.lastError != null) ...[
                        const SizedBox(height: 6),
                        Text(
                          'Detail kegagalan: ${item.lastError}',
                          style: const TextStyle(fontSize: 11, color: Color(0xFFB91C1C)),
                        ),
                      ],
                      if (item.status != LocalPhotoStatus.uploaded) ...[
                        const SizedBox(height: 8),
                        Align(
                          alignment: Alignment.centerRight,
                          child: OutlinedButton.icon(
                            onPressed: (_syncing || widget.syncWorker.isPhotoSyncing(item.id)) ? null : () => _retryItem(item.id),
                            icon: const Icon(Icons.refresh, size: 16),
                            label: const Text('Coba Ulang'),
                          ),
                        ),
                      ],
                    ],
                  ),
                );
              },
            ),
    );
  }
}
