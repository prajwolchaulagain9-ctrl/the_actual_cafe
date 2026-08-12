import 'package:flutter/material.dart';

import '../theme/swad_theme.dart';

/// A surface that groups related content.
///
/// The one card in the product. Every panel, tile and section uses this rather
/// than assembling its own [Container] with a border and a radius, which is how
/// six slightly different cards end up on one screen.
///
/// Set [onTap] to make it interactive: it then lifts and warms its border under
/// the cursor, which is the desktop affordance the apps were missing entirely.
class SwadCard extends StatefulWidget {
  const SwadCard({
    super.key,
    required this.child,
    this.onTap,
    this.padding,
    this.tone,
    this.selected = false,
    this.elevation = SwadCardElevation.flat,
    this.borderRadius,
    this.semanticLabel,
  });

  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsetsGeometry? padding;

  /// Tints the card to carry a status. Null leaves it on the neutral surface.
  final StatusTone? tone;

  /// Draws the saffron selection border. Independent of [tone] so a selected
  /// card can still be, say, warning-toned.
  final bool selected;

  final SwadCardElevation elevation;
  final double? borderRadius;
  final String? semanticLabel;

  @override
  State<SwadCard> createState() => _SwadCardState();
}

/// How far off the surface a [SwadCard] sits at rest.
enum SwadCardElevation {
  /// Part of the page. The default — most cards should not float.
  flat,

  /// Lifted, for something that is genuinely above its surroundings.
  raised,
}

class _SwadCardState extends State<SwadCard> {
  var _hovered = false;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final interactive = widget.onTap != null;
    final radius = widget.borderRadius ?? SwadRadius.lg;
    final tone = widget.tone == null ? null : c.toneOf(widget.tone!);

    final Color background = tone?.bg ?? c.paper;
    final Color borderColor = widget.selected
        ? c.saffron
        : (_hovered && interactive
            ? c.saffron.withValues(alpha: 0.45)
            : (tone?.border.withValues(alpha: 0.35) ?? c.border));

    final shadows = switch ((widget.elevation, _hovered && interactive)) {
      (SwadCardElevation.raised, true) => SwadShadow.hover,
      (SwadCardElevation.raised, false) => SwadShadow.card,
      (SwadCardElevation.flat, true) => SwadShadow.card,
      (SwadCardElevation.flat, false) => SwadShadow.none,
    };

    // AnimatedContainer, not an AnimatedScale or a translate: a card that moves
    // under the cursor shifts everything beside it. Colour and shadow carry the
    // hover state without touching layout.
    final card = AnimatedContainer(
      duration: context.motion(SwadMotion.fast),
      curve: SwadMotion.standard,
      padding: widget.padding ?? const EdgeInsets.all(SwadDensity.cardPadding),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(
          color: borderColor,
          width: widget.selected ? 2 : 1,
        ),
        boxShadow: shadows,
      ),
      child: widget.child,
    );

    if (!interactive) {
      return widget.semanticLabel == null
          ? card
          : Semantics(label: widget.semanticLabel, child: card);
    }

    return Semantics(
      button: true,
      selected: widget.selected,
      label: widget.semanticLabel,
      child: MouseRegion(
        cursor: SystemMouseCursors.click,
        onEnter: (_) => setState(() => _hovered = true),
        onExit: (_) => setState(() => _hovered = false),
        child: GestureDetector(
          onTap: widget.onTap,
          child: card,
        ),
      ),
    );
  }
}

/// A small uppercase heading that separates sections.
///
/// Tracked out deliberately: micro uppercase text without letter-spacing is
/// genuinely hard to read, and this label appears above every list in the apps.
class SwadSectionHeader extends StatelessWidget {
  const SwadSectionHeader({
    super.key,
    required this.label,
    this.trailing,
    this.icon,
    this.padding,
  });

  final String label;
  final Widget? trailing;
  final IconData? icon;
  final EdgeInsetsGeometry? padding;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Padding(
      padding: padding ?? EdgeInsets.zero,
      child: Row(
        children: [
          if (icon != null) ...[
            Icon(icon, size: 14, color: c.inkSoft),
            const SizedBox(width: SwadSpacing.xs + 2),
          ],
          Expanded(
            child: Text(
              label.toUpperCase(),
              style: TextStyle(
                fontSize: SwadType.overline,
                fontWeight: FontWeight.w700,
                letterSpacing: 1.2,
                color: c.inkSoft,
              ),
            ),
          ),
          if (trailing != null) trailing!,
        ],
      ),
    );
  }
}

/// What to show where content could be but is not.
///
/// Always says what the user can do next, never just "empty". An empty state
/// with no next step reads as a broken screen.
class SwadEmptyState extends StatelessWidget {
  const SwadEmptyState({
    super.key,
    required this.icon,
    required this.title,
    this.message,
    this.action,
    this.tone = StatusTone.neutral,
    this.compact = false,
  });

