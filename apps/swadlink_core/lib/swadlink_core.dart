/// Shared core for the SwadLink desktop (billing) and mobile (waiter) apps.
///
/// Pure Dart by design — no Flutter dependency — so the money math, models and
/// API contract can be verified with `dart test` on any machine, with no
/// emulator or device. Flutter-only concerns (theme, widgets) live in
/// `swadlink_ui`.
///
/// Anything in this package that mirrors server logic names its counterpart in
/// `frontend/lib/`; the two must be changed together.
library swadlink_core;

// Money — the highest-stakes code here. Ported from frontend/lib/money.ts and
// verified against it by test/money_golden_test.dart.
export 'src/money/money.dart';
export 'src/money/amount_in_words.dart';

// Domain models mirroring prisma/schema.prisma.
export 'src/models/enums.dart';
export 'src/models/models.dart';
export 'src/models/admin_models.dart';
export 'src/models/receipt.dart';
export 'src/models/json.dart' show JsonMap;

// HTTP.
export 'src/api/api_client.dart';
export 'src/api/api_exception.dart';
export 'src/api/token_store.dart';

// Typed endpoints.
export 'src/services/services.dart';
export 'src/services/admin_services.dart';

// Socket.io realtime.
export 'src/realtime/realtime_service.dart';

// Offline billing.
export 'src/offline/bill_number.dart';
export 'src/offline/outbox.dart';
// The outbox pusher lives here, not in an app: both the desktop and waiter apps
// call it, and two copies of the function that decides whether a settled bill
// can be deleted would be two chances to lose money.
export 'src/offline/outbox_pusher.dart';

// POS: cart arithmetic and the settle flow.
export 'src/pos/cart.dart';
export 'src/pos/billing_service.dart';

// Notification taxonomy and escalation. Platform plugins live in the apps;
// the routing and timing rules are here so they are testable.
export 'src/notifications/notification_channels.dart';

// Thermal printing. Pure byte generation — the transports that actually talk to
// hardware are implemented in the desktop app against PrinterTransport.
export 'src/printing/escpos.dart';
export 'src/printing/receipt_renderer.dart';
export 'src/printing/printer_transport.dart';
