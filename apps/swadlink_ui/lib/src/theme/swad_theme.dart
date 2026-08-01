import 'package:flutter/material.dart';

/// SwadLink design tokens.
///
/// Values are transcribed verbatim from the web app's CSS custom properties in
/// `frontend/app/globals.css` and the scales in `frontend/tailwind.config.ts`,
/// so the Flutter apps and the browser render the same product rather than two
/// things that merely resemble each other.
///
/// Exposed as a [ThemeExtension] so widgets read `context.swad.saffron` instead
/// of hardcoding hex, which keeps light/dark switching automatic.
@immutable
class SwadColors extends ThemeExtension<SwadColors> {
  const SwadColors({
    required this.saffron,
    required this.saffronLight,
    required this.saffronDark,
    required this.forest,
    required this.forestLight,
    required this.forestDark,
    required this.turmeric,
    required this.turmericLight,
    required this.crimson,
    required this.crimsonLight,
    required this.ink,
    required this.inkSoft,
    required this.paper,
    required this.paperDark,
    required this.border,
    required this.borderStrong,
    required this.overlay,
  });

  /// Primary brand colour — used for emphasis, selected state, totals.
  final Color saffron;
  final Color saffronLight;
  final Color saffronDark;

  /// Success / paid / available.
  final Color forest;
  final Color forestLight;
  final Color forestDark;

  /// Warning / pending / preparing.
  final Color turmeric;
  final Color turmericLight;

  /// Destructive / cancelled / offline.
  final Color crimson;
  final Color crimsonLight;

  /// Body text and its muted variant.
  final Color ink;
  final Color inkSoft;

  /// Surfaces.
  final Color paper;
  final Color paperDark;

  final Color border;
  final Color borderStrong;
  final Color overlay;

  /// Light palette — `:root` in globals.css.
  static const light = SwadColors(
    saffron: Color(0xFF92400E),
    saffronLight: Color(0xFFFBEAD7),
    saffronDark: Color(0xFF7A3508),
    forest: Color(0xFF15803D),
    forestLight: Color(0xFFDCFCE7),
    forestDark: Color(0xFF166534),
    turmeric: Color(0xFFB45309),
    turmericLight: Color(0xFFFEF3C7),
    crimson: Color(0xFFDC2626),
    crimsonLight: Color(0xFFFEF2F2),
    ink: Color(0xFF44260F),
    inkSoft: Color(0xFF6B4220),
    paper: Color(0xFFFFFBF3),
    paperDark: Color(0xFFFBF1DF),
    border: Color(0xFFF0E3CC),
    borderStrong: Color(0xFFE0CBA3),
    overlay: Color(0x8C281608),
  );

  /// Dark palette — `.dark` in globals.css.
  ///
  /// Not a mechanical inversion: the web app deliberately lightens saffron and
  /// forest for contrast on a dark ground, and the *-light tokens become dark
  /// tints rather than pale ones.
  static const dark = SwadColors(
    saffron: Color(0xFFE08A4F),
    saffronLight: Color(0xFF3A2412),
    saffronDark: Color(0xFFF0A56E),
    forest: Color(0xFF34D399),
    forestLight: Color(0xFF0F3A29),
    forestDark: Color(0xFF6EE7B7),
    turmeric: Color(0xFFE8A020),
    turmericLight: Color(0xFF3A2A0E),
    crimson: Color(0xFFF87171),
    crimsonLight: Color(0xFF3A1715),
    ink: Color(0xFFF5E9D8),
    inkSoft: Color(0xFFC9AE8C),
    paper: Color(0xFF1A130C),
    paperDark: Color(0xFF241A10),
    border: Color(0xFF3A2C1C),
    borderStrong: Color(0xFF5A4326),
    overlay: Color(0x8C281608),
  );

  @override
  SwadColors copyWith({
    Color? saffron,
    Color? saffronLight,
    Color? saffronDark,
    Color? forest,
    Color? forestLight,
    Color? forestDark,
    Color? turmeric,
    Color? turmericLight,
    Color? crimson,
    Color? crimsonLight,
    Color? ink,
    Color? inkSoft,
    Color? paper,
    Color? paperDark,
    Color? border,
    Color? borderStrong,
    Color? overlay,
  }) =>
      SwadColors(
        saffron: saffron ?? this.saffron,
        saffronLight: saffronLight ?? this.saffronLight,
        saffronDark: saffronDark ?? this.saffronDark,
        forest: forest ?? this.forest,
        forestLight: forestLight ?? this.forestLight,
        forestDark: forestDark ?? this.forestDark,
        turmeric: turmeric ?? this.turmeric,
        turmericLight: turmericLight ?? this.turmericLight,
        crimson: crimson ?? this.crimson,
        crimsonLight: crimsonLight ?? this.crimsonLight,
        ink: ink ?? this.ink,
        inkSoft: inkSoft ?? this.inkSoft,
        paper: paper ?? this.paper,
        paperDark: paperDark ?? this.paperDark,
        border: border ?? this.border,
        borderStrong: borderStrong ?? this.borderStrong,
        overlay: overlay ?? this.overlay,
      );

