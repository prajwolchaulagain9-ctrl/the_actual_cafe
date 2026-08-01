import 'dart:async';

import 'package:socket_io_client/socket_io_client.dart' as io;

/// A realtime event from the server.
class RealtimeEvent {
  const RealtimeEvent(this.name, this.data);
  final String name;
  final Map<String, dynamic> data;

  String? get orderId => data['id'] as String? ?? data['order_id'] as String?;
}

/// Connection state, surfaced so the UI can show an honest indicator.
///
/// A billing station that has silently lost its realtime feed looks identical
/// to one that is simply quiet — the difference matters enough to display.
enum RealtimeStatus { disconnected, connecting, connected }

/// Socket.io client for the SwadLink server.
///
/// Room membership is decided server-side from the handshake token (Phase 0.1),
/// so this class never asks to join a cafe — it just authenticates. That is
/// what prevents one cafe from subscribing to another's order stream.
class RealtimeService {
  RealtimeService({
    required this.baseUrl,
    required this.fetchToken,
  });

  /// Origin only — not the `/api/v1` base. Socket.io attaches at the root.
  final String baseUrl;

  /// Supplies a fresh socket token. Called on every (re)connect so a long shift
  /// cannot outlive the token: access tokens expire in 30 minutes, and a
  /// reconnect 40 minutes in would otherwise silently authenticate as anonymous
  /// and join no rooms.
  final Future<String> Function() fetchToken;

  io.Socket? _socket;
  final _events = StreamController<RealtimeEvent>.broadcast();
  final _status = StreamController<RealtimeStatus>.broadcast();
  var _current = RealtimeStatus.disconnected;
  var _disposed = false;

  Stream<RealtimeEvent> get events => _events.stream;
  Stream<RealtimeStatus> get status => _status.stream;
  RealtimeStatus get currentStatus => _current;
  bool get isConnected => _current == RealtimeStatus.connected;

  /// Every event the server emits (see `frontend/lib/socket-emit.ts` callers).
  static const serverEvents = <String>[
    'order:new',
    'order:updated',
    'order:status',
    'order:paid',
    'order:item_status',
    'order:item_updated',
    'order:item_removed',
    'kot:updated',
    'kot:item_status',
    'table:created',
    'table:updated',
    'table:staff_assigned',
    'notification:new',
    'notification:call_waiter',
    'notification:acknowledged',
    'notification:escalated',
  ];

  /// Filtered stream for a single event name.
  Stream<RealtimeEvent> on(String eventName) =>
      _events.stream.where((e) => e.name == eventName);

  /// Orders appearing or changing — what a kitchen display and a waiter's
  /// order list both watch.
  Stream<RealtimeEvent> get orderEvents =>
      _events.stream.where((e) => e.name.startsWith('order:'));

  Stream<RealtimeEvent> get notificationEvents =>
      _events.stream.where((e) => e.name.startsWith('notification:'));

  Future<void> connect() async {
    if (_disposed) return;
    await disconnect();
    _setStatus(RealtimeStatus.connecting);

    final String token;
    try {
      token = await fetchToken();
    } catch (_) {
      // No token means no rooms; stay disconnected rather than connect blind
      // and appear healthy while receiving nothing.
      _setStatus(RealtimeStatus.disconnected);
      return;
    }

    final socket = io.io(
      baseUrl,
      io.OptionBuilder()
          .setPath('/socket.io')
          .setTransports(['websocket'])
          // Reconnection is handled manually so each attempt can carry a fresh
          // token. socket.io's built-in retry would replay the stale one.
          .disableAutoConnect()
          .disableReconnection()
          .setAuth({'token': token})
          .build(),
    );

    socket.onConnect((_) => _setStatus(RealtimeStatus.connected));
    socket.onDisconnect((_) {
      _setStatus(RealtimeStatus.disconnected);
      _scheduleReconnect();
    });
    socket.onConnectError((_) {
      _setStatus(RealtimeStatus.disconnected);
      _scheduleReconnect();
    });

    for (final name in serverEvents) {
      socket.on(name, (payload) {
        if (_disposed) return;
        _events.add(RealtimeEvent(name, _coerce(payload)));
      });
    }

    _socket = socket;
    socket.connect();
  }

  Timer? _reconnectTimer;
  var _attempt = 0;

  /// Reconnects with exponential backoff, capped at 30s.
  ///
  /// Capped because a cafe's wifi returning after an hour should still be
  /// noticed within half a minute, not after an ever-doubling delay.
  void _scheduleReconnect() {
    if (_disposed) return;
    _reconnectTimer?.cancel();
    _attempt = (_attempt + 1).clamp(1, 6);
    final delay = Duration(seconds: (1 << (_attempt - 1)).clamp(1, 30));
    _reconnectTimer = Timer(delay, () {
      if (!_disposed && _current != RealtimeStatus.connected) {
        // connect() re-runs fetchToken, so the new session is freshly authorised.
        unawaited(connect());
      }
    });
  }

  void _setStatus(RealtimeStatus next) {
    if (next == RealtimeStatus.connected) _attempt = 0;
    if (_current == next) return;
    _current = next;
    if (!_status.isClosed) _status.add(next);
  }

  static Map<String, dynamic> _coerce(dynamic payload) {
    if (payload is Map<String, dynamic>) return payload;
    if (payload is Map) return Map<String, dynamic>.from(payload);
    return {'value': payload};
  }

  Future<void> disconnect() async {
    _reconnectTimer?.cancel();
    _reconnectTimer = null;
    final socket = _socket;
    _socket = null;
    if (socket != null) {
      socket.clearListeners();
      socket.dispose();
    }
    _setStatus(RealtimeStatus.disconnected);
  }

  Future<void> dispose() async {
    _disposed = true;
    await disconnect();
    await _events.close();
    await _status.close();
  }
}
