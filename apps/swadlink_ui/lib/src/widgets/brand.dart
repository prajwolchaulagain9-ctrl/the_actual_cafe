import 'package:flutter/material.dart';
import 'package:swadlink_core/swadlink_core.dart';

import '../theme/swad_theme.dart';

/// The SwadLink product mark.
///
/// A port of `frontend/components/shared/BrandLogo.tsx`, down to the white plate
/// behind the artwork and the tracked "Cafe Management" line — the logo is a
/// full-bleed image, and on a cream surface it needs that plate to read as a
/// mark rather than a smudge.
///
/// The asset is bundled, never fetched: this is the first thing on screen at
/// login, which is exactly when a till may have no network.
class SwadBrandLogo extends StatelessWidget {
  const SwadBrandLogo({
    super.key,
    this.size = SwadLogoSize.md,
    this.showText = true,
    this.subtitle = 'Cafe Management',
    this.onDark = false,
  });

  final SwadLogoSize size;
  final bool showText;

  /// The tracked line under the wordmark. Each app names what it is — the till
  /// says "Billing Station", the handset says "Waiter".
  final String subtitle;

  /// Inverts the wordmark for a saffron or ink background.
  final bool onDark;

  /// The bundled asset path, for callers that need the raw image.
  static const asset = 'assets/brand/swadlink-logo.png';
  static const package = 'swadlink_ui';

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final metrics = size.metrics;

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: metrics.box,
          height: metrics.box,
          decoration: BoxDecoration(
            // Always white, in both themes: the artwork is coloured and needs a
            // neutral ground to sit on.
            color: Colors.white,
            borderRadius: BorderRadius.circular(metrics.radius),
            border: Border.all(
              color: onDark ? Colors.white.withValues(alpha: 0.15) : c.border,
            ),
          ),
          clipBehavior: Clip.antiAlias,
          child: Image.asset(
            asset,
            package: package,
            fit: BoxFit.cover,
            // A missing asset must not take the login screen down with it.
            errorBuilder: (context, error, stack) => Icon(
              Icons.coffee_rounded,
              size: metrics.box * 0.5,
              color: c.saffron,
            ),
          ),
        ),
        if (showText) ...[
          SizedBox(width: metrics.gap),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                'Swad Link',
                style: TextStyle(
                  fontFamily: SwadType.display,
                  package: package,
                  fontFamilyFallback: SwadType.fallback,
                  fontSize: metrics.text,
                  fontWeight: FontWeight.w700,
                  fontVariations: const [FontVariation('wght', 700)],
                  color: onDark ? Colors.white : c.ink,
                  letterSpacing: -0.3,
                  height: 1.1,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                subtitle.toUpperCase(),
                style: TextStyle(
                  fontSize: SwadType.micro,
                  fontWeight: FontWeight.w700,
                  letterSpacing: 1.4,
                  height: 1,
                  color: onDark
                      ? Colors.white.withValues(alpha: 0.8)
                      : c.saffron,
                ),
              ),
            ],
          ),
        ],
      ],
    );
  }
}

/// Sizes for [SwadBrandLogo], mirroring the web's sm/md/lg.
enum SwadLogoSize {
  sm,
  md,
  lg,

  /// Login screens, where the mark is the hero.
  xl;

  ({double box, double radius, double text, double gap}) get metrics =>
      switch (this) {
        SwadLogoSize.sm => (box: 32, radius: SwadRadius.sm, text: 14, gap: 8),
        SwadLogoSize.md => (box: 40, radius: SwadRadius.md, text: 16, gap: 10),
        SwadLogoSize.lg => (box: 56, radius: SwadRadius.md, text: 18, gap: 12),
        SwadLogoSize.xl => (box: 72, radius: SwadRadius.lg, text: 24, gap: 16),
      };
}