  final IconData icon;
  final String title;
  final String? message;
  final Widget? action;
  final StatusTone tone;

  /// Tightens everything for a narrow rail rather than a full pane.
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final resolved = c.toneOf(tone);

    return Center(
      child: Padding(
        padding: EdgeInsets.all(compact ? SwadSpacing.lg : SwadSpacing.xxl),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: compact ? 44 : 60,
              height: compact ? 44 : 60,
              decoration: BoxDecoration(
                color: resolved.bg,
                borderRadius: BorderRadius.circular(SwadRadius.lg),
              ),
              child: Icon(icon, size: compact ? 22 : 28, color: resolved.fg),
            ),
            SizedBox(height: compact ? SwadSpacing.md : SwadSpacing.lg),
            Text(
              title,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: compact ? SwadType.bodySmall : SwadType.subtitle,
                fontWeight: FontWeight.w700,
                color: c.ink,
              ),
            ),
            if (message != null) ...[
              const SizedBox(height: SwadSpacing.xs),
              Text(
                message!,
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: SwadType.caption,
                  color: c.inkSoft,
                  height: 1.5,
                ),
              ),
            ],
            if (action != null) ...[
              SizedBox(height: compact ? SwadSpacing.md : SwadSpacing.lg),
              action!,
            ],
          ],
        ),
      ),
    );
  }
}

/// A keyboard shortcut badge.
///
/// The till is driven by keyboard during a rush; a shortcut nobody can discover
/// may as well not exist. Rendered beside the control it triggers.
class SwadKeyHint extends StatelessWidget {
  const SwadKeyHint(this.keys, {super.key, this.muted = false});

  /// e.g. `['Ctrl', 'Enter']` or `['F2']`.
  final List<String> keys;
  final bool muted;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final fg = muted ? c.inkSoft.withValues(alpha: 0.8) : c.inkSoft;

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (final (i, key) in keys.indexed) ...[
          if (i > 0)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 2),
              child: Text('+',
                  style: TextStyle(fontSize: SwadType.micro, color: fg)),
            ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
            decoration: BoxDecoration(
              color: c.paperDark,
              borderRadius: BorderRadius.circular(4),
              border: Border.all(color: c.border),
            ),
            child: Text(
              key,
              style: TextStyle(
                fontSize: SwadType.micro,
                fontWeight: FontWeight.w700,
                color: fg,
                letterSpacing: 0.3,
              ),
            ),
          ),
        ],
      ],
    );
  }
}

/// A shimmering placeholder for content that is loading.
///
/// Preferred over a bare spinner for anything with a known shape: it reserves
/// the space the content will occupy, so nothing jumps when data arrives.
class SwadSkeleton extends StatefulWidget {
  const SwadSkeleton({
    super.key,
    this.width,
    this.height = 14,
    this.borderRadius = SwadRadius.sm,
  });

  final double? width;
  final double height;
  final double borderRadius;

  @override
  State<SwadSkeleton> createState() => _SwadSkeletonState();
}

class _SwadSkeletonState extends State<SwadSkeleton>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    duration: const Duration(milliseconds: 1100),
    vsync: this,
  );

  @override
  void initState() {
    super.initState();
    _controller.repeat(reverse: true);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.swad;

    // A pulsing placeholder is decorative, so it stops entirely when the user
    // has asked for reduced motion rather than merely slowing down.
    if (context.reduceMotion) {
      return _box(c.paperDark);
    }

    return AnimatedBuilder(
      animation: _controller,
      builder: (context, child) => _box(
        Color.lerp(c.paperDark, c.border, _controller.value)!,
      ),
    );
  }

  Widget _box(Color color) => Container(
        width: widget.width,
        height: widget.height,
        decoration: BoxDecoration(
          color: color,
          borderRadius: BorderRadius.circular(widget.borderRadius),
        ),
      );
}

/// A labelled figure — the unit a dashboard is built from.
///
/// The value is set in the money face at a size that reads across a counter,
/// because the number is the whole point of the tile.
class SwadStatCard extends StatelessWidget {
  const SwadStatCard({
    super.key,
    required this.label,
    required this.value,
    required this.icon,
    this.tone,
    this.footnote,
    this.emphasise = false,
    this.width,
  });

  final String label;
  final String value;
  final IconData icon;

  /// Tints the whole tile. Null keeps it neutral — most tiles should be, so the
  /// one that is coloured actually means something.
  final StatusTone? tone;

  final String? footnote;

  /// Marks the single most important figure on the screen.
  final bool emphasise;

  final double? width;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final resolved =
        c.toneOf(emphasise ? StatusTone.info : (tone ?? StatusTone.neutral));
    final neutral = tone == null && !emphasise;