  @override
  SwadColors lerp(ThemeExtension<SwadColors>? other, double t) {
    if (other is! SwadColors) return this;
    return SwadColors(
      saffron: Color.lerp(saffron, other.saffron, t)!,
      saffronLight: Color.lerp(saffronLight, other.saffronLight, t)!,
      saffronDark: Color.lerp(saffronDark, other.saffronDark, t)!,
      forest: Color.lerp(forest, other.forest, t)!,
      forestLight: Color.lerp(forestLight, other.forestLight, t)!,
      forestDark: Color.lerp(forestDark, other.forestDark, t)!,
      turmeric: Color.lerp(turmeric, other.turmeric, t)!,
      turmericLight: Color.lerp(turmericLight, other.turmericLight, t)!,
      crimson: Color.lerp(crimson, other.crimson, t)!,
      crimsonLight: Color.lerp(crimsonLight, other.crimsonLight, t)!,
      ink: Color.lerp(ink, other.ink, t)!,
      inkSoft: Color.lerp(inkSoft, other.inkSoft, t)!,
      paper: Color.lerp(paper, other.paper, t)!,
      paperDark: Color.lerp(paperDark, other.paperDark, t)!,
      border: Color.lerp(border, other.border, t)!,
      borderStrong: Color.lerp(borderStrong, other.borderStrong, t)!,
      overlay: Color.lerp(overlay, other.overlay, t)!,
    );
  }
}

/// Spacing scale from `tailwind.config.ts`.
class SwadSpacing {
  const SwadSpacing._();
  static const double xs = 4;
  static const double sm = 8;
  static const double md = 12;
  static const double lg = 16;
  static const double xl = 24;
  static const double xxl = 32;
  static const double xxxl = 48;
  static const double xxxxl = 64;
}

/// Corner radii from `tailwind.config.ts`.
class SwadRadius {
  const SwadRadius._();
  static const double sm = 8;
  static const double md = 12;
  static const double lg = 16;
  static const double xl = 20;
  static const double xxl = 24;

  /// `borderRadius.pill` — 999px in CSS.
  static const double pill = 999;
}

/// Elevation from `tailwind.config.ts` boxShadow.
class SwadShadow {
  const SwadShadow._();

  static const card = [
    BoxShadow(color: Color(0x141C1208), blurRadius: 8, offset: Offset(0, 2)),
  ];

  static const elevated = [
    BoxShadow(color: Color(0x1F1C1208), blurRadius: 24, offset: Offset(0, 8)),
  ];

  static const bottomBar = [
    BoxShadow(color: Color(0x141C1208), blurRadius: 16, offset: Offset(0, -4)),
  ];
}

/// Touch-target sizing.
///
/// A waiter taps this on a moving tablet with wet hands, and a cashier hits it
/// hundreds of times a shift. 48dp is the platform minimum; POS controls go
/// larger deliberately.
class SwadSizing {
  const SwadSizing._();
  static const double minTouchTarget = 48;
  static const double posButtonHeight = 56;
  static const double menuTileMinWidth = 150;

  /// Below this width the POS collapses from two panes to a tabbed layout.
  static const double twoPaneBreakpoint = 900;
}

/// Builds the app themes.
class SwadTheme {
  const SwadTheme._();

  static ThemeData light() => _build(SwadColors.light, Brightness.light);
  static ThemeData dark() => _build(SwadColors.dark, Brightness.dark);

  static ThemeData _build(SwadColors c, Brightness brightness) {
    final base = ThemeData(brightness: brightness, useMaterial3: true);
    return base.copyWith(
      extensions: [c],
      scaffoldBackgroundColor: c.paper,
      canvasColor: c.paper,
      dividerColor: c.border,
      colorScheme: ColorScheme.fromSeed(
        seedColor: c.saffron,
        brightness: brightness,
      ).copyWith(
        primary: c.saffron,
        secondary: c.forest,
        error: c.crimson,
        surface: c.paper,
        onSurface: c.ink,
      ),
      textTheme: base.textTheme.apply(bodyColor: c.ink, displayColor: c.ink),
      appBarTheme: AppBarTheme(
        backgroundColor: c.paper,
        foregroundColor: c.ink,
        elevation: 0,
        surfaceTintColor: Colors.transparent,
      ),
      cardTheme: CardThemeData(
        color: c.paper,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(SwadRadius.lg),
          side: BorderSide(color: c.border),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: c.saffron,
          foregroundColor: Colors.white,
          minimumSize: const Size(0, SwadSizing.minTouchTarget),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(SwadRadius.md),
          ),
          textStyle: const TextStyle(fontWeight: FontWeight.bold),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: c.ink,
          minimumSize: const Size(0, SwadSizing.minTouchTarget),
          side: BorderSide(color: c.border),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(SwadRadius.md),
          ),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: c.paperDark,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(SwadRadius.md),
          borderSide: BorderSide(color: c.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(SwadRadius.md),
          borderSide: BorderSide(color: c.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(SwadRadius.md),
          borderSide: BorderSide(color: c.saffron, width: 2),
        ),
      ),
    );
  }
}

/// Convenience accessor: `context.swad.saffron`.
extension SwadThemeContext on BuildContext {
  SwadColors get swad =>
      Theme.of(this).extension<SwadColors>() ?? SwadColors.light;

  /// True when the viewport is wide enough for the POS two-pane layout.
  bool get isWide =>
      MediaQuery.sizeOf(this).width >= SwadSizing.twoPaneBreakpoint;
}
