// ignore_for_file: deprecated_member_use
import 'dart:async';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:uuid/uuid.dart';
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

class _LoginScreenState extends State<LoginScreen> with WidgetsBindingObserver {
  final _usernameController = TextEditingController();
  final _passwordController = TextEditingController();
  final _urlController = TextEditingController();

  bool _loading = false;
  bool _obscurePassword = true;
  bool _devMode = false;
  bool _showServerSettings = false;
  bool _pollingInFlight = false;
  String? _pendingAttemptId;
  int _pollTicks = 0;
  Timer? _pollTimer;
  List<Map<String, dynamic>> _devAccounts = [];
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _loadInitial();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && _pendingAttemptId != null) {
      _checkPendingGoogleAttempt();
    }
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
        _devMode = false;
      });
    }
  }

  Future<void> _saveApiUrl() async {
    final normalized = LaproConstants.normalizeApiUrl(_urlController.text);
    _urlController.text = normalized;
    await widget.apiClient.tokenStorage.saveBaseUrl(normalized);
    await _loadInitial();
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Alamat API disimpan: $normalized')),
    );
  }

  Future<void> _submitPasswordLogin() async {
    final username = _usernameController.text.trim();
    final password = _passwordController.text;
    if (username.isEmpty || password.isEmpty) {
      setState(() => _error = 'Masukkan username/ID Mitra dan password.');
      return;
    }

    _cancelGooglePolling();
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final user = await widget.apiClient.loginWithPassword(
        username: username,
        password: password,
      );
      if (!mounted) return;
      widget.onLoginSuccess(user);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString().replaceFirst(RegExp(r'^\[\d+\]\s*'), ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _startGoogleSignIn() async {
    _cancelGooglePolling();
    final attemptId = const Uuid().v4();
    final apiUrl = await widget.apiClient.getBaseUrl();
    final authUri = Uri.parse(
      '${LaproConstants.defaultWebFrontendUrl}/mobile-google-auth.html',
    ).replace(
      queryParameters: {
        'attempt': attemptId,
        'api': apiUrl,
      },
    );

    setState(() {
      _pendingAttemptId = attemptId;
      _pollTicks = 0;
      _error = null;
    });

    final launched = await launchUrl(
      authUri,
      mode: LaunchMode.externalApplication,
    );

    if (!launched) {
      if (!mounted) return;
      setState(() {
        _pendingAttemptId = null;
        _error = 'Tidak dapat membuka browser untuk Sign in with Google.';
      });
      return;
    }

    _pollTimer = Timer.periodic(const Duration(seconds: 2), (_) {
      _pollTicks++;
      if (_pollTicks > 90) {
        _cancelGooglePolling();
        if (mounted) {
          setState(() {
            _error = 'Waktu tunggu Sign in with Google habis. Silakan coba lagi.';
          });
        }
        return;
      }
      _checkPendingGoogleAttempt();
    });
  }

  Future<void> _checkPendingGoogleAttempt() async {
    final attemptId = _pendingAttemptId;
    if (attemptId == null || _pollingInFlight) return;
    _pollingInFlight = true;
    try {
      final user = await widget.apiClient.pollMobileGoogleAuth(attemptId);
      if (user != null) {
        _cancelGooglePolling();
        if (!mounted) return;
        widget.onLoginSuccess(user);
      }
    } on ApiException catch (e) {
      if (e.statusCode == 400 || e.statusCode == 404 || e.statusCode == 410) {
        _cancelGooglePolling();
        if (mounted) {
          setState(() => _error = e.message);
        }
      }
    } catch (_) {
      // Abaikan error jaringan sementara saat perpindahan aplikasi browser -> APK
    } finally {
      _pollingInFlight = false;
    }
  }

  void _cancelGooglePolling() {
    _pollTimer?.cancel();
    _pollTimer = null;
    if (mounted) {
      setState(() {
        _pendingAttemptId = null;
      });
    } else {
      _pendingAttemptId = null;
    }
  }

  Future<void> _submitDevLogin(String email) async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final user = await widget.apiClient.devLogin(email);
      if (!mounted) return;
      widget.onLoginSuccess(user);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _pollTimer?.cancel();
    _usernameController.dispose();
    _passwordController.dispose();
    _urlController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final waitingGoogle = _pendingAttemptId != null;

    return Scaffold(
      backgroundColor: const Color(0xFFF4F8FB),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: 16),
              Container(
                clipBehavior: Clip.antiAlias,
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: const Color(0xFFD6E2EC)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Container(
                      height: 5,
                      decoration: const BoxDecoration(
                        gradient: LinearGradient(
                          colors: [
                            Color(0xFF2E8B47),
                            Color(0xFF0B5E8E),
                            Color(0xFFE8871E),
                          ],
                        ),
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.all(20),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Image.asset(
                                'assets/lapro_logo.png',
                                width: 48,
                                height: 48,
                                fit: BoxFit.contain,
                              ),
                              const SizedBox(width: 12),
                              const Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'LAPRO Mobile Petugas',
                                      style: TextStyle(
                                        fontWeight: FontWeight.bold,
                                        fontSize: 17,
                                        color: Color(0xFF0F2435),
                                      ),
                                    ),
                                    Text(
                                      'BPS Kabupaten Parigi Moutong (Satker 7208)',
                                      style: TextStyle(
                                        fontSize: 12,
                                        color: Color(0xFF4A6274),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                    const SizedBox(height: 20),
                    const Text(
                      'Username / ID Mitra / Email',
                      style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                    ),
                    const SizedBox(height: 6),
                    TextField(
                      controller: _usernameController,
                      textInputAction: TextInputAction.next,
                      autocorrect: false,
                      decoration: const InputDecoration(
                        hintText: 'Contoh: mitra1 atau MITRA-7208-001',
                        prefixIcon: Icon(Icons.person_outline, size: 20),
                        border: OutlineInputBorder(),
                        isDense: true,
                      ),
                    ),
                    const SizedBox(height: 14),
                    const Text(
                      'Password',
                      style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                    ),
                    const SizedBox(height: 6),
                    TextField(
                      controller: _passwordController,
                      obscureText: _obscurePassword,
                      textInputAction: TextInputAction.done,
                      onSubmitted: (_) => _loading ? null : _submitPasswordLogin(),
                      decoration: InputDecoration(
                        hintText: 'Masukkan password akun petugas',
                        prefixIcon: const Icon(Icons.lock_outline, size: 20),
                        suffixIcon: IconButton(
                          icon: Icon(
                            _obscurePassword
                                ? Icons.visibility_outlined
                                : Icons.visibility_off_outlined,
                            size: 20,
                          ),
                          onPressed: () {
                            setState(() => _obscurePassword = !_obscurePassword);
                          },
                        ),
                        border: const OutlineInputBorder(),
                        isDense: true,
                      ),
                    ),
                    const SizedBox(height: 16),
                    ElevatedButton.icon(
                      onPressed: _loading ? null : _submitPasswordLogin,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF0B5E8E),
                        foregroundColor: Colors.white,
                        minimumSize: const Size.fromHeight(46),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
                      icon: const Icon(Icons.login, size: 18),
                      label: Text(_loading ? 'Memproses...' : 'Masuk'),
                    ),
                    const SizedBox(height: 16),
                    const Row(
                      children: [
                        Expanded(child: Divider(color: Color(0xFFD4DAD6))),
                        Padding(
                          padding: EdgeInsets.symmetric(horizontal: 10),
                          child: Text(
                            'atau',
                            style: TextStyle(
                              fontSize: 12,
                              color: Color(0xFF6B7280),
                            ),
                          ),
                        ),
                        Expanded(child: Divider(color: Color(0xFFD4DAD6))),
                      ],
                    ),
                    const SizedBox(height: 14),
                    OutlinedButton.icon(
                      onPressed: (_loading || waitingGoogle) ? null : _startGoogleSignIn,
                      style: OutlinedButton.styleFrom(
                        foregroundColor: const Color(0xFF1F2937),
                        side: const BorderSide(color: Color(0xFFD4DAD6)),
                        minimumSize: const Size.fromHeight(46),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
                      icon: const Icon(
                        Icons.g_mobiledata,
                        size: 26,
                        color: Color(0xFF0B5E8E),
                      ),
                      label: Text(
                        waitingGoogle
                            ? 'Menunggu Login Google...'
                            : 'Sign in with Google',
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                    ),
                    if (waitingGoogle) ...[
                      const SizedBox(height: 10),
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: const Color(0xFFEBF5FF),
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(color: const Color(0xFF93C5FD)),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Selesaikan Sign in with Google pada browser, lalu kembali ke aplikasi ini.',
                              style: TextStyle(
                                fontSize: 12,
                                color: Color(0xFF1E3A8A),
                              ),
                            ),
                            const SizedBox(height: 6),
                            Row(
                              children: [
                                TextButton(
                                  onPressed: _checkPendingGoogleAttempt,
                                  child: const Text('Cek Status Sekarang'),
                                ),
                                const SizedBox(width: 8),
                                TextButton(
                                  onPressed: _cancelGooglePolling,
                                  child: const Text('Batalkan'),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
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
                          style: const TextStyle(
                            color: Color(0xFF7F1D1D),
                            fontSize: 12,
                          ),
                        ),
                      ),
                    ],
                        ],
                      ),
                    ),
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
                          color: Color(0xFF0B5E8E),
                        ),
                      ),
                      const SizedBox(height: 8),
                      if (_devAccounts.isEmpty) ...[
                        OutlinedButton(
                          onPressed: _loading
                              ? null
                              : () => _submitDevLogin('mitra1.7208@gmail.com'),
                          child: const Text('Masuk sebagai mitra1.7208@gmail.com'),
                        ),
                        const SizedBox(height: 6),
                        OutlinedButton(
                          onPressed: _loading
                              ? null
                              : () => _submitDevLogin('mitra2.7208@gmail.com'),
                          child: const Text('Masuk sebagai mitra2.7208@gmail.com'),
                        ),
                      ] else
                        ..._devAccounts.map(
                          (acc) => Padding(
                            padding: const EdgeInsets.only(bottom: 6),
                            child: OutlinedButton(
                              onPressed: _loading
                                  ? null
                                  : () => _submitDevLogin(
                                        acc['googleEmail'] as String,
                                      ),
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
              const SizedBox(height: 14),
              Material(
                color: const Color(0xFFECEEE9),
                borderRadius: BorderRadius.circular(12),
                clipBehavior: Clip.antiAlias,
                child: Column(
                  children: [
                    ListTile(
                      dense: true,
                      title: const Text(
                        'Pengaturan Server',
                        style: TextStyle(fontWeight: FontWeight.w600, fontSize: 12),
                      ),
                      trailing: Icon(
                        _showServerSettings
                            ? Icons.expand_less
                            : Icons.expand_more,
                        size: 20,
                      ),
                      onTap: () {
                        setState(() => _showServerSettings = !_showServerSettings);
                      },
                    ),
                    if (_showServerSettings)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(14, 0, 14, 14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Alamat Backend API',
                              style: TextStyle(
                                fontWeight: FontWeight.w600,
                                fontSize: 12,
                              ),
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
                            const SizedBox(height: 6),
                            const Text(
                              'Web Login Google: ${LaproConstants.defaultWebFrontendUrl}',
                              style: TextStyle(
                                fontSize: 10,
                                color: Color(0xFF424A45),
                              ),
                            ),
                          ],
                        ),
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
