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

  /// Light palette — Warm Earth Tone POS Theme.
  /// Matches 4-band reference: pale cream → wheat tan → terracotta → brick rose.
  static const light = SwadColors(
    saffron: Color(0xFFD4703A),       // terracotta/orange — primary CTA
    saffronLight: Color(0xFFFFF3DC),  // pale cream tint — hover/selected bg
    saffronDark: Color(0xFFAA3C3C),   // brick rose — pressed / dark variant
    forest: Color(0xFF5A7A40),        // olive green — success / paid
    forestLight: Color(0xFFEAF0DC),   // pale green tint
    forestDark: Color(0xFF3D5A28),    // deep green
    turmeric: Color(0xFFC4882A),      // warm amber — warning / pending
    turmericLight: Color(0xFFFFF0C8), // pale amber tint
    crimson: Color(0xFFAA3C3C),       // brick rose — destructive / cancelled
    crimsonLight: Color(0xFFFAE8E8),  // pale rose tint
    ink: Color(0xFF2A1A08),           // deep warm brown — body text
    inkSoft: Color(0xFF6E4E28),       // warm mid-brown — muted/secondary text
    paper: Color(0xFFFFFBF0),         // warm white — card surfaces
    paperDark: Color(0xFFFFF3DC),     // pale cream yellow — page background
    border: Color(0xFFDEB878),        // wheat tan — card borders
    borderStrong: Color(0xFFC49848),  // deeper wheat — focused borders
    overlay: Color(0x642A1A08),       // warm brown overlay
  );

  /// Dark palette — Warm Earth Dark POS Theme.
  static const dark = SwadColors(
    saffron: Color(0xFFE07040),       // terracotta
    saffronLight: Color(0xFF3A2010),  // dark warm bg for selected
    saffronDark: Color(0xFFEA9060),   // lighter terracotta for dark mode
    forest: Color(0xFF6AAA58),        // muted green
    forestLight: Color(0xFF1A3010),   // dark green tint
    forestDark: Color(0xFF8ACF78),    // bright green
    turmeric: Color(0xFFD4973A),      // warm amber
    turmericLight: Color(0xFF3A2A08), // dark amber tint
    crimson: Color(0xFFD06060),       // muted brick red
    crimsonLight: Color(0xFF3A1010),  // dark red tint
    ink: Color(0xFFFEF6E4),           // cream white — body text
    inkSoft: Color(0xFFE8C98A),       // wheat — muted text
    paper: Color(0xFF1C1008),         // very dark warm brown
    paperDark: Color(0xFF2A1A0A),     // dark page surface
    border: Color(0xFF4A3020),        // dark warm border
    borderStrong: Color(0xFF6A4830),  // stronger dark border
    overlay: Color(0x992C1F14),       // warm dark overlay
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

  /// Resolves a [StatusTone] to a background/foreground/border triple.
  ///
  /// Single source of truth: a status pill, a highlighted row, a banner and a
  /// KPI tile must all express "warning" identically, or the same state reads as
  /// two different things on two screens.
  ToneColors toneOf(StatusTone tone) => switch (tone) {
        StatusTone.success => (bg: forestLight, fg: forestDark, border: forest),
        StatusTone.warning => (bg: turmericLight, fg: turmeric, border: turmeric),
        StatusTone.danger => (bg: crimsonLight, fg: crimson, border: crimson),
        StatusTone.info => (bg: saffronLight, fg: saffronDark, border: saffron),
        StatusTone.neutral => (bg: paperDark, fg: inkSoft, border: border),
      };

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

  /// Flush against the surface — for a resting card that should read as part of
  /// the page rather than floating above it.
  static const none = <BoxShadow>[];

  /// A card lifting under the cursor. Paired with [SwadMotion.fast], this is
  /// what makes a desktop grid feel alive without any layout movement.
  static const hover = [
    BoxShadow(color: Color(0x1A1C1208), blurRadius: 14, offset: Offset(0, 4)),
  ];

  /// A dialog or menu — the top of the stack.
  static const overlay = [
    BoxShadow(color: Color(0x291C1208), blurRadius: 40, offset: Offset(0, 16)),
    BoxShadow(color: Color(0x0F1C1208), blurRadius: 6, offset: Offset(0, 2)),
  ];

  /// A right-hand pane separating itself from the content it sits beside.
  static const sidePanel = [
    BoxShadow(color: Color(0x0F1C1208), blurRadius: 20, offset: Offset(-4, 0)),
  ];
}

