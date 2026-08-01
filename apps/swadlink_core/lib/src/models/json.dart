import 'package:decimal/decimal.dart';

import '../money/money.dart';

/// Defensive JSON readers.
///
/// Models are hand-written rather than generated with freezed/json_serializable
/// deliberately: codegen would leave this package uncompilable until someone
/// runs `build_runner`, and a missing `.g.dart` is a confusing first experience.
/// Hand-rolling costs a little verbosity and buys a package that builds on
/// checkout.
///
/// Every reader tolerates a missing or wrongly-typed field. The API is
/// hand-written TypeScript with `Record<string, unknown>` update payloads, so
/// nulls appear where a type would suggest they cannot — a hard cast would crash
/// a waiter's tablet mid-shift over a cosmetic field.
extension JsonMap on Map<String, dynamic> {
  String str(String key, [String fallback = '']) {
    final v = this[key];
    if (v is String) return v;
    if (v == null) return fallback;
    return v.toString();
  }

  String? strOrNull(String key) {
    final v = this[key];
    if (v is String) return v.isEmpty ? null : v;
    if (v == null) return null;
    return v.toString();
  }

  int intVal(String key, [int fallback = 0]) {
    final v = this[key];
    if (v is int) return v;
    if (v is double) return v.round();
    if (v is String) return int.tryParse(v) ?? fallback;
    return fallback;
  }

  int? intOrNull(String key) {
    final v = this[key];
    if (v is int) return v;
    if (v is double) return v.round();
    if (v is String) return int.tryParse(v);
    return null;
  }

  bool boolVal(String key, {bool fallback = false}) {
    final v = this[key];
    if (v is bool) return v;
    // MySQL/Prisma can surface tinyint(1) as 0/1 through some paths.
    if (v is int) return v != 0;
    if (v is String) return v == 'true' || v == '1';
    return fallback;
  }

  /// Reads a `Decimal(10,2)` column. Prisma serialises these as strings to
  /// avoid JSON precision loss, but some routes send numbers.
  Decimal money(String key) => Money.parse(this[key]);

  Decimal? moneyOrNull(String key) =>
      this[key] == null ? null : Money.parse(this[key]);

  /// Parses an ISO-8601 timestamp. Always returned as UTC so date arithmetic is
  /// unambiguous; render in the cafe's timezone at the display layer.
  DateTime? dateOrNull(String key) {
    final v = this[key];
    if (v == null) return null;
    if (v is DateTime) return v.toUtc();
    if (v is String && v.isNotEmpty) {
      return DateTime.tryParse(v)?.toUtc();
    }
    return null;
  }

  DateTime date(String key) => dateOrNull(key) ?? DateTime.fromMillisecondsSinceEpoch(0, isUtc: true);

  Map<String, dynamic>? mapOrNull(String key) {
    final v = this[key];
    return v is Map<String, dynamic> ? v : null;
  }

  /// Reads a list of embedded objects, skipping any malformed entries rather
  /// than failing the whole payload.
  List<T> listOf<T>(String key, T Function(Map<String, dynamic>) parse) {
    final v = this[key];
    if (v is! List) return const [];
    final out = <T>[];
    for (final item in v) {
      if (item is Map<String, dynamic>) out.add(parse(item));
    }
    return out;
  }
}
