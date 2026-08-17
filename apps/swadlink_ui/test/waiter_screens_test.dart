import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

/// Widget tests for the waiter and kitchen screens. Headless, so a regression
/// in the floor view is caught here rather than on a tablet mid-service.
void main() {
  Widget host(Widget child, {Size size = const Size(900, 1200)}) => MaterialApp(
        theme: SwadTheme.light(),
        home: MediaQuery(
          data: MediaQueryData(size: size),
          child: Scaffold(body: child),
        ),
      );

  CafeTable table({
    required String id,
    required String name,
    String status = 'available',
    int capacity = 4,
    String? floor,
    String? staffId,
  }) =>
      CafeTable.fromJson({
        'id': id,
        'name': name,
        'capacity': capacity,
        'status': status,
        'qr_token': 'q-$id',
        if (floor != null) 'floor': floor,
        if (staffId != null) 'assigned_staff_id': staffId,
      });

  group('TablesScreen', () {
    testWidgets('renders every table with its capacity', (tester) async {
      await tester.pumpWidget(host(TablesScreen(
        tables: [table(id: 't1', name: 'T-1'), table(id: 't2', name: 'T-2')],
        onTableTap: (_) {},
      )));
      expect(find.text('T-1'), findsOneWidget);
      expect(find.text('T-2'), findsOneWidget);
      expect(find.text('4'), findsNWidgets(2));
    });

    testWidgets('status is carried by a pill so it reads while walking',
        (tester) async {
      await tester.pumpWidget(host(TablesScreen(
        tables: [
          table(id: 't1', name: 'T-1'),
          table(id: 't2', name: 'T-2', status: 'occupied'),
          table(id: 't3', name: 'T-3', status: 'cleaning'),
        ],
        onTableTap: (_) {},
      )));
      expect(find.text('FREE'), findsOneWidget);
      expect(find.text('OCCUPIED'), findsOneWidget);
      expect(find.text('CLEANING'), findsOneWidget);
    });

    testWidgets('tapping a table reports it', (tester) async {
      CafeTable? tapped;
      await tester.pumpWidget(host(TablesScreen(
        tables: [table(id: 't1', name: 'T-1')],
        onTableTap: (t) => tapped = t,
      )));
      await tester.tap(find.byKey(const ValueKey('table-t1')));
      await tester.pumpAndSettle();
      expect(tapped?.id, 't1');
    });

    testWidgets('groups by floor when there is more than one', (tester) async {
      // A multi-storey cafe must not present one flat grid.
      await tester.pumpWidget(host(TablesScreen(
        tables: [
          table(id: 't1', name: 'T-1', floor: 'Ground'),
          table(id: 't2', name: 'T-2', floor: 'Terrace'),
        ],
        onTableTap: (_) {},
      )));
      expect(find.text('Ground'), findsOneWidget);
      expect(find.text('Terrace'), findsOneWidget);
    });

    testWidgets('does not show a floor heading for a single floor',
        (tester) async {
      await tester.pumpWidget(host(TablesScreen(
        tables: [table(id: 't1', name: 'T-1')],
        onTableTap: (_) {},
      )));
      expect(find.text('Main'), findsNothing);
    });

    testWidgets('marks the tables assigned to me', (tester) async {
      // A waiter needs to find their own section fast.
      await tester.pumpWidget(host(TablesScreen(
        tables: [
          table(id: 't1', name: 'T-1', staffId: 'me'),
          table(id: 't2', name: 'T-2', staffId: 'someone-else'),
        ],
        myStaffId: 'me',
        onTableTap: (_) {},
      )));
      expect(find.byIcon(Icons.person), findsOneWidget);
    });

    testWidgets('an empty floor plan says so rather than showing blank',
        (tester) async {
      await tester
          .pumpWidget(host(TablesScreen(tables: const [], onTableTap: (_) {})));
      expect(find.text('No tables set up yet'), findsOneWidget);
    });

    testWidgets('offline is surfaced on the floor view too', (tester) async {
      await tester.pumpWidget(host(TablesScreen(
        tables: [table(id: 't1', name: 'T-1')],
        isOnline: false,
        queuedCount: 2,
        onTableTap: (_) {},
      )));
      expect(find.byIcon(Icons.cloud_off), findsOneWidget);
    });

    testWidgets('loading shows a spinner', (tester) async {
      await tester.pumpWidget(host(
        TablesScreen(tables: const [], loading: true, onTableTap: (_) {}),
      ));
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });
  });

  group('NotificationInbox', () {
    AppNotification note({
      required String id,
      String eventType = 'order:ready',
      String title = 'Order ready',
      String status = 'pending',
      String createdAt = '2026-08-01T12:00:00.000Z',
      bool escalated = false,
    }) =>
        AppNotification.fromJson({
          'id': id,
          'event_type': eventType,
          'title': title,
          'message': 'Details here',
          'status': status,
          'created_at': createdAt,
          'escalated': escalated,
        });

    testWidgets('lists alerts with an acknowledge action', (tester) async {
      await tester.pumpWidget(host(NotificationInbox(
        notifications: [note(id: 'n1')],
        onAcknowledge: (_) {},
      )));
      expect(find.text('Order ready'), findsOneWidget);
      expect(find.byKey(const ValueKey('ack-n1')), findsOneWidget);
    });

    testWidgets('acknowledging reports the alert', (tester) async {
      AppNotification? acked;
      await tester.pumpWidget(host(NotificationInbox(
        notifications: [note(id: 'n1')],
        onAcknowledge: (n) => acked = n,
      )));
      await tester.tap(find.byKey(const ValueKey('ack-n1')));
      await tester.pumpAndSettle();
      expect(acked?.id, 'n1');
    });

    testWidgets('urgent unacknowledged alerts sort to the top', (tester) async {
      // The list is read under pressure; the eye must land on the right row.
      await tester.pumpWidget(host(NotificationInbox(
        notifications: [
          note(id: 'routine', createdAt: '2026-08-01T13:00:00.000Z'),
          note(
              id: 'urgent',
              eventType: 'notification:call_waiter',
              title: 'Table 7 calling',
              createdAt: '2026-08-01T12:00:00.000Z'),
        ],
        onAcknowledge: (_) {},
      )));

      final urgentY = tester
          .getTopLeft(find.byKey(const ValueKey('notification-urgent')))
          .dy;
      final routineY = tester
          .getTopLeft(find.byKey(const ValueKey('notification-routine')))
          .dy;
      // Sorts above despite being older.
      expect(urgentY, lessThan(routineY));
    });

    testWidgets('an urgent alert is visually distinct', (tester) async {
      await tester.pumpWidget(host(NotificationInbox(
        notifications: [
          note(id: 'n1', eventType: 'notification:call_waiter'),
        ],
        onAcknowledge: (_) {},
      )));
      expect(find.byIcon(Icons.priority_high), findsOneWidget);
    });

    testWidgets('an acknowledged alert shows a tick, not a button',
        (tester) async {
      await tester.pumpWidget(host(NotificationInbox(
        notifications: [note(id: 'n1', status: 'acknowledged')],
        onAcknowledge: (_) {},
      )));
      expect(find.byKey(const ValueKey('ack-n1')), findsNothing);
      expect(find.byIcon(Icons.check_circle), findsOneWidget);
    });

    testWidgets('an acknowledged alert shows who handled it', (tester) async {
      final handled = AppNotification.fromJson({
        'id': 'n1',
        'event_type': 'call_waiter',
        'title': 'Table handled',
        'message': 'Customer call resolved',
        'status': 'acknowledged',
        'created_at': '2026-08-01T12:00:00.000Z',
        'acknowledged_by_user': {'id': 'u2', 'name': 'Maya'},
      });
      await tester.pumpWidget(host(NotificationInbox(
        notifications: [handled],
        onAcknowledge: (_) {},
      )));
      expect(find.text('Handled by Maya'), findsOneWidget);
    });

    testWidgets('an escalated alert is labelled', (tester) async {
      await tester.pumpWidget(host(NotificationInbox(
        notifications: [note(id: 'n1', escalated: true)],
        onAcknowledge: (_) {},
      )));
      expect(find.text('ESCALATED'), findsOneWidget);
    });

    testWidgets('an empty inbox reassures rather than showing blank',
        (tester) async {
      await tester.pumpWidget(host(
        NotificationInbox(notifications: const [], onAcknowledge: (_) {}),
      ));
      expect(find.text('Nothing needs attention'), findsOneWidget);
    });

    testWidgets('the row being acknowledged disables its button',
        (tester) async {
      // Prevents a double-acknowledge from an impatient second tap.
      await tester.pumpWidget(host(NotificationInbox(
        notifications: [note(id: 'n1')],
        busyId: 'n1',
        onAcknowledge: (_) {},
      )));
      final btn =
          tester.widget<FilledButton>(find.byKey(const ValueKey('ack-n1')));
      expect(btn.onPressed, isNull);
    });
  });

  group('KitchenScreen', () {
    Order order({
      required String id,
      String createdAt = '2026-08-01T12:00:00.000Z',
      String tableName = 'T-7',
      String? kitchenNotes,
      String itemStatus = 'pending',
    }) =>
        Order.fromJson({
          'id': id,
          'cafe_id': 'c1',
          'status': 'confirmed',
          'order_type': 'dine_in',
          'subtotal': '370.00',
          'vat_amount': '42.57',
          'discount_amount': '0.00',
          'loyalty_discount_amount': '0.00',
          'grand_total': '370.00',
          'payment_status': 'unpaid',
          'created_at': createdAt,
          if (kitchenNotes != null) 'kitchen_notes': kitchenNotes,
          'table': {'name': tableName},
          'items': [
            {
              'id': 'i-$id',
              'menu_item_id': 'm1',
              'quantity': 2,
              'unit_price': '185.00',
              'subtotal': '370.00',
              'status': itemStatus,
              'special_instructions': 'No onions',
              'menu_item': const {'name_en': 'Chicken Momo'},
            },
          ],
        });

    testWidgets('shows tickets with quantities but no prices', (tester) async {
      await tester.pumpWidget(host(KitchenScreen(
        orders: [order(id: 'o1')],
        onItemReady: (_, __) {},
        onOrderReady: (_) {},
      )));
      expect(find.text('T-7'), findsOneWidget);
      expect(find.text('2 x Chicken Momo'), findsOneWidget);
      // Kitchen staff do not need prices; they slow the ticket down.
      expect(find.textContaining('185'), findsNothing);
      expect(find.textContaining('370'), findsNothing);
    });

    testWidgets('special instructions are emphasised', (tester) async {
      await tester.pumpWidget(host(KitchenScreen(
        orders: [order(id: 'o1')],
        onItemReady: (_, __) {},
        onOrderReady: (_) {},
      )));
      expect(find.text('No onions'), findsOneWidget);
    });

    testWidgets('oldest ticket first — it waited longest', (tester) async {
      await tester.pumpWidget(host(
        KitchenScreen(
          orders: [
            order(
                id: 'newer',
                createdAt: '2026-08-01T13:00:00.000Z',
                tableName: 'T-2'),
            order(
                id: 'older',
                createdAt: '2026-08-01T12:00:00.000Z',
                tableName: 'T-1'),
          ],
          onItemReady: (_, __) {},
          onOrderReady: (_) {},
        ),
        size: const Size(400, 1200),
      ));

      // Assert widget order rather than pixel position: the grid may lay two
      // tickets out side by side at some widths, in which case both share a y
      // and a coordinate comparison proves nothing.
      final keys = tester
          .widgetList<Container>(find.byType(Container))
          .map((w) => w.key)
          .whereType<ValueKey<String>>()
          .map((k) => k.value)
          .where((v) => v.startsWith('ticket-'))
          .toList();
      expect(keys, ['ticket-older', 'ticket-newer']);
    });

    testWidgets('marking an item ready reports it', (tester) async {
      OrderItem? marked;
      await tester.pumpWidget(host(KitchenScreen(
        orders: [order(id: 'o1')],
        onItemReady: (_, item) => marked = item,
        onOrderReady: (_) {},
      )));
      await tester.tap(find.byKey(const ValueKey('item-ready-i-o1')));
      await tester.pumpAndSettle();
      expect(marked?.id, 'i-o1');
    });

    testWidgets('an already-ready item shows a tick, not a button',
        (tester) async {
      await tester.pumpWidget(host(KitchenScreen(
        orders: [order(id: 'o1', itemStatus: 'ready')],
        onItemReady: (_, __) {},
        onOrderReady: (_) {},
      )));
      expect(find.byKey(const ValueKey('item-ready-i-o1')), findsNothing);
    });

    testWidgets('All ready reports the order', (tester) async {
      Order? done;
      await tester.pumpWidget(host(KitchenScreen(
        orders: [order(id: 'o1')],
        onItemReady: (_, __) {},
        onOrderReady: (o) => done = o,
      )));
      await tester.tap(find.byKey(const ValueKey('order-ready-o1')));
      await tester.pumpAndSettle();
      expect(done?.id, 'o1');
    });

    testWidgets('kitchen notes are shown prominently', (tester) async {
      await tester.pumpWidget(host(KitchenScreen(
        orders: [order(id: 'o1', kitchenNotes: 'Customer in a hurry')],
        onItemReady: (_, __) {},
        onOrderReady: (_) {},
      )));
      expect(find.text('Customer in a hurry'), findsOneWidget);
    });

    testWidgets('an empty queue says so', (tester) async {
      await tester.pumpWidget(host(KitchenScreen(
        orders: const [],
        onItemReady: (_, __) {},
        onOrderReady: (_) {},
      )));
      expect(find.text('No tickets'), findsOneWidget);
    });
  });
}