/// Semantic meaning for a status colour.
///
/// Lives in the theme layer, not the widget layer, so a pill, a row highlight,
/// a banner and a KPI tile all resolve the same meaning to the same colours.
/// Declared here rather than in widgets.dart because [SwadColors.toneOf] needs
/// it and the theme file must not import widgets.
enum StatusTone { success, warning, danger, info, neutral }

/// Resolved foreground/background pair for a [StatusTone].
typedef ToneColors = ({Color bg, Color fg, Color border});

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

  /// Above this width the till can afford three panes (orders, menu, cart).
  /// A 1366×768 laptop — the cheapest thing a cafe will run this on — clears it.
  static const double threePaneBreakpoint = 1180;

  // ── Desktop chrome ──────────────────────────────────────────────────────
  /// Height of the till's top status strip.
  static const double statusBarHeight = 44;

  /// Width of the labelled navigation rail. Wide enough for a real word under
  /// the icon: an icon-only rail makes staff guess, and they guess wrong.
  static const double navRailWidth = 92;

  /// Width of the active-orders rail on the POS.
  static const double ordersRailWidth = 264;

  /// Width of the cart pane on a till. Fits "Rs 12,345.67" plus a stepper
  /// without wrapping, which is the constraint that actually sets this number.
  static const double cartPaneWidth = 404;
}

/// Animation durations and curves.
///
/// One rhythm for the whole product. Values sit in the 150–300 ms band that
/// reads as responsive rather than sluggish; exits are deliberately faster than
/// entrances so dismissing something never feels like waiting.
class SwadMotion {
  const SwadMotion._();

  /// Hover, press, colour and border changes.
  static const Duration fast = Duration(milliseconds: 120);

  /// The default for most state changes.
  static const Duration base = Duration(milliseconds: 180);

  /// Panel and sheet entrances.
  static const Duration slow = Duration(milliseconds: 260);

  /// Exit ≈ 65% of entrance.
  static const Duration exit = Duration(milliseconds: 120);

  static const Curve enter = Curves.easeOutCubic;
  static const Curve leave = Curves.easeInCubic;
  static const Curve standard = Curves.easeInOutCubic;

  /// Per-item stagger for list and grid reveals.
  static const Duration stagger = Duration(milliseconds: 35);
}

/// Type scale.
///
/// A till is read at arm's length under bad lighting, so the money sizes are
/// deliberately larger than the Material defaults would give. Money always
/// carries [FontFeature.tabularFigures] so a column of prices aligns and a
/// changing total does not shift its neighbours.
class SwadType {
  const SwadType._();

  /// UI and body text. Mirrors `font-jakarta` on the web's `<body>`.
  static const String ui = 'PlusJakartaSans';

  /// Display face for headings and money. Mirrors the web's `font-fraunces`,
  /// which the POS uses on "Current Order" and the Total row.
  static const String display = 'Fraunces';

  /// Devanagari fallback so Nepali item names render instead of tofu boxes.
  static const String devanagari = 'NotoSansDevanagari';

  /// Fonts ship inside the swadlink_ui package, so every [TextStyle] that names
  /// a family must also name the package or Flutter looks in the host app's
  /// manifest and silently falls back.
  static const String package = 'swadlink_ui';

  /// Applied to every text style: Latin from the chosen face, Devanagari from
  /// Noto. Without this a Nepali menu item renders as boxes even though the
  /// English one beside it is perfect.
  static const List<String> fallback = [devanagari];

  static const List<FontFeature> tabular = [FontFeature.tabularFigures()];

