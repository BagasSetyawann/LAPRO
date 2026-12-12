// ignore_for_file: deprecated_member_use
import 'dart:async';
import 'package:flutter/material.dart';
import 'core/api_client.dart';
import 'core/constants.dart';
import 'core/token_storage.dart';
import 'data/local_database.dart';
import 'data/models.dart';
import 'features/activities/activities_screen.dart';
import 'features/auth/login_screen.dart';
import 'workers/sync_worker.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const LaproApp());
}

class LaproApp extends StatefulWidget {
  const LaproApp({super.key});

  @override
  State<LaproApp> createState() => _LaproAppState();
}

class _LaproAppState extends State<LaproApp> with WidgetsBindingObserver {
  late final TokenStorage _tokenStorage;
  late final LaproApiClient _apiClient;
  late final LocalDatabase _localDb;
  late final SyncWorker _syncWorker;

  LaproUser? _user;
  bool _initialized = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _tokenStorage = TokenStorage();
    _apiClient = LaproApiClient(tokenStorage: _tokenStorage);
    _localDb = LocalDatabase();
    _syncWorker = SyncWorker(apiClient: _apiClient, localDb: _localDb);
    _restoreSession();
  }

  Future<void> _restoreSession() async {
    final user = await _tokenStorage.getUser();
    if (mounted) {
      setState(() {
        _user = user;
        _initialized = true;
      });
    }
    if (user != null) {
      _syncWorker.startAutoSync();
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && _user != null) {
      unawaited(_syncWorker.syncAllPending());
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _syncWorker.stopAutoSync();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: LaproConstants.appTitle,
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF0B5E8E)),
        scaffoldBackgroundColor: const Color(0xFFF4F8FB),
        useMaterial3: true,
      ),
      home: !_initialized
          ? const Scaffold(
              body: Center(child: CircularProgressIndicator()),
            )
          : _user == null
              ? LoginScreen(
                  apiClient: _apiClient,
                  onLoginSuccess: (user) {
                    setState(() => _user = user);
                    _syncWorker.startAutoSync();
                  },
                )
              : ActivitiesScreen(
                  user: _user!,
                  apiClient: _apiClient,
                  localDb: _localDb,
                  syncWorker: _syncWorker,
                  onLoggedOut: () {
                    _syncWorker.stopAutoSync();
                    setState(() => _user = null);
                  },
                ),
    );
  }
}
