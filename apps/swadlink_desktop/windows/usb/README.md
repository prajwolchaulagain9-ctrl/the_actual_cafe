# USB thermal printing — not implemented

`lib/transports/usb.dart` compiles and satisfies `PrinterTransport`, but every
method throws `UnimplementedError`. This file explains why, and what a future
session must actually do.

## Why it is not implemented

Raw ESC/POS over USB means claiming the printer's bulk OUT endpoint and writing
bytes to it. On Windows that requires one of:

1. **libusb** (`libusb-1.0.dll`) driven through `dart:ffi`. There is no Flutter
   plugin for this — `pub.dev/packages/flutter_libusb` is a 404, and
   `usb_serial` is Android OTG only. The DLL is not vendored in this repo.
2. **WinUSB** via `SetupDiGetClassDevs` / `WinUsb_Initialize`. Available in
   `package:win32`, but only works if the printer is bound to the WinUSB driver
   — which it is not by default. Rebinding requires Zadig or an INF, i.e. asking
   every cafe to replace their working printer driver.
3. **A vendor SDK** (Epson ePOS-Print, Star StarIO). Redistributable native
   libraries, per-vendor, closed source.

None of these can be added without shipping a native binary, so nothing here
pretends to work.

## Use this instead

**The System driver transport already prints to USB printers**, and does so
through the driver the cafe already installed. `SystemDriverPrinterTransport`
sends the same raw ESC/POS bytes via the spooler's `RAW` datatype — the driver
forwards them over USB without rasterising. For a USB printer with a Windows
driver, that path is strictly better than libusb: no driver rebinding, no
native dependency, and it survives Windows updates.

The USB transport only becomes worth building for printers with **no Windows
driver at all**, which in practice means unbranded imports.

## If a future session does implement it

1. Vendor `libusb-1.0.dll` (x64) under `windows/usb/` and add a CMake install
   rule in `windows/CMakeLists.txt` so it lands next to the .exe.
2. Bind `libusb_init`, `libusb_open_device_with_vid_pid`,
   `libusb_claim_interface`, `libusb_bulk_transfer`, `libusb_release_interface`,
   `libusb_close`, `libusb_exit` via `DynamicLibrary.open`.
3. Interpret `PrinterProfile.address` as `VID:PID` (e.g. `04b8:0202` for Epson)
   or `VID:PID:interface` where a device exposes several.
4. The bulk OUT endpoint is usually `0x01`, but must be discovered from the
   descriptor rather than assumed.
5. Expect `LIBUSB_ERROR_ACCESS` unless the device is bound to WinUSB. Document
   the Zadig step, or fail with a message that names it.
6. Replace the `throwsA(isA<UnimplementedError>())` assertions in
   `test/stub_transports_test.dart` with real ones — and see them fail first.
