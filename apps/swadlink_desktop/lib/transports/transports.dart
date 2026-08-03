/// Thermal printer transports for the desktop (billing) app.
///
/// One implementation per `PrinterConnection` enum value from swadlink_core.
/// Import the barrel; do not reach into the individual files from app code.
library;

export 'network.dart';
export 'system_driver.dart';
export 'usb.dart';
export 'bluetooth.dart';
