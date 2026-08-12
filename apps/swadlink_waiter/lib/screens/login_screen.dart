import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../providers.dart';
import '../sync/connectivity_watcher.dart';

/// Staff sign-in for the handset.
///
/// Staff ID and a PIN rather than the till's email/password: a waiter signs in on
/// a phone, one-handed, at the start of a shift, and a full password on a mobile
/// keyboard is the wrong tool.
///
/// This was the only file in the app that used no part of the design system —
/// raw Material, `TextStyle(fontSize: 24)`, `Colors.red`, and an
/// `ElevatedButton`, which [SwadTheme] does not style at all. That is why login
/// looked unrelated to every screen behind it.
///
/// The PIN pad is the substantive change. A waiter's hands are wet or full, and
/// a 4-digit PIN typed on a system keyboard means a cramped numeric row and a
/// keyboard covering half the screen. Large targets, no keyboard.
class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _staffIdController = TextEditingController();
  final _staffIdFocus = FocusNode();

  /// The PIN, held as digits rather than in a TextEditingController: the pad is
  /// the input, and there is no text field to keep in sync.
  var _pin = '';
  bool _loading = false;
  String? _error;

  /// PINs are short and fixed-length in practice, so the pad can submit itself
  /// once enough digits are in. Saves a tap at the start of every shift.
  static const _pinLength = 4;

  @override
  void dispose() {
    _staffIdController.dispose();
    _staffIdFocus.dispose();
    super.dispose();
  }

  void _appendDigit(String digit) {
    if (_loading || _pin.length >= _pinLength) return;
    setState(() {
      _pin += digit;
      _error = null;
    });
    if (_pin.length == _pinLength) {
      // Give the last dot a frame to fill in before the screen goes busy —
      // otherwise the tap has no visible result.
      WidgetsBinding.instance.addPostFrameCallback((_) => _login());
    }
  }

  void _backspace() {
    if (_loading || _pin.isEmpty) return;
    setState(() {
      _pin = _pin.substring(0, _pin.length - 1);
      _error = null;
    });
  }

  Future<void> _login() async {
    if (_loading) return;
    final staffId = _staffIdController.text.trim();

    if (staffId.isEmpty) {
      setState(() {
        _error = 'Enter your staff ID first.';
        // Clear the PIN: leaving four dots filled under an error about the ID
        // above makes it look like the PIN was the problem.
        _pin = '';
      });
      _staffIdFocus.requestFocus();
      return;
    }
    if (_pin.length < _pinLength) {
      setState(() => _error = 'Enter your $_pinLength-digit PIN.');
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
    });

    try {
      // POST /auth/staff-login returns access+refresh tokens in the JSON body;
      // AuthService adopts them into the TokenStore, so the session survives a
      // restart without any extra work here.
      await ref
          .read(authServiceProvider)
          .staffLogin(staffId: staffId, password: _pin);

      ref.read(authStateProvider.notifier).state = true;
    } on ApiException catch (e) {
      setState(() {
        _error = e.message;
        // A rejected PIN must be cleared, or the waiter has to backspace four
        // times before retrying.
        _pin = '';
      });
    } catch (e) {
      setState(() {
        _error = 'Could not reach the server. Check the wifi and try again.';
        _pin = '';
      });
      debugPrint('Staff login failed: $e');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.swad;

    return Scaffold(
      backgroundColor: c.paper,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            // On a short screen (a small phone in landscape, or with the
            // keyboard up for the staff ID) the whole column has to scroll or
            // the pad is unreachable.
            return SingleChildScrollView(
              child: ConstrainedBox(
                constraints: BoxConstraints(minHeight: constraints.maxHeight),
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                      horizontal: SwadSpacing.xl, vertical: SwadSpacing.lg),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const SizedBox(height: SwadSpacing.lg),
                      const Center(
                        child: SwadBrandLogo(
                          size: SwadLogoSize.lg,
                          subtitle: 'Waiter',
                        ),
                      ),
                      const SizedBox(height: SwadSpacing.xxl),
                      _staffIdField(context),
                      const SizedBox(height: SwadSpacing.xl),
                      _pinDisplay(context),
                      if (_error != null) ...[
                        const SizedBox(height: SwadSpacing.lg),
                        SwadNotice(
                          key: const ValueKey('login-error'),
                          message: _error!,
                          tone: StatusTone.danger,
                        ),
                      ],
                      const SizedBox(height: SwadSpacing.xl),
                      _PinPad(
                        enabled: !_loading,
                        onDigit: _appendDigit,
                        onBackspace: _backspace,
                      ),
                      const SizedBox(height: SwadSpacing.lg),
                      _hostLine(context),
                      const SizedBox(height: SwadSpacing.lg),
                    ],
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }

  Widget _staffIdField(BuildContext context) {
    final c = context.swad;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Staff ID',
          style: TextStyle(
            fontSize: SwadType.bodySmall,
            fontWeight: FontWeight.w600,
            color: c.ink,
          ),
        ),
        const SizedBox(height: 6),
        TextField(
          key: const ValueKey('login-staff-id'),
          controller: _staffIdController,
          focusNode: _staffIdFocus,
          enabled: !_loading,
          autofillHints: const [AutofillHints.username],
          textInputAction: TextInputAction.done,
          textCapitalization: TextCapitalization.characters,
          onChanged: (_) {
            if (_error != null) setState(() => _error = null);
          },
          decoration: InputDecoration(
            hintText: 'e.g. W-104',
            prefixIcon:
                Icon(Icons.badge_outlined, size: 18, color: c.inkSoft),
          ),
        ),
      ],
    );
  }

  /// Four dots that fill as the PIN is entered.
  ///
  /// Shows how many digits have landed without showing which — a waiter signs in
  /// on a phone in a room full of customers.
  Widget _pinDisplay(BuildContext context) {
    final c = context.swad;
    return Column(
      children: [
        Text(
          _loading ? 'Signing in…' : 'Enter your PIN',
          style: TextStyle(
            fontSize: SwadType.bodySmall,
            fontWeight: FontWeight.w600,
            color: c.inkSoft,
          ),
        ),
        const SizedBox(height: SwadSpacing.md),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            for (var i = 0; i < _pinLength; i++)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: SwadSpacing.sm),
                child: AnimatedContainer(
                  duration: context.motion(SwadMotion.fast),
                  curve: SwadMotion.standard,
                  width: 16,
                  height: 16,
                  decoration: BoxDecoration(
                    color: i < _pin.length ? c.saffron : Colors.transparent,
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: i < _pin.length ? c.saffron : c.borderStrong,
                      width: 2,
                    ),
                  ),
                ),
              ),
          ],
        ),
        if (_loading)
          const Padding(
            padding: EdgeInsets.only(top: SwadSpacing.md),
            child: SizedBox(
              width: 18,
              height: 18,
              child: CircularProgressIndicator(strokeWidth: 2),
            ),
          ),
      ],
    );
  }

  /// Which backend this build talks to.
  ///
  /// A handset built against the wrong host fails in a way that looks exactly
  /// like a wrong PIN, so the address earns its place on screen.
  Widget _hostLine(BuildContext context) {
    final c = context.swad;
    final online = ref.watch(connectivityStateProvider);

    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Icon(
          online ? Icons.wifi_rounded : Icons.wifi_off_rounded,
          size: 12,
          color: online ? c.inkSoft : c.crimson,
        ),
        const SizedBox(width: SwadSpacing.xs + 2),
        Flexible(
          child: Text(
            online ? swadlinkHost : 'No connection — sign-in needs the network',
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: SwadType.micro,
              color: online ? c.inkSoft : c.crimson,
              fontWeight: online ? FontWeight.w500 : FontWeight.w700,
            ),
          ),
        ),
      ],
    );
  }
}

