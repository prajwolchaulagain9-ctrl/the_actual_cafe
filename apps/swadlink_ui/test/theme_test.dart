import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

/// The design system must match `frontend/app/globals.css` exactly. A drift
/// here is how the apps stop looking like the same product as the web app.
void main() {
  group('SwadColors mirror frontend/app/globals.css', () {
    test('light palette matches :root', () {
      const c = SwadColors.light;
      expect(c.saffron, const Color(0xFF92400E));
      expect(c.saffronLight, const Color(0xFFFBEAD7));
      expect(c.saffronDark, const Color(0xFF7A3508));
      expect(c.forest, const Color(0xFF15803D));
      expect(c.forestLight, const Color(0xFFDCFCE7));
      expect(c.forestDark, const Color(0xFF166534));
      expect(c.turmeric, const Color(0xFFB45309));
      expect(c.turmericLight, const Color(0xFFFEF3C7));
      expect(c.crimson, const Color(0xFFDC2626));
      expect(c.crimsonLight, const Color(0xFFFEF2F2));
      expect(c.ink, const Color(0xFF44260F));
      expect(c.inkSoft, const Color(0xFF6B4220));
      expect(c.paper, const Color(0xFFFFFBF3));
      expect(c.paperDark, const Color(0xFFFBF1DF));
      expect(c.border, const Color(0xFFF0E3CC));
      expect(c.borderStrong, const Color(0xFFE0CBA3));
    });

    test('dark palette matches .dark', () {
      const c = SwadColors.dark;
      expect(c.saffron, const Color(0xFFE08A4F));
      expect(c.saffronLight, const Color(0xFF3A2412));
      expect(c.forest, const Color(0xFF34D399));
      expect(c.turmeric, const Color(0xFFE8A020));
      expect(c.crimson, const Color(0xFFF87171));
      expect(c.ink, const Color(0xFFF5E9D8));
      expect(c.inkSoft, const Color(0xFFC9AE8C));
      expect(c.paper, const Color(0xFF1A130C));
      expect(c.paperDark, const Color(0xFF241A10));
      expect(c.border, const Color(0xFF3A2C1C));
      expect(c.borderStrong, const Color(0xFF5A4326));
    });

    test('overlay carries the same alpha as the CSS rgba', () {
      // --overlay: rgba(40, 22, 8, 0.55)
      expect((SwadColors.light.overlay.r * 255.0).round(), 40);
      expect((SwadColors.light.overlay.g * 255.0).round(), 22);
      expect((SwadColors.light.overlay.b * 255.0).round(), 8);
      expect(SwadColors.light.overlay.a, closeTo(0.55, 0.01));
    });

    test('light and dark are genuinely different', () {
      expect(SwadColors.light.paper, isNot(SwadColors.dark.paper));
      expect(SwadColors.light.ink, isNot(SwadColors.dark.ink));
    });
  });

  group('spacing and radii mirror tailwind.config.ts', () {
    test('spacing scale', () {
      expect(SwadSpacing.xs, 4);
      expect(SwadSpacing.sm, 8);
      expect(SwadSpacing.md, 12);
      expect(SwadSpacing.lg, 16);
      expect(SwadSpacing.xl, 24);
      expect(SwadSpacing.xxl, 32);
      expect(SwadSpacing.xxxl, 48);
      expect(SwadSpacing.xxxxl, 64);
    });

    test('radius scale', () {
      expect(SwadRadius.sm, 8);
      expect(SwadRadius.md, 12);
      expect(SwadRadius.lg, 16);
      expect(SwadRadius.xl, 20);
      expect(SwadRadius.xxl, 24);
      expect(SwadRadius.pill, 999);
    });
  });

  group('ThemeExtension wiring', () {
    testWidgets('context.swad resolves from the light theme', (tester) async {
      SwadColors? seen;
      await tester.pumpWidget(
        MaterialApp(
          theme: SwadTheme.light(),
          home: Builder(
            builder: (context) {
              seen = context.swad;
              return const SizedBox();
            },
          ),
        ),
      );
      expect(seen, isNotNull);
      expect(seen!.saffron, const Color(0xFF92400E));
    });

    testWidgets('context.swad resolves from the dark theme', (tester) async {
      SwadColors? seen;
      await tester.pumpWidget(
        MaterialApp(
          theme: SwadTheme.dark(),
          home: Builder(
            builder: (context) {
              seen = context.swad;
              return const SizedBox();
            },
          ),
        ),
      );
      expect(seen!.paper, const Color(0xFF1A130C));
    });

    testWidgets('a theme without the extension falls back instead of crashing',
        (tester) async {
      // Defensive: a screen shown before the theme is installed (e.g. an early
      // error dialog) must not throw a null-check error.
      SwadColors? seen;
      await tester.pumpWidget(
        MaterialApp(
          theme: ThemeData.light(),
          home: Builder(
            builder: (context) {
              seen = context.swad;
              return const SizedBox();
            },
          ),
        ),
      );
      expect(seen, SwadColors.light);
    });

    test('lerp stays within the palette at the endpoints', () {
      final mid = SwadColors.light.lerp(SwadColors.dark, 0.0);
      expect(mid.saffron, SwadColors.light.saffron);
      final end = SwadColors.light.lerp(SwadColors.dark, 1.0);
      expect(end.saffron, SwadColors.dark.saffron);
    });

    test('theme surfaces use the paper palette, not Material defaults', () {
      final t = SwadTheme.light();
      expect(t.scaffoldBackgroundColor, SwadColors.light.paper);
      expect(t.colorScheme.primary, SwadColors.light.saffron);
      expect(t.colorScheme.error, SwadColors.light.crimson);
    });
  });
}
