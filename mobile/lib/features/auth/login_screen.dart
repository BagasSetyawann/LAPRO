// ignore_for_file: deprecated_member_use
import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../core/constants.dart';
import '../../data/models.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({
    super.key,
    required this.apiClient,
    required this.onLoginSuccess,
  });

  final LaproApiClient apiClient;
  final void Function(LaproUser user) onLoginSuccess;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _idTokenController = TextEditingController();
  final _urlController = TextEditingController();
  bool _loading = false;
  bool _devMode = false;
  List<Map<String, dynamic>> _devAccounts = [];
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadInitial();
  }

  Future<void> _loadInitial() async {
    final currentUrl = await widget.apiClient.getBaseUrl();
    _urlController.text = currentUrl;
    try {
      final cfg = await widget.apiClient.getAuthConfig();
      if (!mounted) return;
      final accounts = (cfg['accounts'] as List<dynamic>? ?? [])
          .cast<Map<String, dynamic>>()
          .where((a) => a['role'] == 'field_worker')
          .toList();
      setState(() {
        _devMode = cfg['devLoginEnabled'] == true;
        _devAccounts = accounts;
        _error = null;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _devMode = true;
      });
    }
  }

  Future<void> _saveApiUrl() async {
    await widget.apiClient.tokenStorage.saveBaseUrl(_urlController.text);
    await _loadInitial();
  }

  Future<void> _submitGoogleIdToken() async {
    final token = _idTokenController.text.trim();
    if (token.isEmpty) {
      setState(() => _error = 'Masukkan Google ID Token terlebih dahulu.');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final user = await widget.apiClient.loginWithGoogleToken(token);
      widget.onLoginSuccess(user);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _submitDevLogin(String email) async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final user = await widget.apiClient.devLogin(email);
      widget.onLoginSuccess(user);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  void dispose() {
    _idTokenController.dispose();
    _urlController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF6F7F5),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: const Color(0xFFD4DAD6)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          width: 40,
                          height: 40,
                          decoration: BoxDecoration(
                            color: const Color(0xFF0066A1),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          alignment: Alignment.center,
                          child: const Text(
                            'L',
                            style: TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.bold,
                              fontSize: 18,
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'LAPRO Mobile Petugas',
                                style: TextStyle(fontWeight: FontWeight.bold, fontSize: 17),
                              ),
                              Text(
                                'BPS Kabupaten Parigi Moutong (Satker 7208)',
                                style: TextStyle(fontSize: 12, color: Color(0xFF424A45)),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),
                    const Text(
                      'Masuk dengan Google ID Token',
                      style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                    ),
                    const SizedBox(height: 6),
                    TextField(
                      controller: _idTokenController,
                      maxLines: 2,
                      decoration: const InputDecoration(
                        hintText: 'Tempel Google ID Token (Client ID: 87681518...)',
                        border: OutlineInputBorder(),
                        isDense: true,
                      ),
                    ),
                    const SizedBox(height: 10),
                    ElevatedButton.icon(
                      onPressed: _loading ? null : _submitGoogleIdToken,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF0066A1),
                        foregroundColor: Colors.white,
                        minimumSize: const Size.fromHeight(44),
                      ),
                      icon: const Icon(Icons.login, size: 18),
                      label: Text(_loading ? 'Memverifikasi...' : 'Verifikasi Google Token'),
                    ),
                    if (_error != null) ...[
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFEE2E2),
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(color: const Color(0xFFEF4444)),
                        ),
                        child: Text(
                          _error!,
                          style: const TextStyle(color: Color(0xFF7F1D1D), fontSize: 12),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              if (_devMode) ...[
                const SizedBox(height: 16),
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: const Color(0xFFD4DAD6)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Mode Pengembangan (Dev Quick-Login Petugas)',
                        style: TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 13,
                          color: Color(0xFF0066A1),
                        ),
                      ),
                      const SizedBox(height: 8),
                      if (_devAccounts.isEmpty) ...[
                        OutlinedButton(
                          onPressed: _loading ? null : () => _submitDevLogin('mitra1.7208@gmail.com'),
                          child: const Text('Masuk sebagai mitra1.7208@gmail.com'),
                        ),
                        const SizedBox(height: 6),
                        OutlinedButton(
                          onPressed: _loading ? null : () => _submitDevLogin('mitra2.7208@gmail.com'),
                          child: const Text('Masuk sebagai mitra2.7208@gmail.com'),
                        ),
                      ] else
                        ..._devAccounts.map(
                          (acc) => Padding(
                            padding: const EdgeInsets.only(bottom: 6),
                            child: OutlinedButton(
                              onPressed: _loading
                                  ? null
                                  : () => _submitDevLogin(acc['googleEmail'] as String),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Expanded(
                                    child: Text(
                                      '${acc['name']} (${acc['googleEmail']})',
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(fontSize: 12),
                                    ),
                                  ),
                                  const Text('Masuk', style: TextStyle(fontSize: 12)),
                                ],
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ],
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: const Color(0xFFECEEE9),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Alamat Backend API',
                      style: TextStyle(fontWeight: FontWeight.w600, fontSize: 12),
                    ),
                    const SizedBox(height: 6),
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _urlController,
                            decoration: const InputDecoration(
                              isDense: true,
                              border: OutlineInputBorder(),
                              fillColor: Colors.white,
                              filled: true,
                            ),
                            style: const TextStyle(fontSize: 12),
                          ),
                        ),
                        const SizedBox(width: 8),
                        ElevatedButton(
                          onPressed: _saveApiUrl,
                          child: const Text('Simpan'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'Google Client ID: ${LaproConstants.googleClientId}',
                      style: TextStyle(fontSize: 10, color: Color(0xFF424A45)),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
