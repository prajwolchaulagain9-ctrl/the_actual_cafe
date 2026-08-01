import 'dart:convert';
import 'dart:typed_data';

/// ESC/POS command primitives.
///
/// Pure byte generation, no I/O — that lives behind [PrinterTransport]. Keeping
/// this separate means the exact bytes sent to a thermal printer are asserted by
/// unit tests (`test/escpos_test.dart`) rather than discovered by feeding paper
/// through a real device.
///
/// Command reference is the Epson ESC/POS standard, which the 58mm/80mm printers
/// sold in Nepal broadly implement. Cheap unbranded units deviate — hence the
/// OS-driver fallback transport in the plan.
class EscPos {
  const EscPos._();

  static const int esc = 0x1B;
  static const int gs = 0x1D;
  static const int lf = 0x0A;

  /// `ESC @` — reset to power-on defaults.
  ///
  /// Always the first bytes of a job. Printers retain state (bold, alignment,
  /// codepage) between jobs, so a receipt that follows a KOT would otherwise
  /// inherit whatever the previous job left set.
  static Uint8List get initialize => Uint8List.fromList([esc, 0x40]);

  /// `ESC a n` — 0 left, 1 centre, 2 right.
  static Uint8List align(int n) => Uint8List.fromList([esc, 0x61, n]);
  static Uint8List get alignLeft => align(0);
  static Uint8List get alignCenter => align(1);
  static Uint8List get alignRight => align(2);

  /// `ESC E n` — emphasised (bold).
  static Uint8List bold({required bool on}) =>
      Uint8List.fromList([esc, 0x45, on ? 1 : 0]);

  /// `GS ! n` — character size. Width and height multipliers are 0-7 in the
  /// high and low nibbles.
  static Uint8List size({int width = 0, int height = 0}) => Uint8List.fromList(
      [gs, 0x21, ((width & 0x07) << 4) | (height & 0x07)]);
  static Uint8List get sizeNormal => size();
  static Uint8List get sizeDoubleHeight => size(height: 1);
  static Uint8List get sizeDoubleBoth => size(width: 1, height: 1);

  /// `ESC t n` — select character code table.
  ///
  /// Codepage 0 (PC437) is the safe default. Devanagari is NOT representable in
  /// any standard ESC/POS codepage, which is why Nepali item names must be
  /// rendered as a raster image rather than text — see [rasterPlaceholder].
  static Uint8List codepage(int n) => Uint8List.fromList([esc, 0x74, n]);

  /// `ESC d n` — feed n lines.
  static Uint8List feed(int lines) => Uint8List.fromList([esc, 0x64, lines]);

  /// `GS V m` — cut. 1 = partial cut, which is what receipt printers use so the
  /// slip stays attached until torn.
  static Uint8List get cut => Uint8List.fromList([gs, 0x56, 0x01]);

  /// `ESC p m t1 t2` — pulse the cash drawer.
  ///
  /// Pin 2, 50ms on / 50ms off. Drawers are wired to pin 2 or 5; pin 2 is the
  /// near-universal default. This is why the desktop app exists at all — a
  /// browser cannot do this.
  static Uint8List drawerKick({int pin = 0}) =>
      Uint8List.fromList([esc, 0x70, pin, 0x32, 0x32]);

  /// Encodes text for the printer.
  ///
  /// Latin-1 rather than UTF-8: thermal printers interpret bytes through a
  /// single-byte codepage, so multi-byte UTF-8 would print as mojibake.
  /// Characters outside Latin-1 are replaced rather than throwing — a stray
  /// Devanagari glyph in an item name must not abort a customer's bill.
  static Uint8List text(String value) {
    final bytes = <int>[];
    for (final rune in value.runes) {
      bytes.add(rune <= 0xFF ? rune : 0x3F); // '?'
    }
    return Uint8List.fromList(bytes);
  }

  static Uint8List line([String value = '']) =>
      Uint8List.fromList([...text(value), lf]);

  /// True if the string contains characters no single-byte codepage can print.
  ///
  /// Used to decide whether a line needs raster rendering. Devanagari lives in
  /// U+0900–U+097F.
  static bool needsRaster(String value) =>
      value.runes.any((r) => r > 0xFF);

  /// Placeholder marker for a line that must be rendered as an image.
  ///
  /// The desktop app substitutes a rasterised bitmap here (Flutter can paint the
  /// Devanagari text to a canvas and convert it). Emitting the transliterable
  /// fallback keeps the receipt readable if rasterisation is unavailable.
  static Uint8List rasterPlaceholder(String fallback) => text(fallback);
}

/// Paper width, which decides the character-per-line budget.
///
/// Font A on a 58mm printer fits 32 columns; 80mm fits 48. Getting this wrong
/// wraps every line and produces an unreadable receipt.
enum PaperWidth {
  mm58(32),
  mm80(48);

  const PaperWidth(this.columns);
  final int columns;
}

/// Builds an ESC/POS byte stream.
///
/// Accumulates commands so a whole receipt can be composed and asserted in one
/// piece before any bytes reach hardware.
class EscPosBuilder {
  EscPosBuilder(this.paper);

