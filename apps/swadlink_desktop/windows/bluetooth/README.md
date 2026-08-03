# Bluetooth thermal printing — implemented over a virtual COM port, unproven on hardware

`lib/transports/bluetooth.dart` is a real implementation, not a stub. Read this
before trusting it.

## How it works

Bluetooth handheld receipt printers use **Bluetooth Classic SPP** (Serial Port
Profile), not BLE. When Windows pairs an SPP device it allocates an **outgoing
virtual COM port** for it. Writing ESC/POS bytes to that port is an ordinary
serial write:

```
CreateFile(\\.\COM5) → GetCommState → SetCommState(9600 8N1)
                     → SetCommTimeouts → WriteFile → FlushFileBuffers → CloseHandle
```

Every one of those calls is in `package:win32` 6.3.0 and was verified present
before the code was written.

## Why not a Bluetooth plugin

`flutter_blue_plus` is the only maintained Flutter Bluetooth package, and its
own README says Bluetooth Classic devices — explicitly including printers —
"cannot be connected to by FlutterBluePlus". Its Windows backend
(`flutter_blue_plus_winrt`) is BLE-only. The plugin route does not exist.

The alternative would be WinRT `RfcommDeviceService` through COM interop, which
`package:win32` can reach but which needs considerably more scaffolding than the
COM-port path — and gains nothing, because Windows exposes the same RFCOMM
channel as the serial port we already write to.

## What the operator must do

`PrinterProfile.address` is a **COM port** (`COM5`), *not* a MAC address.

1. Pair the printer: Settings → Bluetooth & devices → Add device.
2. Find the port: Settings → Bluetooth → More Bluetooth options → COM Ports tab.
   Use the **Outgoing** entry.
3. Enter that port in the printer config screen.

## What is NOT verified

* **No one has run this against a real Bluetooth printer.** The byte path is a
  normal serial write and the Win32 bindings are verified, but a hardware
  round-trip has never happened. Do not report this transport as working until
  someone prints a slip with it.
* **Baud rate is assumed 9600 8N1.** That is near-universal for SPP printers,
  but a mismatch does not raise an error — it prints garbage. If a real printer
  produces noise, this is the first thing to change.
* **Pairing is not automated.** The operator reads the port from Windows. A
  future session could enumerate paired radios with `BluetoothFindFirstDevice`
  (bthprops.cpl) and map a MAC to its port automatically.

## What IS verified

`test/stub_transports_test.dart` covers the deterministic failures: an empty
address and a nonexistent port both fail cleanly rather than hanging or
silently succeeding. That proves the FFI bindings and error handling are wired
correctly. It proves nothing about ink on paper.