  /// The canonical style for an amount of money.
  ///
  /// Fraunces at a real weight, tabular figures so a column of prices aligns and
  /// a ticking total never nudges its neighbours. Every money figure in both apps
  /// should come from here rather than assembling its own [TextStyle].
  static TextStyle money({
    required double size,
    required Color color,
    FontWeight weight = FontWeight.w700,
  }) =>
      TextStyle(
        fontFamily: display,
        package: package,
        fontFamilyFallback: fallback,
        fontSize: size,
        fontWeight: weight,
        color: color,
        fontFeatures: tabular,
        // Variable font: without an explicit variation the weight axis stays at
        // its default and `fontWeight` alone does nothing visible.
        fontVariations: [FontVariation('wght', weight.value.toDouble())],
        letterSpacing: -0.2,
      );

  /// The grand total on a settle screen — the largest number in the product.
  static const double moneyHero = 40;

  /// A cart total or amount due.
  static const double moneyLarge = 26;

  /// A KPI value or line total.
  static const double moneyMedium = 18;

  static const double title = 18;
  static const double subtitle = 15;
  static const double body = 14;
  static const double bodySmall = 13;
  static const double caption = 12;

  /// Section headers and pill labels — always paired with a letterSpacing bump,
  /// because small uppercase text without tracking is genuinely hard to read.
  static const double overline = 11;
  static const double micro = 10;
}

/// Layout density.
///
/// A till shows more rows than a phone at the same physical size, and the
/// numbers below are what "dense but not cramped" works out to. Row heights
/// stay ≥44 so a touchscreen till is still usable with a finger.
class SwadDensity {
  const SwadDensity._();

  /// Height of a row in a list or table.
  static const double rowHeight = 46;

  /// Height of a compact table row (recent bills, order history).
  static const double rowHeightCompact = 40;

  /// Inner padding of a card on a desktop surface.
  static const double cardPadding = SwadSpacing.lg;

  /// Inner padding of a dense card (a KPI tile, a cart line).
  static const double cardPaddingTight = SwadSpacing.md;

  /// Gap between cards in a dashboard grid.
  static const double gridGap = SwadSpacing.md;
}

/// Builds the app themes.
class SwadTheme {
  const SwadTheme._();

  static ThemeData light() => _build(SwadColors.light, Brightness.light);
  static ThemeData dark() => _build(SwadColors.dark, Brightness.dark);