    return SwadCard(
      tone: neutral ? null : (emphasise ? StatusTone.info : tone),
      padding: const EdgeInsets.all(SwadDensity.cardPaddingTight),
      child: SizedBox(
        width: width,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              children: [
                Icon(icon,
                    size: 14, color: neutral ? c.inkSoft : resolved.fg),
                const SizedBox(width: SwadSpacing.xs + 2),
                Expanded(
                  child: Text(
                    label.toUpperCase(),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: SwadType.micro,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.8,
                      color: neutral ? c.inkSoft : resolved.fg,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: SwadSpacing.sm),
            Text(
              value,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: SwadType.money(
                size: emphasise ? SwadType.moneyLarge : SwadType.moneyMedium + 2,
                color: neutral ? c.ink : resolved.fg,
              ),
            ),
            if (footnote != null) ...[
              const SizedBox(height: 2),
              Text(
                footnote!,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: SwadType.micro,
                  color: neutral ? c.inkSoft : resolved.fg.withValues(alpha: 0.8),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// A segmented control for a small, mutually exclusive choice.
///
/// Used for order type (dine-in / takeaway) and similar two-or-three way picks.
/// Mirrors the web's inset-track pattern: a recessed track with the selected
/// segment raised out of it.
class SwadSegmented<T> extends StatelessWidget {
  const SwadSegmented({
    super.key,
    required this.segments,
    required this.value,
    required this.onChanged,
    this.enabled = true,
  });

  final List<({T value, String label, IconData? icon})> segments;
  final T value;
  final ValueChanged<T> onChanged;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;

    return Container(
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(
        color: c.paperDark,
        borderRadius: BorderRadius.circular(SwadRadius.md),
        border: Border.all(color: c.border),
      ),
      child: Row(
        children: [
          for (final segment in segments)
            Expanded(
              child: _Segment(
                label: segment.label,
                icon: segment.icon,
                selected: segment.value == value,
                enabled: enabled,
                onTap: () => onChanged(segment.value),
              ),
            ),
        ],
      ),
    );
  }
}

class _Segment extends StatelessWidget {
  const _Segment({
    required this.label,
    required this.icon,
    required this.selected,
    required this.enabled,
    required this.onTap,
  });

  final String label;
  final IconData? icon;
  final bool selected;
  final bool enabled;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final fg = selected ? c.ink : c.inkSoft;

    return Semantics(
      button: true,
      selected: selected,
      enabled: enabled,
      child: MouseRegion(
        cursor: enabled
            ? SystemMouseCursors.click
            : SystemMouseCursors.forbidden,
        child: GestureDetector(
          onTap: enabled ? onTap : null,
          child: AnimatedContainer(
            duration: context.motion(SwadMotion.fast),
            curve: SwadMotion.standard,
            height: 36,
            decoration: BoxDecoration(
              color: selected ? c.paper : Colors.transparent,
              borderRadius: BorderRadius.circular(SwadRadius.sm + 1),
              boxShadow: selected ? SwadShadow.card : SwadShadow.none,
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                if (icon != null) ...[
                  Icon(icon, size: 14, color: fg),
                  const SizedBox(width: SwadSpacing.xs + 2),
                ],
                Flexible(
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: SwadType.caption,
                      fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
                      color: fg,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// An inline message that explains something the user must know.
///
/// The single notice treatment: an offline warning, a khata refusal, a stale
/// mirror caveat. Danger-toned notices carry an icon as well as colour, so the
/// meaning survives for a colour-blind cashier.
class SwadNotice extends StatelessWidget {
  const SwadNotice({
    super.key,
    required this.message,
    this.tone = StatusTone.info,
    this.icon,
    this.title,
    this.action,
  });

  final String message;
  final StatusTone tone;
  final IconData? icon;
  final String? title;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final resolved = c.toneOf(tone);
    final resolvedIcon = icon ??
        switch (tone) {
          StatusTone.danger => Icons.error_outline_rounded,
          StatusTone.warning => Icons.warning_amber_rounded,
          StatusTone.success => Icons.check_circle_outline_rounded,
          _ => Icons.info_outline_rounded,
        };

    return Container(
      padding: const EdgeInsets.all(SwadSpacing.md),
      decoration: BoxDecoration(
        color: resolved.bg,
        borderRadius: BorderRadius.circular(SwadRadius.md),
        border: Border.all(color: resolved.border.withValues(alpha: 0.3)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(resolvedIcon, size: 16, color: resolved.fg),
          const SizedBox(width: SwadSpacing.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (title != null) ...[
                  Text(
                    title!,
                    style: TextStyle(
                      fontSize: SwadType.caption,
                      fontWeight: FontWeight.w700,
                      color: resolved.fg,
                    ),
                  ),
                  const SizedBox(height: 2),
                ],
                Text(
                  message,
                  style: TextStyle(
                    fontSize: SwadType.caption,
                    color: resolved.fg,
                    height: 1.45,
                    fontWeight:
                        title == null ? FontWeight.w600 : FontWeight.w400,
                  ),
                ),
              ],
            ),
          ),
          if (action != null) ...[
            const SizedBox(width: SwadSpacing.sm),
            action!,
          ],
        ],
      ),
    );
  }
}