/// The number pad.
///
/// Keys are 64dp tall — well past the 48dp minimum — because this is tapped by
/// someone holding a tray.
class _PinPad extends StatelessWidget {
  const _PinPad({
    required this.enabled,
    required this.onDigit,
    required this.onBackspace,
  });

  final bool enabled;
  final ValueChanged<String> onDigit;
  final VoidCallback onBackspace;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        for (final row in const [
          ['1', '2', '3'],
          ['4', '5', '6'],
          ['7', '8', '9'],
        ])
          Padding(
            padding: const EdgeInsets.only(bottom: SwadSpacing.sm),
            child: Row(
              children: [
                for (final digit in row) ...[
                  Expanded(
                    child: _PinKey(
                      label: digit,
                      enabled: enabled,
                      onTap: () => onDigit(digit),
                    ),
                  ),
                  if (digit != row.last) const SizedBox(width: SwadSpacing.sm),
                ],
              ],
            ),
          ),
        Row(
          children: [
            // Empty cell keeps 0 centred under 8, which is where a thumb
            // expects it.
            const Expanded(child: SizedBox()),
            const SizedBox(width: SwadSpacing.sm),
            Expanded(
              child: _PinKey(
                label: '0',
                enabled: enabled,
                onTap: () => onDigit('0'),
              ),
            ),
            const SizedBox(width: SwadSpacing.sm),
            Expanded(
              child: _PinKey(
                icon: Icons.backspace_outlined,
                semanticLabel: 'Delete last digit',
                enabled: enabled,
                onTap: onBackspace,
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class _PinKey extends StatelessWidget {
  const _PinKey({
    this.label,
    this.icon,
    this.semanticLabel,
    required this.enabled,
    required this.onTap,
  });

  final String? label;
  final IconData? icon;
  final String? semanticLabel;
  final bool enabled;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;

    return Semantics(
      button: true,
      enabled: enabled,
      label: semanticLabel ?? label,
      child: Material(
        color: c.paperDark,
        borderRadius: BorderRadius.circular(SwadRadius.md),
        child: InkWell(
          key: label == null ? const ValueKey('pin-backspace') : ValueKey('pin-$label'),
          onTap: enabled
              ? () {
                  // Confirms the tap even when the dot it fills is at the edge
                  // of vision.
                  HapticFeedback.selectionClick();
                  onTap();
                }
              : null,
          borderRadius: BorderRadius.circular(SwadRadius.md),
          child: Container(
            height: 64,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(SwadRadius.md),
              border: Border.all(color: c.border),
            ),
            child: icon != null
                ? Icon(icon, size: 22, color: enabled ? c.inkSoft : c.border)
                : Text(
                    label!,
                    style: TextStyle(
                      fontSize: 26,
                      fontWeight: FontWeight.w600,
                      color: enabled ? c.ink : c.inkSoft,
                      fontFeatures: SwadType.tabular,
                    ),
                  ),
          ),
        ),
      ),
    );
  }
}