/// The cafe's own logo, once the app knows which cafe it is signed in to.
///
/// [logoUrl] comes from [CafeSettings.logoUrl], which the apps already mirror
/// to disk. Falls back to the cafe's initials — a cafe that has never uploaded a
/// logo is the common case, and an empty grey square looks like a bug.
///
/// Deliberately does NOT use the SwadLink mark as its fallback: a cashier
/// glancing at the status bar must be able to tell "this is my cafe" from "this
/// is the software", and reusing the product mark destroys that distinction.
class CafeLogo extends StatelessWidget {
  const CafeLogo({
    super.key,
    required this.cafeName,
    this.logoUrl,
    this.size = 36,
    this.borderRadius,
  });

  final String cafeName;
  final String? logoUrl;
  final double size;
  final double? borderRadius;

  /// Builds straight from mirrored settings, which is how every caller has it.
  factory CafeLogo.fromSettings(
    CafeSettings? settings, {
    double size = 36,
    double? borderRadius,
  }) =>
      CafeLogo(
        cafeName: settings?.cafeName ?? 'Cafe',
        logoUrl: settings?.logoUrl,
        size: size,
        borderRadius: borderRadius,
      );

  /// Up to two letters, skipping the noise words a cafe name usually carries.
  String get _initials {
    const skip = {'the', 'cafe', 'café', 'restaurant', 'and', '&'};
    final words = cafeName
        .split(RegExp(r'[\s\-_]+'))
        .where((w) => w.isNotEmpty && !skip.contains(w.toLowerCase()))
        .toList();
    // Every word was a skip word ("The Cafe"), so fall back to the raw name
        // rather than rendering nothing.
    final source = words.isEmpty
        ? cafeName.split(RegExp(r'\s+')).where((w) => w.isNotEmpty).toList()
        : words;
    if (source.isEmpty) return '?';
    if (source.length == 1) {
      final w = source.first;
      return (w.length == 1 ? w : w.substring(0, 2)).toUpperCase();
    }
    return '${source[0][0]}${source[1][0]}'.toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final radius = borderRadius ?? SwadRadius.sm + 2;

    final fallback = Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        // Saffron-tinted rather than grey: it reads as branding, not as a
        // failed image.
        color: c.saffronLight,
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(color: c.saffron.withValues(alpha: 0.25)),
      ),
      child: Text(
        _initials,
        style: TextStyle(
          fontSize: size * 0.36,
          fontWeight: FontWeight.w800,
          color: c.saffronDark,
          letterSpacing: 0.3,
        ),
      ),
    );

    final url = logoUrl?.trim();
    if (url == null || url.isEmpty) return fallback;

    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(color: c.border),
      ),
      clipBehavior: Clip.antiAlias,
      child: Image.network(
        url,
        fit: BoxFit.contain,
        // Flutter caches decoded network images in memory, so this costs one
        // fetch per session rather than one per rebuild. On failure — offline,
        // or a logo deleted server-side — the initials take over silently. A
        // logo is decoration; it must never look like an error.
        errorBuilder: (context, error, stack) => fallback,
        loadingBuilder: (context, child, progress) =>
            progress == null ? child : fallback,
      ),
    );
  }
}

/// The cafe's identity as a single line: logo, name, and an optional detail.
///
/// Used in the till's status bar and the waiter's header so both apps answer
/// "which cafe am I signed in to" the same way.
class CafeIdentity extends StatelessWidget {
  const CafeIdentity({
    super.key,
    required this.settings,
    this.detail,
    this.logoSize = 32,
    this.compact = false,
  });

  final CafeSettings? settings;

  /// A second line — the station code, the signed-in staff member.
  final String? detail;
  final double logoSize;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final name = settings?.cafeName;

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        CafeLogo.fromSettings(settings, size: logoSize),
        SizedBox(width: compact ? SwadSpacing.sm : SwadSpacing.md - 2),
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              // Before the first sync there is no cafe name to show, and
              // inventing one would be worse than admitting it.
              name ?? 'Not synced yet',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: compact ? SwadType.bodySmall : SwadType.body,
                fontWeight: FontWeight.w700,
                color: name == null ? c.inkSoft : c.ink,
                letterSpacing: -0.1,
              ),
            ),
            if (detail != null)
              Text(
                detail!,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: SwadType.micro,
                  fontWeight: FontWeight.w600,
                  color: c.inkSoft,
                  letterSpacing: 0.2,
                ),
              ),
          ],
        ),
      ],
    );
  }
}
