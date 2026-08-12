import 'package:decimal/decimal.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

/// Common bits every admin page reuses: page scaffold, stat cards, empty/load
/// and error states, and a money reader that never lets a figure through binary
/// floating point.

class AdminPageScaffold extends StatelessWidget {
  const AdminPageScaffold({
    super.key,
    required this.title,
    this.subtitle,
    this.actions = const [],
    required this.child,
    this.onRefresh,
    this.maxWidth = 1100,
  });

  final String title;
  final String? subtitle;
  final List<Widget> actions;
  final Widget child;

  /// Supplies pull-to-refresh; pages that are purely form-driven leave this
  /// null so the page scrolls without offering a gesture that does nothing.
  final Future<void> Function()? onRefresh;

  /// Wider than the web form pages, narrower than the dashboard — centred
  /// content reads better than full-bleed on a till monitor.
  final double maxWidth;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final content = Align(
      alignment: Alignment.topCenter,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxWidth),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(SwadSpacing.xl),
          children: [
            Padding(
              padding: const EdgeInsets.only(bottom: SwadSpacing.xl),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(title,
                            style: TextStyle(
                                fontSize: 22,
                                fontWeight: FontWeight.bold,
                                color: c.ink)),
                        if (subtitle != null) ...[
                          const SizedBox(height: SwadSpacing.xs),
                          Text(subtitle!,
                              style:
                                  TextStyle(fontSize: 13, color: c.inkSoft)),
                        ],
                      ],
                    ),
                  ),
                  if (actions.isNotEmpty)
                    Row(mainAxisSize: MainAxisSize.min, children: actions),
                ],
              ),
            ),
            child,
          ],
        ),
      ),
    );

    if (onRefresh == null) return content;
    return RefreshIndicator(onRefresh: onRefresh!, child: content);
  }
}

/// A KPI card with a left accent stripe, used by the dashboard and guests pages.
class StatCard extends StatelessWidget {
  const StatCard({
    super.key,
    required this.label,
    required this.value,
    this.icon,
    this.accent,
    this.onTap,
  });

  final String label;
  final String value;
  final IconData? icon;
  final Color? accent;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final colour = accent ?? c.saffron;
    final card = Container(
      padding: const EdgeInsets.all(SwadSpacing.lg),
      decoration: BoxDecoration(
        color: c.paper,
        border: Border.all(color: c.border),
        borderRadius: BorderRadius.circular(SwadRadius.lg),
        boxShadow: SwadShadow.card,
      ),
      child: Row(
        children: [
          Container(
            width: 4,
            height: 40,
            decoration: BoxDecoration(
                color: colour,
                borderRadius: BorderRadius.circular(SwadRadius.pill)),
          ),
          const SizedBox(width: SwadSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label.toUpperCase(),
                    style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.bold,
                        letterSpacing: 1,
                        color: c.inkSoft)),
                const SizedBox(height: SwadSpacing.xs),
                Text(value,
                    style: const TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.bold,
                        fontFeatures: [FontFeature.tabularFigures()])),
              ],
            ),
          ),
          if (icon != null) Icon(icon, color: colour, size: 22),
        ],
      ),
    );

    if (onTap == null) return card;
    return InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(SwadRadius.lg),
        child: card);
  }
}

/// Section wrapper matching the web page's `bg-paper border border-border
/// rounded-2xl` cards.
class AdminSection extends StatelessWidget {
  const AdminSection({
    super.key,
    this.title,
    this.subtitle,
    this.trailing,
    required this.child,
    this.padding = const EdgeInsets.all(SwadSpacing.lg),
  });

  final String? title;
  final String? subtitle;
  final Widget? trailing;
  final Widget child;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Container(
      decoration: BoxDecoration(
        color: c.paper,
        border: Border.all(color: c.border),
        borderRadius: BorderRadius.circular(SwadRadius.lg),
        boxShadow: SwadShadow.card,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          if (title != null)
            Padding(
              padding: EdgeInsets.fromLTRB(padding.left, padding.top,
                  padding.right, SwadSpacing.sm),
              child: Row(children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(title!,
                          style: const TextStyle(
                              fontWeight: FontWeight.bold, fontSize: 14)),
                      if (subtitle != null) ...[
                        const SizedBox(height: 2),
                        Text(subtitle!,
                            style:
                                TextStyle(fontSize: 12, color: c.inkSoft)),
                      ],
                    ],
                  ),
                ),
                if (trailing != null) trailing!,
              ]),
            ),
          Padding(
            padding: EdgeInsets.fromLTRB(
                padding.left,
                title != null ? 0 : padding.top,
                padding.right,
                padding.bottom),
            child: child,
          ),
        ],
      ),
    );
  }
}

/// The three states every list page shares.
class AdminAsync<T> extends StatelessWidget {
  const AdminAsync({
    super.key,
    required this.value,
    required this.data,
    this.onRetry,
    this.emptyIcon = Icons.inbox_outlined,
    this.emptyTitle = 'Nothing here yet',
    this.emptyHint,
    this.isEmpty,
  });

  final AsyncValue<T> value;
  final Widget Function(T data) data;
  final VoidCallback? onRetry;
  final IconData emptyIcon;
  final String emptyTitle;
  final String? emptyHint;

