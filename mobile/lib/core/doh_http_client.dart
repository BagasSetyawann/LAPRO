import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:http/io_client.dart';

class _DohCacheEntry {
  const _DohCacheEntry(this.ip, this.expiresAt);
  final String ip;
  final DateTime expiresAt;
}

/// HTTP client dengan fallback DNS-over-HTTPS (Cloudflare 1.1.1.1 & Google 8.8.8.8)
/// untuk mengatasi kegagalan DNS operator seluler ("Failed host lookup") pada domain *.vercel.app.
class DohResolver {
  static final Map<String, _DohCacheEntry> _cache = <String, _DohCacheEntry>{};

  static Future<String?> resolveIpv4(String host) async {
    final cleanHost = host.trim().toLowerCase();
    if (cleanHost.isEmpty) return null;

    final cached = _cache[cleanHost];
    if (cached != null && DateTime.now().isBefore(cached.expiresAt)) {
      return cached.ip;
    }

    final endpoints = <Uri>[
      Uri.parse(
        'https://1.1.1.1/dns-query?name=${Uri.encodeQueryComponent(cleanHost)}&type=A',
      ),
      Uri.parse(
        'https://8.8.8.8/resolve?name=${Uri.encodeQueryComponent(cleanHost)}&type=A',
      ),
    ];

    for (final endpoint in endpoints) {
      final client = HttpClient()..connectionTimeout = const Duration(seconds: 5);
      try {
        final req = await client.getUrl(endpoint).timeout(const Duration(seconds: 5));
        req.headers.set(HttpHeaders.acceptHeader, 'application/dns-json');
        final res = await req.close().timeout(const Duration(seconds: 5));
        if (res.statusCode == 200) {
          final body = await utf8.decodeStream(res).timeout(const Duration(seconds: 5));
          final decoded = jsonDecode(body);
          if (decoded is Map<String, dynamic>) {
            final answers = decoded['Answer'];
            if (answers is List) {
              for (final item in answers) {
                if (item is Map && item['type'] == 1) {
                  final candidate = item['data']?.toString().trim() ?? '';
                  final parsed = InternetAddress.tryParse(candidate);
                  if (parsed != null && parsed.type == InternetAddressType.IPv4) {
                    _cache[cleanHost] = _DohCacheEntry(
                      candidate,
                      DateTime.now().add(const Duration(minutes: 5)),
                    );
                    return candidate;
                  }
                }
              }
            }
          }
        }
      } catch (_) {
        // Lanjut ke resolver DoH cadangan berikutnya
      } finally {
        client.close(force: true);
      }
    }

    return null;
  }
}

Future<Socket> _connectWithDohFallback(
  String host,
  int port,
  bool isSecure,
) async {
  try {
    final addrs = await InternetAddress.lookup(host).timeout(const Duration(seconds: 6));
    if (addrs.isNotEmpty) {
      if (isSecure) {
        return await SecureSocket.connect(
          host,
          port,
          timeout: const Duration(seconds: 15),
        );
      }
      return await Socket.connect(
        host,
        port,
        timeout: const Duration(seconds: 15),
      );
    }
  } on SocketException {
    final dohIp = await DohResolver.resolveIpv4(host);
    if (dohIp == null) {
      rethrow;
    }
    return _connectViaResolvedIp(dohIp, host, port, isSecure);
  } on TimeoutException {
    final dohIp = await DohResolver.resolveIpv4(host);
    if (dohIp == null) {
      rethrow;
    }
    return _connectViaResolvedIp(dohIp, host, port, isSecure);
  }

  throw SocketException("Failed host lookup: '$host'");
}

Future<Socket> _connectViaResolvedIp(
  String ip,
  String sniHost,
  int port,
  bool isSecure,
) async {
  final raw = await Socket.connect(
    InternetAddress(ip),
    port,
    timeout: const Duration(seconds: 15),
  );
  if (!isSecure) {
    return raw;
  }
  try {
    return await SecureSocket.secure(raw, host: sniHost);
  } catch (_) {
    raw.destroy();
    rethrow;
  }
}

http.Client createResilientHttpClient() {
  final ioHttp = HttpClient()..connectionTimeout = const Duration(seconds: 15);
  try {
    ioHttp.connectionFactory = (Uri uri, String? proxyHost, int? proxyPort) {
      final isProxied = proxyHost != null && proxyPort != null;
      final isSecure = !isProxied && uri.isScheme('https');
      final targetHost = isProxied ? proxyHost : uri.host;
      final targetPort = isProxied
          ? proxyPort
          : (uri.hasPort && uri.port > 0 ? uri.port : (isSecure ? 443 : 80));

      if (isProxied || InternetAddress.tryParse(targetHost) != null) {
        return isSecure
            ? SecureSocket.startConnect(targetHost, targetPort)
            : Socket.startConnect(targetHost, targetPort);
      }

      return Future.value(
        ConnectionTask.fromSocket(
          _connectWithDohFallback(targetHost, targetPort, isSecure),
          () {},
        ),
      );
    };
  } catch (_) {
    // Aman bila dijalankan di bawah mock HttpOverrides pada flutter_test
  }
  return IOClient(ioHttp);
}
