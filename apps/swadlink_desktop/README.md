# swadlink_desktop

The billing station: Windows POS, ESC/POS thermal printing, and a cash drawer —
the three things a browser cannot do, which is why this app exists.

## Run

```bash
# Flutter is not on PATH on the current dev machine
export PATH="/c/Users/User/develop/flutter/bin:$PATH"

cd apps/swadlink_desktop
flutter run -d windows --dart-define=SWADLINK_HOST=http://192.168.1.71:3000
```

`SWADLINK_HOST` is an **origin**, not the `/api/v1` base. The app appends
`/api/v1` for REST and uses the bare origin for Socket.io, which attaches at the
root. Passing the REST base breaks live updates silently — login works, orders
submit, and only notifications go missing.

Default is `http://localhost:3000`, which is right for a till on the same machine
as the backend.

## Package a release

```powershell
powershell -ExecutionPolicy Bypass -File tool\package_windows.ps1 -Host http://192.168.1.71:3000
```

Runs analyze + tests, builds, and zips the **whole** Release directory. Shipping
the `.exe` alone produces a binary that dies on launch with no error dialog.

## Printer transports

One implementation per `PrinterConnection` value. They are not equally proven,
and the difference matters:

| Transport | Status | Verified how |
|---|---|---|
| **Network** (`host:9100`) | Working | Byte-exact assertion against a local `ServerSocket` — the receipt arriving at the socket is compared byte for byte with `EscPos` output |
| **System driver** | Working | Real `OpenPrinter`/`WritePrinter` calls; a nonexistent printer name fails deterministically. Whether ink reached paper is not observable from Dart |
| **Bluetooth** (COM port) | Implemented, **unproven on hardware** | Deterministic failures only. See `windows/bluetooth/README.md` |
| **USB** | **Not implemented** | Refused up front with a message naming the alternative. Use System driver instead — see `windows/usb/README.md` |

The address field means something different per transport:

- Network — `192.168.1.50:9100`
- System driver — the Windows printer name, exactly as in Settings → Printers
- Bluetooth — the **outgoing COM port** Windows creates when you pair (e.g.
  `COM5`), **not** a MAC address
- USB — unused

### Why not the `printing` package

It takes a `pw.Document`, rasterises it with pdfium and hands the driver a
bitmap. On 58/80mm paper that means half-width anti-aliased text and a wasted
cut command. The system-driver transport uses the spooler's `RAW` datatype so
the exact ESC/POS bytes reach the printer unmodified.

## The money invariant

**A printer fault must never unwind a settled bill.**

`_settle` in `screens/pos_screen_wrapper.dart` runs in a fixed order:

1. Ensure the order exists
2. **Settle** — money is committed here, to the server or the durable outbox
3. Clear the cart
4. **Print** — last, and its failure is reported, never propagated

`ReceiptPrinter` returns a `PrintResult` from every method and never throws.
Printing before settling would let a successful print imply a sale that was
never recorded; letting a print failure throw past step 2 would let a paper jam
void a payment already taken. Both are worse than an unprinted receipt, which a
cashier simply reprints.

Asserted in `test/receipt_printer_test.dart`.

## Offline

The outbox (`swadlink_db`, SQLite) survives process death. A till mid-outage
keeps billing: bills settle locally with a locally minted bill number, which the
server accepts verbatim on sync so the customer's paper always matches the
database.

The pusher — `pushOutboxEntry` — lives in `swadlink_core`, shared with the waiter
app. It is the most dangerous function in the codebase: `SyncEngine` deletes an
outbox row on `SyncOutcome.accepted`, so reporting success without a real 2xx
destroys a settled bill. One shared copy, asserted against a fake HTTP adapter
in `apps/swadlink_waiter/test/outbox_pusher_test.dart`.

Entries the server permanently rejects are **parked**, never dropped, and shown
in a banner that names what they are: money taken with no server record.

## Not built here

- Full menu/staff/inventory CRUD — stays on the web app, where a keyboard and a
  big screen make it safe. The admin tab covers what a manager needs mid-service
  (today's numbers, flipping an item to sold out, table status).
- Devanagari on receipts. `EscPos.needsRaster` flags item names no single-byte
  codepage can render; they currently fall back to transliterated ASCII rather
  than printing mojibake. Rasterising them to a bitmap is unimplemented.
