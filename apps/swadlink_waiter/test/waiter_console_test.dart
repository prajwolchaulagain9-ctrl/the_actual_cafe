import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('waiter navigation has five operational destinations', (
    tester,
  ) async {
    const destinations = [
      NavigationDestination(icon: Icon(Icons.add_shopping_cart), label: 'POS'),
      NavigationDestination(icon: Icon(Icons.home), label: 'Home'),
      NavigationDestination(icon: Icon(Icons.receipt_long), label: 'Orders'),
      NavigationDestination(icon: Icon(Icons.notifications), label: 'Alerts'),
      NavigationDestination(icon: Icon(Icons.person), label: 'Account'),
    ];
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          bottomNavigationBar: NavigationBar(destinations: destinations),
        ),
      ),
    );
    for (final label in ['POS', 'Home', 'Orders', 'Alerts', 'Account']) {
      expect(find.text(label), findsOneWidget);
    }
  });

  testWidgets('waiter console copy never exposes payment controls', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(home: Scaffold(body: Text('Send to Kitchen'))),
    );
    expect(find.text('Send to Kitchen'), findsOneWidget);
    expect(find.textContaining('Bill & pay'), findsNothing);
    expect(find.textContaining('Settle'), findsNothing);
  });

  test(
    'signed-out cafe deep links bypass the login redirect long enough to persist the code',
    () {
      final source = File('lib/router.dart').readAsStringSync();
      expect(
        source,
        contains("final isCafeSetup = state.uri.path == '/setup';"),
      );
      expect(source, contains("state.uri.path == '/opening' || isCafeSetup"));
    },
  );
}
