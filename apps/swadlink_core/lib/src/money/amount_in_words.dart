import 'package:decimal/decimal.dart';

import 'money.dart';

const List<String> _ones = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];

const List<String> _tens = [
  '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty',
  'Ninety',
];

/// Spells a number using the South Asian numbering system (Lakh / Crore),
/// which is what Nepali tax invoices require — not the Western
/// million/billion scale.
String _convert(int n) {
  if (n == 0) return '';
  if (n < 20) return _ones[n];
  if (n < 100) {
    final rem = n % 10;
    return _tens[n ~/ 10] + (rem != 0 ? ' ${_ones[rem]}' : '');
  }
  if (n < 1000) {
    final rem = n % 100;
    return '${_ones[n ~/ 100]} Hundred${rem != 0 ? ' ${_convert(rem)}' : ''}';
  }
  if (n < 100000) {
    final rem = n % 1000;
    return '${_convert(n ~/ 1000)} Thousand${rem != 0 ? ' ${_convert(rem)}' : ''}';
  }
  if (n < 10000000) {
    final rem = n % 100000;
    return '${_convert(n ~/ 100000)} Lakh${rem != 0 ? ' ${_convert(rem)}' : ''}';
  }
  final rem = n % 10000000;
  return '${_convert(n ~/ 10000000)} Crore${rem != 0 ? ' ${_convert(rem)}' : ''}';
}

/// Renders an amount as words for the "In Words:" line on a tax invoice.
///
/// Ported from `amountInWords` in `frontend/lib/receipt.ts`. The server sends
/// this string pre-computed in the print payload; this exists so an offline
/// station can still print a compliant invoice with no connectivity.
String amountInWords(Decimal amount) {
  final rounded = Money.round(amount);
  final rupees = rounded.truncate().toBigInt().toInt();
  // Derive paisa from the already-rounded value so 99.995 and 99.99 cannot
  // disagree between the numeric total and its spelled form.
  final paisa =
      ((rounded - Decimal.fromInt(rupees)) * Decimal.fromInt(100)).round().toBigInt().toInt();

  if (rupees == 0 && paisa == 0) return 'Zero Rupees Only';

  var result = rupees > 0 ? '${_convert(rupees)} Rupees' : '';
  if (paisa > 0) {
    final paisaWords = '${_convert(paisa)} Paisa';
    result = result.isNotEmpty ? '$result and $paisaWords' : paisaWords;
  }
  return '$result Only';
}
