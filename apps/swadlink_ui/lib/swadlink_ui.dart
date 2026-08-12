/// SwadLink shared Flutter design system.
///
/// Colours, spacing, radii and shadows are transcribed from the web app's
/// `frontend/app/globals.css` and `frontend/tailwind.config.ts` so the desktop
/// app, the mobile app and the browser render one product.
///
/// Flutter-dependent by necessity — the pure Dart logic (money, models, API,
/// printing) lives in `swadlink_core` so it stays testable without a device.
library swadlink_ui;

export 'src/theme/swad_theme.dart';
export 'src/widgets/widgets.dart';
export 'src/widgets/primitives.dart';
export 'src/widgets/brand.dart';

// POS screens. Presentational only — state is owned by the host app, so these
// can be driven by tests, by Riverpod, or by a preview harness.
export 'src/pos/pos_screen.dart';
export 'src/pos/cart_panel.dart';
export 'src/pos/settle_sheet.dart';

// Waiter and kitchen screens.
export 'src/waiter/waiter_screens.dart';
