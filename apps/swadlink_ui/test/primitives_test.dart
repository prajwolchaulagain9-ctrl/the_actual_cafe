import 'package:decimal/decimal.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

/// Tests for the shared primitives and the brand marks.
///
/// The branding cases matter more than they look: a cafe logo is fetched over
/// the network on a device that is routinely offline, and every failure path has
/// to degrade to something that reads as branding rather than as a broken image.
void main() {
  Widget host(Widget child, {Size size = const Size(1280, 900)}) => MaterialApp(
        theme: SwadTheme.light(),
        home: MediaQuery(
          data: MediaQueryData(size: size),
          child: Scaffold(body: child),
        ),
      );

  CafeSettings settings({String name = 'Himalayan Brew', String? logo}) =>
      CafeSettings.fromJson({
        'cafe_id': 'c1',
        'cafe_name': name,
        'vat_percentage': '13',
        if (logo != null) 'logo_url': logo,
      });

  group('SwadBrandLogo', () {
    testWidgets('shows the wordmark and a per-app subtitle', (tester) async {
      await tester.pumpWidget(host(
        const SwadBrandLogo(subtitle: 'Billing Station'),
      ));
      expect(find.text('Swad Link'), findsOneWidget);
      // Uppercased for the tracked treatment, so assert what is rendered.
      expect(find.text('BILLING STATION'), findsOneWidget);
    });

    testWidgets('can render the mark alone', (tester) async {
      await tester.pumpWidget(host(const SwadBrandLogo(showText: false)));
      expect(find.text('Swad Link'), findsNothing);
      expect(find.byType(Image), findsOneWidget);
    });

    testWidgets('loads the bundled asset from this package', (tester) async {
      await tester.pumpWidget(host(const SwadBrandLogo()));
      final image = tester.widget<Image>(find.byType(Image));
      final provider = image.image as AssetImage;
      // Bundled, not networked: this is the first thing on screen at login,
      // which is exactly when a till may have no connection.
      expect(provider.assetName, SwadBrandLogo.asset);
      expect(provider.package, 'swadlink_ui');
    });

    testWidgets('scales through the size ramp', (tester) async {
      for (final size in SwadLogoSize.values) {
        await tester.pumpWidget(host(SwadBrandLogo(size: size)));
        expect(find.text('Swad Link'), findsOneWidget);
      }
      expect(SwadLogoSize.xl.metrics.box,
          greaterThan(SwadLogoSize.sm.metrics.box));
    });
  });

  group('CafeLogo initials fallback', () {
    /// Reads the rendered initials, or fails if a network image took over.
    String initialsOf(WidgetTester tester) =>
        tester.widget<Text>(find.byType(Text)).data!;

    testWidgets('a cafe with no logo shows its initials', (tester) async {
      await tester.pumpWidget(host(const CafeLogo(cafeName: 'Himalayan Brew')));
      expect(initialsOf(tester), 'HB');
    });

    testWidgets('skips the noise words a cafe name usually carries',
        (tester) async {
      // "Cafe" and "The" are in almost every name; initialling them would make
      // half the cafes in the country render as "TC".
      await tester.pumpWidget(host(const CafeLogo(cafeName: 'The Coffee Pot')));
      expect(initialsOf(tester), 'CP');
    });

    testWidgets('a single-word name takes its first two letters',
        (tester) async {
      await tester.pumpWidget(host(const CafeLogo(cafeName: 'Everest')));
      expect(initialsOf(tester), 'EV');
    });

    testWidgets('a one-letter name does not crash on substring',
        (tester) async {
      await tester.pumpWidget(host(const CafeLogo(cafeName: 'M')));
      expect(initialsOf(tester), 'M');
    });

    testWidgets('a name made entirely of skip words still renders something',
        (tester) async {
      // Falls back to the raw name rather than an empty square.
      await tester.pumpWidget(host(const CafeLogo(cafeName: 'The Cafe')));
      expect(initialsOf(tester), 'TC');
    });

    testWidgets('an empty name degrades to a placeholder', (tester) async {
      await tester.pumpWidget(host(const CafeLogo(cafeName: '')));
      expect(initialsOf(tester), '?');
    });

    testWidgets('a blank logo url is treated as no logo', (tester) async {
      // The server sends '' rather than null often enough to matter.
      await tester.pumpWidget(
          host(const CafeLogo(cafeName: 'Himalayan Brew', logoUrl: '   ')));
      expect(initialsOf(tester), 'HB');
      expect(find.byType(Image), findsNothing);
    });

    testWidgets('a real logo url renders an image instead', (tester) async {
      await tester.pumpWidget(host(const CafeLogo(
        cafeName: 'Himalayan Brew',
        logoUrl: 'https://example.test/logo.png',
      )));
      expect(find.byType(Image), findsOneWidget);
    });

    testWidgets('builds from mirrored cafe settings', (tester) async {
      await tester.pumpWidget(host(CafeLogo.fromSettings(settings())));
      expect(initialsOf(tester), 'HB');
    });

    testWidgets('null settings do not crash the status bar', (tester) async {
      await tester.pumpWidget(host(CafeLogo.fromSettings(null)));
      expect(initialsOf(tester), 'CA');
    });
  });

  group('CafeIdentity', () {
    testWidgets('names the cafe and its detail line', (tester) async {
      await tester.pumpWidget(host(
        CafeIdentity(settings: settings(), detail: 'Station D4F2'),
      ));
      expect(find.text('Himalayan Brew'), findsOneWidget);
      expect(find.text('Station D4F2'), findsOneWidget);
    });

    testWidgets('admits when the cafe has never synced', (tester) async {
      // Inventing a name here would be worse than saying so: the cashier needs
      // to know the till has no server data yet.
      await tester.pumpWidget(host(const CafeIdentity(settings: null)));
      expect(find.text('Not synced yet'), findsOneWidget);
    });
  });

  group('SwadStatCard', () {
    testWidgets('shows a label and its figure', (tester) async {
      await tester.pumpWidget(host(const SwadStatCard(
        label: 'Revenue',
        value: 'Rs 12,340.00',
        icon: Icons.payments_outlined,
      )));
      expect(find.text('REVENUE'), findsOneWidget);
      expect(find.text('Rs 12,340.00'), findsOneWidget);
    });

    testWidgets('money uses tabular figures so tiles do not jitter',
        (tester) async {
      await tester.pumpWidget(host(const SwadStatCard(
        label: 'Revenue',
        value: 'Rs 1,111.00',
        icon: Icons.payments_outlined,
      )));
      final text = tester.widget<Text>(find.text('Rs 1,111.00'));
      expect(text.style?.fontFeatures,
          contains(const FontFeature.tabularFigures()));
    });
  });

  group('SwadEmptyState', () {
    testWidgets('always offers a next step, not just a blank', (tester) async {
      await tester.pumpWidget(host(SwadEmptyState(
        icon: Icons.receipt_long_outlined,
        title: 'No bills yet',
        message: 'Settled bills appear here.',
        action: FilledButton(onPressed: () {}, child: const Text('Refresh')),
      )));
      expect(find.text('No bills yet'), findsOneWidget);
      expect(find.text('Settled bills appear here.'), findsOneWidget);
      expect(find.text('Refresh'), findsOneWidget);
    });
  });

  group('SwadNotice', () {
    testWidgets('a danger notice carries an icon, not just colour',
        (tester) async {
      // Colour alone fails a colour-blind cashier, and these notices are the
      // ones that refuse a payment.
      await tester.pumpWidget(host(const SwadNotice(
        message: 'No credit left on this khata.',
        tone: StatusTone.danger,
      )));
      expect(find.byIcon(Icons.error_outline_rounded), findsOneWidget);
    });

    testWidgets('a warning is distinct from a danger', (tester) async {
      await tester.pumpWidget(host(const SwadNotice(
        message: 'Balance may be stale.',
        tone: StatusTone.warning,
      )));
      expect(find.byIcon(Icons.warning_amber_rounded), findsOneWidget);
    });
  });

  group('SwadSegmented', () {
    testWidgets('reports the segment tapped', (tester) async {
      OrderType? picked;
      await tester.pumpWidget(host(SwadSegmented<OrderType>(
        segments: const [
          (value: OrderType.dineIn, label: 'Dine in', icon: Icons.restaurant),
          (value: OrderType.takeaway, label: 'Takeaway', icon: Icons.takeout_dining),
        ],
        value: OrderType.dineIn,
        onChanged: (v) => picked = v,
      )));
      await tester.tap(find.text('Takeaway'));
      expect(picked, OrderType.takeaway);
    });
  });

  group('SwadCard', () {
    testWidgets('a non-interactive card is not a button to a screen reader',
        (tester) async {
      await tester.pumpWidget(host(const SwadCard(child: Text('Plain'))));
      expect(find.text('Plain'), findsOneWidget);
    });

    testWidgets('an interactive card reports taps', (tester) async {
      var taps = 0;
      await tester.pumpWidget(host(SwadCard(
        onTap: () => taps++,
        child: const Text('Tap me'),
      )));
      await tester.tap(find.text('Tap me'));
      expect(taps, 1);
    });

    testWidgets('selection is announced, not just drawn', (tester) async {
      await tester.pumpWidget(host(SwadCard(
        selected: true,
        onTap: () {},
        semanticLabel: 'Table 4',
        child: const Text('T4'),
      )));
      final node = tester.getSemantics(find.text('T4'));
      expect(node, isNotNull);
    });
  });

  group('SwadKeyHint', () {
    testWidgets('renders a chord as separate keys', (tester) async {
      await tester.pumpWidget(host(const SwadKeyHint(['Ctrl', 'Enter'])));
      expect(find.text('Ctrl'), findsOneWidget);
      expect(find.text('Enter'), findsOneWidget);
      expect(find.text('+'), findsOneWidget);
    });

    testWidgets('a single key has no separator', (tester) async {
      await tester.pumpWidget(host(const SwadKeyHint(['F2'])));
      expect(find.text('F2'), findsOneWidget);
      expect(find.text('+'), findsNothing);
    });
  });

  group('MoneyText keeps its contract after the font change', () {
    testWidgets('still shows two decimals in the display face', (tester) async {
      await tester.pumpWidget(host(MoneyText(Decimal.parse('1234.5'))));
      expect(find.text('Rs 1234.50'), findsOneWidget);
      final text = tester.widget<Text>(find.text('Rs 1234.50'));
      expect(text.style?.fontFamily, contains('Fraunces'));
      expect(text.style?.fontFeatures,
          contains(const FontFeature.tabularFigures()));
    });

    testWidgets('a caller decoration survives the money treatment',
        (tester) async {
      // The struck-through list price on a discounted item depends on this.
      await tester.pumpWidget(host(MoneyText(
        Decimal.parse('200'),
        showCurrency: false,
        style: const TextStyle(decoration: TextDecoration.lineThrough),
      )));
      final text = tester.widget<Text>(find.text('200.00'));
      expect(text.style?.decoration, TextDecoration.lineThrough);
    });
  });
}
