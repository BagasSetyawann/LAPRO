// ignore_for_file: deprecated_member_use
import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../data/models.dart';

class HonorariumScreen extends StatefulWidget {
  const HonorariumScreen({
    super.key,
    required this.user,
    required this.apiClient,
    this.onOpenCatchUpCapture,
    this.refreshSignal = 0,
  });

  final LaproUser user;
  final LaproApiClient apiClient;
  final Future<void> Function(ActivityModel activity)? onOpenCatchUpCapture;
  final int refreshSignal;

  @override
  State<HonorariumScreen> createState() => _HonorariumScreenState();
}

class _HonorariumScreenState extends State<HonorariumScreen> {
  WorkerHonorariumModel? _data;
  String? _selectedMonth;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadHonorarium();
  }

  @override
  void didUpdateWidget(covariant HonorariumScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.refreshSignal != widget.refreshSignal) {
      _loadHonorarium(month: _selectedMonth, refresh: true);
    }
  }

  Future<void> _loadHonorarium({String? month, bool refresh = false}) async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final result = await widget.apiClient.fetchMyHonorarium(
        month: month ?? _selectedMonth,
        refresh: refresh,
      );
      if (!mounted) return;
      setState(() {
        _data = result;
        _selectedMonth = result.month ?? _selectedMonth;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString().replaceFirst(RegExp(r'^\[\d+\]\s*'), '');
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _formatVolume(double v) {
    if (v == v.roundToDouble()) return v.toInt().toString();
    return v.toString();
  }

  @override
  Widget build(BuildContext context) {
    final data = _data;
    final months = data?.availableMonths ?? const <String>[];
    final activeMonth = _selectedMonth ?? data?.month;

    return RefreshIndicator(
      onRefresh: () => _loadHonorarium(month: activeMonth, refresh: true),
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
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
                  children: [
                    const Icon(Icons.verified_user_outlined, size: 18, color: Color(0xFF0066A1)),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Data Pribadi: ${widget.user.name}',
                        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                      ),
                    ),
                    IconButton(
                      onPressed: _loading
                          ? null
                          : () => _loadHonorarium(month: activeMonth, refresh: true),
                      tooltip: 'Muat ulang sheet',
                      icon: const Icon(Icons.refresh, size: 20),
                    ),
                  ],
                ),
                Text(
                  'Email tertaut: ${widget.user.googleEmail}',
                  style: const TextStyle(fontSize: 11, color: Color(0xFF424A45)),
                ),
                const SizedBox(height: 4),
                const Text(
                  'Privasi terjaga: hanya menampilkan rincian honor milik Anda hingga bulan berjalan.',
                  style: TextStyle(fontSize: 11, color: Color(0xFF424A45)),
                ),
              ],
            ),
          ),
          if (months.isNotEmpty) ...[
            const SizedBox(height: 12),
            SizedBox(
              height: 38,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: months.length,
                separatorBuilder: (_, __) => const SizedBox(width: 8),
                itemBuilder: (context, idx) {
                  final m = months[idx];
                  final selected = m == activeMonth;
                  return ChoiceChip(
                    label: Text(m, style: const TextStyle(fontSize: 11)),
                    selected: selected,
                    onSelected: _loading
                        ? null
                        : (_) {
                            setState(() => _selectedMonth = m);
                            _loadHonorarium(month: m);
                          },
                  );
                },
              ),
            ),
          ],
          const SizedBox(height: 12),
          if (_loading && data == null)
            const Padding(
              padding: EdgeInsets.all(32),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_error != null && data == null)
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFFFEE2E2),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFFEF4444)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _error!,
                    style: const TextStyle(fontSize: 12, color: Color(0xFF7F1D1D)),
                  ),
                  const SizedBox(height: 10),
                  ElevatedButton(
                    onPressed: () => _loadHonorarium(month: activeMonth),
                    child: const Text('Coba Lagi'),
                  ),
                ],
              ),
            )
          else if (data != null) ...[
            if (_error != null || data.sheetError != null)
              Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: const Color(0xFFFEF3C7),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: const Color(0xFFF59E0B)),
                ),
                child: Text(
                  _error ?? data.sheetError!,
                  style: const TextStyle(fontSize: 12, color: Color(0xFF92400E)),
                ),
              ),
            if (data.locked)
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: const Color(0xFFFEF2F2),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: const Color(0xFFEF4444)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.lock_outline, size: 22, color: Color(0xFFB91C1C)),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Honorarium ${data.month ?? 'Bulan Ini'} Terkunci',
                            style: const TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.bold,
                              color: Color(0xFF7F1D1D),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      data.lockReason ??
                          'Kirim foto dokumentasi kegiatan bulan sebelumnya untuk membuka honorarium bulan ini.',
                      style: const TextStyle(fontSize: 12, color: Color(0xFF7F1D1D)),
                    ),
                    if (data.missingPreviousActivities.isNotEmpty) ...[
                      const SizedBox(height: 12),
                      const Text(
                        'Kegiatan bulan lalu yang belum difoto:',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: Color(0xFF7F1D1D),
                        ),
                      ),
                      const SizedBox(height: 8),
                      ...data.missingPreviousActivities.map(
                        (act) => Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(color: const Color(0xFFFCA5A5)),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                act.name,
                                style: const TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                '${act.activityCode} · ${act.startDate} s.d. ${act.endDate}',
                                style: const TextStyle(
                                  fontSize: 11,
                                  color: Color(0xFF424A45),
                                ),
                              ),
                              if (widget.onOpenCatchUpCapture != null) ...[
                                const SizedBox(height: 8),
                                ElevatedButton.icon(
                                  onPressed: () => widget.onOpenCatchUpCapture!(act),
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: const Color(0xFFB91C1C),
                                    foregroundColor: Colors.white,
                                    minimumSize: const Size.fromHeight(38),
                                  ),
                                  icon: const Icon(Icons.camera_alt_outlined, size: 16),
                                  label: const Text('Ambil Foto Susulan'),
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              )
            else if (!data.matched)
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: const Color(0xFFD4DAD6)),
                ),
                child: Column(
                  children: [
                    const Icon(Icons.info_outline, size: 32, color: Color(0xFF0066A1)),
                    const SizedBox(height: 8),
                    Text(
                      'Data honorarium bulan ${data.month ?? '-'} untuk akun "${widget.user.name}" belum ditemukan di spreadsheet.',
                      textAlign: TextAlign.center,
                      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'Jika nama Anda di spreadsheet berbeda ejaan, minta Admin Kabupaten menautkannya lewat menu Honorarium Mitra.',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 11, color: Color(0xFF424A45)),
                    ),
                  ],
                ),
              )
            else ...[
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: const Color(0xFFD4DAD6)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Total Honorarium · ${data.month}',
                      style: const TextStyle(fontSize: 12, color: Color(0xFF424A45)),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      formatIdr(data.totalHonor),
                      style: const TextStyle(
                        fontSize: 24,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFF0066A1),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'Jumlah Kegiatan: ${data.totalKegiatan}',
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w500),
                        ),
                        Text(
                          'Batas: ${formatIdr(data.monthlyLimit)}',
                          style: const TextStyle(fontSize: 12, color: Color(0xFF424A45)),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: data.status == 'AMAN'
                            ? const Color(0xFFDCFCE7)
                            : const Color(0xFFFEE2E2),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        data.status == 'MELEBIHI'
                            ? 'Melebihi batas bulanan sebesar ${formatIdr(data.excessAmount)}'
                            : data.remainingQuota == 0
                                ? 'PAS (Rp 0 tersisa dari batas bulanan)'
                                : 'Aman · Sisa yang dapat dipakai tim lain ${formatIdr(data.remainingQuota)}',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: data.status == 'AMAN'
                              ? const Color(0xFF14532D)
                              : const Color(0xFF7F1D1D),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              const Text(
                'Rincian Kegiatan',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 8),
              if (data.activities.isEmpty)
                Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFD4DAD6)),
                  ),
                  child: const Text(
                    'Belum ada kegiatan bervolume pada bulan ini.',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 12, color: Color(0xFF424A45)),
                  ),
                )
              else
                ...data.activities.map(
                  (act) => Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFFD4DAD6)),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                act.name,
                                style: const TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                'Volume: ${_formatVolume(act.volume)} · ${formatIdr(act.honorPerActivity)} / kegiatan',
                                style: const TextStyle(
                                  fontSize: 11,
                                  color: Color(0xFF424A45),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 12),
                        Text(
                          formatIdr(act.nominal),
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.bold,
                            color: Color(0xFF0066A1),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ],
        ],
      ),
    );
  }
}
