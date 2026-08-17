# swadlink_core

Shared core for the SwadLink desktop (billing) and mobile (waiter) apps.

## Why this is a pure Dart package

`swadlink_core` deliberately has **no Flutter dependency**. Everything
load-bearing — money math, the receipt contract, domain models, the API client,
realtime — lives here and is verifiable with `dart test` alone: no emulator, no
device, no Flutter SDK. Flutter-only concerns (theme, widgets) go in
`swadlink_ui` in Phase 2.

## Running the tests

```bash
cd apps/swadlink_core
dart pub get
dart test
```

`dart analyze` should be clean too.

> **Requires the Dart SDK** (3.4+), which ships with Flutter. Nothing in this
> package has been executed yet — see "Status" below.

## What's here

| Area | Files | Mirrors on the server |
|---|---|---|
| Money | `src/money/` | `frontend/lib/money.ts`, `frontend/lib/receipt.ts` |
| Models & enums | `src/models/` | `frontend/prisma/schema.prisma` |
| HTTP | `src/api/` | `frontend/lib/api.ts` |
| Endpoints | `src/services/` | `frontend/lib/services/*.ts` |
| Realtime | `src/realtime/` | `frontend/server.ts` socket layer |
| Offline billing | `src/offline/` | `generateBillNumber` in `frontend/lib/order-utils.ts` |

Anything mirroring server logic names its counterpart in a doc comment. **The
two must be changed together** — `test/money_golden_test.dart` asserts the Dart
output matches values captured from the real TypeScript implementation.

## Design decisions worth knowing

**`Decimal`, never `double`.** The schema stores `Decimal(10,2)`. IEEE-754
drifts on exactly what billing does most: percentage discounts, VAT extraction,
split bills. `Money.parse` accepts the string form Prisma emits.

**Hand-written JSON, not freezed/json_serializable.** Codegen would leave the
package uncompilable until someone runs `build_runner`; a missing `.g.dart` is a
poor first experience. Hand-rolling costs verbosity and buys a package that
builds on checkout.

**Every JSON reader degrades instead of throwing.** The API is hand-written
TypeScript with `Record<string, unknown>` payloads, so nulls appear where the
types imply they cannot. A hard cast would crash a waiter's tablet mid-shift
over a cosmetic field.

**Enums carry an explicit `wire` value and an `unknown` fallback.** Prisma emits
snake_case (`kitchen_staff`, `dine_in`). The fallback means a server that gains
a new enum member doesn't crash older builds mid-service.

**Single-flight token refresh.** The server rotates the refresh token on every
use and treats reuse as theft — it wipes the session. A POS screen firing four
requests at once would otherwise trigger four refreshes and log the user out.
`test/api_client_test.dart` asserts ten concurrent 401s produce exactly one
refresh.

**Offline settlement is cash/card only.** Loyalty, khata, coupons and inventory
are server-computed against live state; replaying them from a stale queue
corrupts balances. Enforced by `PaymentMethod.isOfflineSafe` and
`OfflinePaymentPolicy`. This is a product constraint, not a temporary gap —
still pending business sign-off.

## Status

Phase 1 of the Flutter plan. **Written but not yet executed** — no Dart SDK was
available on the machine where this was authored, so `dart pub get`,
`dart analyze` and `dart test` have never run against it. Expect to fix
compile errors on the first run; the test suite is the specification.

