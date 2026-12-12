// ignore_for_file: deprecated_member_use
import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../data/local_database.dart';
import '../../data/models.dart';
import '../../workers/sync_worker.dart';
import '../camera_watermark/camera_capture_screen.dart';
import '../honorarium/honorarium_screen.dart';
import '../sync_queue/sync_queue_screen.dart';

class ActivitiesScreen extends StatefulWidget {
  const ActivitiesScreen({
    super.key,
    required this.user,
    required this.apiClient,
    required this.localDb,
    required this.syncWorker,
    required this.onLoggedOut,
  });

  final LaproUser user;
  final LaproApiClient apiClient;
  final LocalDatabase localDb;
  final SyncWorker syncWorker;
  final VoidCallback onLoggedOut;

  @override
  State<ActivitiesScreen> createState() => _ActivitiesScreenState();
}

class _ActivitiesScreenState extends State<ActivitiesScreen> {
  int _currentTab = 0;
  List<ActivityModel> _activities = [];
  int _pendingCount = 0;
  bool _loading = true;
  bool _offlineNotice = false;

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() => _loading = true);
    final cached = await widget.localDb.getCachedActivities();
    final pending = await widget.localDb.getPendingSyncPhotos();
    if (mounted) {
      setState(() {
        _activities = cached;
        _pendingCount = pending.length;
      });
    }

    try {
      final remote = await widget.apiClient.fetchAssignedActivities();
      await widget.localDb.cacheActivities(remote);
      if (mounted) {
        setState(() {
          _activities = remote;
          _offlineNotice = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() => _offlineNotice = true);
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openCapture(ActivityModel activity) async {
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => CameraCaptureScreen(
          activity: activity,
          user: widget.user,
          localDb: widget.localDb,
          syncWorker: widget.syncWorker,
        ),
      ),
    );
    await _loadData();
  }

  Future<void> _openSyncQueue() async {
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => SyncQueueScreen(
          localDb: widget.localDb,
          syncWorker: widget.syncWorker,
        ),
      ),
    );
    await _loadData();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF6F7F5),
      appBar: AppBar(
        backgroundColor: Colors.white,
        foregroundColor: const Color(0xFF141A17),
        elevation: 0,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              _currentTab == 0 ? 'Penugasan Lapangan' : 'Honorarium Bulanan',
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
            ),
            Text(
              '${widget.user.name} · Satker ${widget.user.satkerCode}',
              style: const TextStyle(fontSize: 11, color: Color(0xFF424A45)),
            ),
          ],
        ),
        actions: [
          IconButton(
            onPressed: _openSyncQueue,
            tooltip: 'Antrean Sinkronisasi',
            icon: Badge(
              isLabelVisible: _pendingCount > 0,
              label: Text('$_pendingCount'),
              child: const Icon(Icons.cloud_upload_outlined),
            ),
          ),
          IconButton(
            onPressed: () async {
              await widget.apiClient.logout();
              widget.onLoggedOut();
            },
            tooltip: 'Keluar',
            icon: const Icon(Icons.logout),
          ),
        ],
      ),
      body: IndexedStack(
        index: _currentTab,
        children: [
          RefreshIndicator(
            onRefresh: _loadData,
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                if (_offlineNotice)
                  Container(
                    margin: const EdgeInsets.only(bottom: 12),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: const Color(0xFFFEF3C7),
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: const Color(0xFFF59E0B)),
                    ),
                    child: const Text(
                      'Mode Offline Aktif: Menampilkan penugasan tersimpan lokal. Foto tetap bisa diambil dan masuk antrean.',
                      style: TextStyle(fontSize: 12, color: Color(0xFF92400E)),
                    ),
                  ),
                if (_loading && _activities.isEmpty)
                  const Padding(
                    padding: EdgeInsets.all(24),
                    child: Center(child: CircularProgressIndicator()),
                  )
                else if (_activities.isEmpty)
                  Container(
                    padding: const EdgeInsets.all(24),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFFD4DAD6)),
                    ),
                    child: const Text(
                      'Belum ada kegiatan aktif yang ditugaskan kepada Anda.',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 13, color: Color(0xFF424A45)),
                    ),
                  )
                else
                  ..._activities.map(
                    (act) => Container(
                      margin: const EdgeInsets.only(bottom: 12),
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: const Color(0xFFD4DAD6)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                act.activityCode,
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.bold,
                                  color: Color(0xFF0066A1),
                                ),
                              ),
                              Chip(
                                label: Text(act.status, style: const TextStyle(fontSize: 11)),
                                visualDensity: VisualDensity.compact,
                              ),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(
                            act.name,
                            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                          ),
                          if (act.description != null) ...[
                            const SizedBox(height: 4),
                            Text(
                              act.description!,
                              style: const TextStyle(fontSize: 12, color: Color(0xFF424A45)),
                            ),
                          ],
                          const SizedBox(height: 8),
                          Text(
                            'Periode: ${act.startDate} s.d. ${act.endDate} · Foto saya: ${act.myPhotoCount}',
                            style: const TextStyle(fontSize: 11, color: Color(0xFF424A45)),
                          ),
                          const SizedBox(height: 12),
                          ElevatedButton.icon(
                            onPressed: act.status == 'active' ? () => _openCapture(act) : null,
                            style: ElevatedButton.styleFrom(
                              backgroundColor: const Color(0xFF0066A1),
                              foregroundColor: Colors.white,
                              minimumSize: const Size.fromHeight(42),
                            ),
                            icon: const Icon(Icons.camera_alt_outlined, size: 18),
                            label: const Text('Ambil Foto (Kamera Internal)'),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
          HonorariumScreen(
            user: widget.user,
            apiClient: widget.apiClient,
          ),
        ],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _currentTab,
        onDestinationSelected: (idx) => setState(() => _currentTab = idx),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.assignment_outlined),
            selectedIcon: Icon(Icons.assignment),
            label: 'Penugasan',
          ),
          NavigationDestination(
            icon: Icon(Icons.account_balance_wallet_outlined),
            selectedIcon: Icon(Icons.account_balance_wallet),
            label: 'Honorarium',
          ),
        ],
      ),
    );
  }
}