  static ThemeData _build(SwadColors c, Brightness brightness) {
    final base = ThemeData(brightness: brightness, useMaterial3: true);

    // The web pairs Plus Jakarta Sans for UI with Fraunces for display and
    // money (frontend/app/layout.tsx). Both ship bundled in this package —
    // see pubspec.yaml — so the apps render the same faces as the browser and
    // keep doing so offline.
    //
    // Every style names the package: a font asset declared in a package is not
    // found by family name alone, it silently falls back to the platform face.
    // Devanagari falls through to Noto so a Nepali menu item never renders as
    // tofu boxes beside a perfect English one.
    TextStyle ui(
      TextStyle? s, {
      required FontWeight weight,
      required Color color,
      double? spacing,
    }) =>
        (s ?? const TextStyle()).copyWith(
          fontFamily: SwadType.ui,
          package: SwadType.package,
          fontFamilyFallback: SwadType.fallback,
          fontWeight: weight,
          // Variable font: fontWeight alone does not move the wght axis.
          fontVariations: [FontVariation('wght', weight.value.toDouble())],
          color: color,
          letterSpacing: spacing,
        );

    /// Headings use the display face, matching the web's `font-fraunces`
    /// headings. Tighter tracking because Fraunces is wide at large sizes.
    TextStyle display(
      TextStyle? s, {
      required FontWeight weight,
      required Color color,
    }) =>
        (s ?? const TextStyle()).copyWith(
          fontFamily: SwadType.display,
          package: SwadType.package,
          fontFamilyFallback: SwadType.fallback,
          fontWeight: weight,
          fontVariations: [FontVariation('wght', weight.value.toDouble())],
          color: color,
          letterSpacing: -0.4,
        );

    TextTheme applyFont(TextTheme t) => t.copyWith(
          displayLarge:  display(t.displayLarge,  weight: FontWeight.w700, color: c.ink),
          displayMedium: display(t.displayMedium, weight: FontWeight.w700, color: c.ink),
          displaySmall:  display(t.displaySmall,  weight: FontWeight.w700, color: c.ink),
          headlineLarge: display(t.headlineLarge, weight: FontWeight.w700, color: c.ink),
          headlineMedium:display(t.headlineMedium,weight: FontWeight.w600, color: c.ink),
          headlineSmall: display(t.headlineSmall, weight: FontWeight.w600, color: c.ink),
          titleLarge:    ui(t.titleLarge,   weight: FontWeight.w700, color: c.ink, spacing: -0.2),
          titleMedium:   ui(t.titleMedium,  weight: FontWeight.w600, color: c.ink),
          titleSmall:    ui(t.titleSmall,   weight: FontWeight.w600, color: c.ink),
          bodyLarge:     ui(t.bodyLarge,    weight: FontWeight.w400, color: c.ink),
          bodyMedium:    ui(t.bodyMedium,   weight: FontWeight.w400, color: c.ink),
          bodySmall:     ui(t.bodySmall,    weight: FontWeight.w400, color: c.inkSoft),
          labelLarge:    ui(t.labelLarge,   weight: FontWeight.w700, color: c.ink, spacing: 0.1),
          labelMedium:   ui(t.labelMedium,  weight: FontWeight.w600, color: c.ink),
          labelSmall:    ui(t.labelSmall,   weight: FontWeight.w600, color: c.inkSoft, spacing: 0.5),
        );

    /// Shorthand for the component themes below, which need a concrete style
    /// rather than a copyWith of an existing one.
    TextStyle uiStyle(double size, FontWeight weight, Color color,
            {double? spacing}) =>
        ui(TextStyle(fontSize: size), weight: weight, color: color, spacing: spacing);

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
      textTheme: applyFont(base.textTheme),
      primaryTextTheme: applyFont(base.primaryTextTheme),
      appBarTheme: AppBarTheme(
        backgroundColor: c.paper,
        foregroundColor: c.ink,
        elevation: 0,
        surfaceTintColor: Colors.transparent,
        titleTextStyle: display(
          const TextStyle(fontSize: SwadType.title),
          weight: FontWeight.w700,
          color: c.ink,
        ),
      ),
      navigationRailTheme: NavigationRailThemeData(
        // Matches the web staff shell, which is bg-paper with a right border —
        // not the darker inset the earlier value implied.
        backgroundColor: c.paper,
        selectedIconTheme: IconThemeData(color: c.saffron, size: 22),
        unselectedIconTheme: IconThemeData(color: c.inkSoft, size: 22),
        selectedLabelTextStyle: uiStyle(
            SwadType.overline, FontWeight.w700, c.saffron, spacing: 0.2),
        unselectedLabelTextStyle:
            uiStyle(SwadType.overline, FontWeight.w600, c.inkSoft),
        indicatorColor: c.saffronLight,
        indicatorShape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(SwadRadius.md),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: c.paper,
        indicatorColor: c.saffronLight,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        height: 64,
        labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
        iconTheme: WidgetStateProperty.resolveWith((states) => IconThemeData(
              size: 24,
              color: states.contains(WidgetState.selected) ? c.saffron : c.inkSoft,
            )),
        labelTextStyle: WidgetStateProperty.resolveWith((states) => uiStyle(
              SwadType.overline,
              states.contains(WidgetState.selected)
                  ? FontWeight.w700
                  : FontWeight.w600,
              states.contains(WidgetState.selected) ? c.saffron : c.inkSoft,
              spacing: 0.2,
            )),
      ),
      cardTheme: CardThemeData(
        color: c.paper,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(SwadRadius.lg),
          side: BorderSide(color: c.border),
        ),
        shadowColor: const Color(0x0A1C1208),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: c.saffron,
          foregroundColor: Colors.white,
          disabledBackgroundColor: c.border,
          // Not the default 0.38 grey-on-grey: a disabled POS button must still
          // be readable, because its label is often the reason it is disabled.
          disabledForegroundColor: c.inkSoft,
          minimumSize: const Size(0, SwadSizing.minTouchTarget),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(SwadRadius.md),
          ),
          textStyle: uiStyle(
              SwadType.body, FontWeight.w700, Colors.white, spacing: 0.1),
          elevation: 0,
        ).copyWith(
          // Desktop: the cursor is the primary pointer, so hover has to be a
          // real state rather than an afterthought.
          overlayColor: WidgetStateProperty.resolveWith((states) {
            if (states.contains(WidgetState.pressed)) {
              return Colors.black.withValues(alpha: 0.12);
            }
            if (states.contains(WidgetState.hovered)) {
              return Colors.white.withValues(alpha: 0.10);
            }
            return null;
          }),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: c.ink,
          disabledForegroundColor: c.inkSoft.withValues(alpha: 0.5),
          minimumSize: const Size(0, SwadSizing.minTouchTarget),
          side: BorderSide(color: c.borderStrong),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(SwadRadius.md),
          ),
          textStyle: uiStyle(SwadType.body, FontWeight.w600, c.ink),
        ).copyWith(
          backgroundColor: WidgetStateProperty.resolveWith((states) =>
              states.contains(WidgetState.hovered) ? c.paperDark : null),
          side: WidgetStateProperty.resolveWith((states) {
            if (states.contains(WidgetState.disabled)) {
              return BorderSide(color: c.border);
            }
            if (states.contains(WidgetState.hovered)) {
              return BorderSide(color: c.saffron.withValues(alpha: 0.5));
            }
            return BorderSide(color: c.borderStrong);
          }),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: c.saffron,
          textStyle: uiStyle(SwadType.body, FontWeight.w600, c.saffron),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(SwadRadius.md),
          ),
        ),
      ),
      iconButtonTheme: IconButtonThemeData(
        style: IconButton.styleFrom(
          foregroundColor: c.inkSoft,
          highlightColor: c.saffronLight,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(SwadRadius.sm),
          ),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: c.paper,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(SwadRadius.md),
          borderSide: BorderSide(color: c.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(SwadRadius.md),
          borderSide: BorderSide(color: c.borderStrong),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(SwadRadius.md),
          borderSide: BorderSide(color: c.saffron, width: 2),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(SwadRadius.md),
          borderSide: BorderSide(color: c.crimson),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(SwadRadius.md),
          borderSide: BorderSide(color: c.crimson, width: 2),
        ),
        labelStyle: uiStyle(SwadType.body, FontWeight.w500, c.inkSoft),
        floatingLabelStyle: uiStyle(SwadType.caption, FontWeight.w600, c.saffron),
        hintStyle: uiStyle(SwadType.body, FontWeight.w400,
            c.inkSoft.withValues(alpha: 0.7)),
        helperStyle: uiStyle(SwadType.caption, FontWeight.w400, c.inkSoft),
        errorStyle: uiStyle(SwadType.caption, FontWeight.w600, c.crimson),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      ),
      dropdownMenuTheme: DropdownMenuThemeData(
        menuStyle: MenuStyle(
          backgroundColor: WidgetStatePropertyAll(c.paper),
          surfaceTintColor: const WidgetStatePropertyAll(Colors.transparent),
          shape: WidgetStatePropertyAll(RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(SwadRadius.md),
            side: BorderSide(color: c.border),
          )),
        ),
      ),
      popupMenuTheme: PopupMenuThemeData(
        color: c.paper,
        surfaceTintColor: Colors.transparent,
        elevation: 8,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(SwadRadius.md),
          side: BorderSide(color: c.border),
        ),
        textStyle: uiStyle(SwadType.bodySmall, FontWeight.w500, c.ink),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: c.paper,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(SwadRadius.xl),
          side: BorderSide(color: c.border),
        ),
        titleTextStyle: display(const TextStyle(fontSize: SwadType.title),
            weight: FontWeight.w700, color: c.ink),
        contentTextStyle: uiStyle(SwadType.bodySmall, FontWeight.w400, c.ink),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: c.paper,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        modalBarrierColor: c.overlay,
        shape: const RoundedRectangleBorder(
          borderRadius:
              BorderRadius.vertical(top: Radius.circular(SwadRadius.xxl)),
        ),
      ),
      // A till runs at 1366×768 with long lists; an always-visible thumb tells
      // the cashier there is more menu below the fold.
      scrollbarTheme: ScrollbarThemeData(
        thumbColor: WidgetStateProperty.resolveWith((states) =>
            states.contains(WidgetState.hovered)
                ? c.borderStrong
                : c.border),
        thickness: const WidgetStatePropertyAll(8),
        radius: const Radius.circular(SwadRadius.sm),
        crossAxisMargin: 2,
      ),
      chipTheme: ChipThemeData(
        backgroundColor: c.paperDark,
        selectedColor: c.saffron,
        side: BorderSide(color: c.border),
        labelStyle: uiStyle(SwadType.caption, FontWeight.w700, c.ink),
        secondaryLabelStyle:
            uiStyle(SwadType.caption, FontWeight.w700, Colors.white),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(SwadRadius.pill),
        ),
      ),
      progressIndicatorTheme: ProgressIndicatorThemeData(
        color: c.saffron,
        linearTrackColor: c.paperDark,
        circularTrackColor: c.paperDark,
      ),
      switchTheme: SwitchThemeData(
        thumbColor: WidgetStateProperty.resolveWith((states) =>
            states.contains(WidgetState.selected) ? Colors.white : c.paper),
        trackColor: WidgetStateProperty.resolveWith((states) =>
            states.contains(WidgetState.selected) ? c.forest : c.borderStrong),
        trackOutlineColor: WidgetStateProperty.resolveWith((states) =>
            states.contains(WidgetState.selected) ? c.forest : c.borderStrong),
      ),
      listTileTheme: ListTileThemeData(
        iconColor: c.inkSoft,
        titleTextStyle: uiStyle(SwadType.bodySmall, FontWeight.w600, c.ink),
        subtitleTextStyle: uiStyle(SwadType.caption, FontWeight.w400, c.inkSoft),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(SwadRadius.md),
        ),
      ),
      // The saffron ring is the one focus affordance in the product. Never
      // remove it: the till is operated by keyboard during a rush.
      focusColor: c.saffron.withValues(alpha: 0.12),
      hoverColor: c.saffronLight.withValues(alpha: 0.5),
      splashFactory: InkSparkle.splashFactory,
      snackBarTheme: SnackBarThemeData(
        backgroundColor: c.ink,
        contentTextStyle:
            uiStyle(SwadType.bodySmall, FontWeight.w500, c.paper),
        actionTextColor: c.saffronDark,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(SwadRadius.md)),
        behavior: SnackBarBehavior.floating,
        insetPadding: const EdgeInsets.all(SwadSpacing.lg),
      ),
      dividerTheme: DividerThemeData(color: c.border, thickness: 1, space: 1),
      tooltipTheme: TooltipThemeData(
        decoration: BoxDecoration(
          color: c.ink,
          borderRadius: BorderRadius.circular(SwadRadius.sm),
        ),
        textStyle: uiStyle(SwadType.caption, FontWeight.w500, c.paper),
        waitDuration: const Duration(milliseconds: 500),
        padding: const EdgeInsets.symmetric(
            horizontal: SwadSpacing.sm, vertical: SwadSpacing.xs),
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

  /// True when there is room for the till's third pane (the active-orders rail).
  bool get isExtraWide =>
      MediaQuery.sizeOf(this).width >= SwadSizing.threePaneBreakpoint;

  /// Honours the OS "reduce motion" setting.
  ///
  /// Checked before any decorative animation. Motion that carries meaning — a
  /// panel sliding from its trigger — still runs, just instantly.
  bool get reduceMotion => MediaQuery.disableAnimationsOf(this);

  /// A duration that collapses to zero when the user has asked for less motion.
  Duration motion(Duration d) => reduceMotion ? Duration.zero : d;
}