  /// Whether the loaded value is "empty"; defaults to a `.isEmpty` check for
  /// the common case where T is a List.
  final bool Function(T)? isEmpty;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return switch (value) {
      AsyncError(:final error) => Padding(
          padding: const EdgeInsets.all(SwadSpacing.xxl),
          child: Column(children: [
            Icon(Icons.cloud_off, color: c.crimson, size: 32),
            const SizedBox(height: SwadSpacing.md),
            Text('Could not load.\n$error',
                textAlign: TextAlign.center,
                style: TextStyle(color: c.crimson, fontSize: 12)),
            if (onRetry != null)
              Padding(
                padding: const EdgeInsets.only(top: SwadSpacing.md),
                child: OutlinedButton(
                    onPressed: onRetry, child: const Text('Retry')),
              ),
          ]),
        ),
      AsyncData(value: final v) when (isEmpty ?? _defaultEmpty)(v) => Padding(
          padding: const EdgeInsets.all(SwadSpacing.xxxl),
          child: Column(children: [
            Icon(emptyIcon, color: c.inkSoft.withValues(alpha: 0.4), size: 40),
            const SizedBox(height: SwadSpacing.md),
            Text(emptyTitle,
                style:
                    const TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
            if (emptyHint != null)
              Padding(
                padding: const EdgeInsets.only(top: SwadSpacing.xs),
                child: Text(emptyHint!,
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 12, color: c.inkSoft)),
              ),
          ]),
        ),
      AsyncData(value: final v) => data(v),
      _ => const Padding(
          padding: EdgeInsets.all(SwadSpacing.xxxl),
          child: Center(child: CircularProgressIndicator()),
        ),
    };
  }

  bool _defaultEmpty(T v) => v is List && v.isEmpty;
}

/// Inline banner for errors at save time (distinct from load errors).
class AdminFormError extends StatelessWidget {
  const AdminFormError(this.message, {super.key});
  final String message;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(SwadSpacing.md),
      decoration: BoxDecoration(
          color: c.crimsonLight,
          borderRadius: BorderRadius.circular(SwadRadius.md)),
      child: Text(message,
          style:
              TextStyle(color: c.crimson, fontSize: 12, height: 1.4)),
    );
  }
}

/// A labelled text field pair used throughout the settings forms.
class AdminInput extends StatelessWidget {
  const AdminInput({
    super.key,
    this.controller,
    this.label,
    this.hint,
    this.keyboardType,
    this.readOnly = false,
    this.suffix,
    this.onChanged,
    this.enabled = true,
  });

  final TextEditingController? controller;
  final String? label;
  final String? hint;
  final TextInputType? keyboardType;
  final bool readOnly;
  final Widget? suffix;
  final ValueChanged<String>? onChanged;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (label != null) ...[
          Text(label!,
              style: TextStyle(
                  fontSize: 12, fontWeight: FontWeight.w600, color: c.ink)),
          const SizedBox(height: SwadSpacing.xs),
        ],
        TextField(
          controller: controller,
          keyboardType: keyboardType,
          readOnly: readOnly,
          enabled: enabled,
          onChanged: onChanged,
          decoration: InputDecoration(
            hintText: hint,
            isDense: true,
            suffixIcon: suffix,
            contentPadding: const EdgeInsets.symmetric(
                horizontal: SwadSpacing.md, vertical: SwadSpacing.md),
          ),
        ),
      ],
    );
  }
}

/// Reads any of [keys] as money. The report endpoints are not pinned by a Dart
/// model, so a renamed field shows a dash rather than crashing the page. Goes
/// through [Money.parse] — never `double.tryParse` — so a report figure does
/// not round-trip through binary floating point.
Decimal? readMoney(Map<String, dynamic> m, List<String> keys) {
  for (final key in keys) {
    final v = m[key];
    if (v != null) return Money.parse(v);
  }
  return null;
}

int? readInt(Map<String, dynamic> m, List<String> keys) {
  for (final key in keys) {
    final v = m[key];
    if (v is num) return v.round();
    if (v is String) {
      final p = int.tryParse(v) ?? num.tryParse(v)?.round();
      if (p != null) return p;
    }
  }
  return null;
}

String readStr(Map<String, dynamic> m, String key) {
  final v = m[key];
  if (v is String && v.isNotEmpty) return v;
  return '';
}

String fmtMoney(Decimal? value, {String currency = 'Rs'}) =>
    value == null ? '—' : '$currency ${Money.format(value)}';

/// A compact stat with optional tap, used in list-row KPI strips.
class AdminKpiChip extends StatelessWidget {
  const AdminKpiChip({
    super.key,
    required this.label,
    required this.value,
    this.icon,
    this.color,
  });

  final String label;
  final String value;
  final IconData? icon;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final colour = color ?? c.saffron;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(children: [
        if (icon != null) ...[
          Icon(icon, size: 12, color: colour),
          const SizedBox(width: 4),
        ],
        Text(label.toUpperCase(),
            style: TextStyle(
                fontSize: 9,
                fontWeight: FontWeight.bold,
                letterSpacing: 0.8,
                color: c.inkSoft)),
      ]),
      const SizedBox(height: 2),
      Text(value,
          style: const TextStyle(
              fontWeight: FontWeight.bold,
              fontSize: 15,
              fontFeatures: [FontFeature.tabularFigures()])),
    ]);
  }
}