  final PaperWidth paper;
  final List<int> _bytes = [];

  int get columns => paper.columns;
  int get length => _bytes.length;

  void raw(Uint8List command) => _bytes.addAll(command);

  void reset() => raw(EscPos.initialize);

  void textLine(String value) => raw(EscPos.line(value));

  void blank([int count = 1]) {
    for (var i = 0; i < count; i++) {
      _bytes.add(EscPos.lf);
    }
  }

  void centered(String value, {bool bold = false, bool doubleSize = false}) {
    raw(EscPos.alignCenter);
    if (bold) raw(EscPos.bold(on: true));
    if (doubleSize) raw(EscPos.sizeDoubleBoth);
    raw(EscPos.line(value));
    if (doubleSize) raw(EscPos.sizeNormal);
    if (bold) raw(EscPos.bold(on: false));
    raw(EscPos.alignLeft);
  }

  /// A full-width rule. Dashed by default because a solid line costs noticeably
  /// more thermal ink and slows printing.
  void rule({String char = '-'}) => textLine(char * columns);

  /// A label-left / value-right row, padded to the full width.
  ///
  /// This is the workhorse of receipt layout: bill number, totals, tax lines.
  /// Overlong labels are truncated rather than wrapped, since a wrapped total
  /// line is worse than an abbreviated one.
  void row(String label, String value, {bool bold = false}) {
    final available = columns - value.length;
    final trimmedLabel = available <= 0
        ? ''
        : (label.length > available ? label.substring(0, available) : label);
    final gap = columns - trimmedLabel.length - value.length;
    final text = '$trimmedLabel${' ' * (gap < 0 ? 0 : gap)}$value';
    if (bold) raw(EscPos.bold(on: true));
    raw(EscPos.line(text));
    if (bold) raw(EscPos.bold(on: false));
  }

  /// An item row: quantity, name, and right-aligned amount.
  ///
  /// The name is truncated to whatever space the numbers leave, so the amount
  /// column always lines up.
  void itemRow({
    required int quantity,
    required String name,
    required String amount,
    String? rate,
  }) {
    final qtyText = '$quantity';
    final trailing = rate == null ? amount : '${rate.padLeft(8)}${amount.padLeft(9)}';
    final nameWidth = columns - qtyText.length - 1 - trailing.length;
    final safeName = nameWidth <= 0
        ? ''
        : (name.length > nameWidth ? name.substring(0, nameWidth) : name.padRight(nameWidth));
    textLine('$qtyText $safeName$trailing');
  }

  /// Wraps long free text (kitchen notes, special instructions) at the column
  /// width, breaking on spaces where possible.
  void wrapped(String value, {String prefix = ''}) {
    final width = columns - prefix.length;
    if (width <= 0) return;
    var remaining = value.trim();
    while (remaining.isNotEmpty) {
      if (remaining.length <= width) {
        textLine('$prefix$remaining');
        return;
      }
      var breakAt = remaining.lastIndexOf(' ', width);
      if (breakAt <= 0) breakAt = width;
      textLine('$prefix${remaining.substring(0, breakAt).trimRight()}');
      remaining = remaining.substring(breakAt).trimLeft();
    }
  }

  void feedAndCut({int feedLines = 3}) {
    raw(EscPos.feed(feedLines));
    raw(EscPos.cut);
  }

  void kickDrawer() => raw(EscPos.drawerKick());

  Uint8List build() => Uint8List.fromList(_bytes);

  /// The printable text with commands stripped — for test assertions and for a
  /// print preview the cashier can read before committing paper.
  ///
  /// ESC/POS commands are variable length, so each is skipped by its documented
  /// operand count. Getting this wrong silently swallows the rest of the receipt
  /// (an earlier version treated every ESC sequence as 3 bytes, so `ESC @`
  /// consumed the first character of the header and everything after it fell out
  /// of sync).
  String get plainText {
    // Operand counts for the ESC commands this builder emits.
    const escOperands = <int, int>{
      0x40: 0, // ESC @   initialize
      0x61: 1, // ESC a n align
      0x45: 1, // ESC E n bold
      0x74: 1, // ESC t n codepage
      0x64: 1, // ESC d n feed
      0x70: 3, // ESC p m t1 t2 drawer kick
    };
    // GS commands: GS ! n (size) and GS V m (cut) both take one operand.
    const gsOperands = <int, int>{0x21: 1, 0x56: 1};

    final out = <int>[];
    var i = 0;
    while (i < _bytes.length) {
      final b = _bytes[i];
      if (b == EscPos.esc && i + 1 < _bytes.length) {
        final cmd = _bytes[i + 1];
        // Unknown commands are assumed to take one operand, which is the most
        // common shape and keeps the stream roughly aligned.
        i += 2 + (escOperands[cmd] ?? 1);
        continue;
      }
      if (b == EscPos.gs && i + 1 < _bytes.length) {
        final cmd = _bytes[i + 1];
        i += 2 + (gsOperands[cmd] ?? 1);
        continue;
      }
      out.add(b);
      i++;
    }
    return latin1.decode(out, allowInvalid: true);
  }
}
