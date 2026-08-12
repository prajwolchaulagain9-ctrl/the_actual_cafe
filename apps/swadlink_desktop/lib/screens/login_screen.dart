import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../providers.dart';

/// Till sign-in.
///
/// Email/password rather than the waiter app's staff-id/PIN: a till is operated
/// by a cashier or manager with a full account, and it is the surface that
/// reaches the admin screens.
///
/// Two panels on a desktop window. The left carries the brand and — more
/// usefully — tells the operator what this station is and whether it can reach
/// the server BEFORE they type credentials, because "wrong password" and "the
/// backend is unreachable" are different problems and the old screen reported
/// both the same way. Collapses to the form alone on a narrow window.
class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _passwordFocus = FocusNode();
  var _busy = false;
  var _obscurePassword = true;
  String? _error;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    _passwordFocus.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy) return;

    // Catch the empty-field case here rather than sending it to the server:
    // a round trip to be told "email is required" is a slow way to learn it,
    // and on a till that round trip may not even complete.
    if (_email.text.trim().isEmpty || _password.text.isEmpty) {
      setState(() => _error = 'Enter your email and password.');
      return;
    }

    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(authServiceProvider).login(
            email: _email.text,
            password: _password.text,
          );
      ref.read(signedInProvider.notifier).state = true;
      // Warm the mirror immediately: a till that signs in on a good connection
      // and then loses it must already hold the menu it needs to keep billing.
      unawaited(ref.read(syncCoordinatorProvider).drainNow());
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } catch (e) {
      setState(() => _error = 'Could not reach the server. $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    // The brand panel is the first thing to go on a small window — the form is
    // the part that has to work.
    final showBrandPanel = MediaQuery.sizeOf(context).width >= 880;

    return Scaffold(
      backgroundColor: c.paperDark,
      body: Row(
        children: [
          if (showBrandPanel) const Expanded(flex: 5, child: _BrandPanel()),
          Expanded(
            flex: 4,
            child: Container(
              color: c.paper,
              child: Center(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.all(SwadSpacing.xxl),
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 380),
                    child: _form(context, compact: showBrandPanel),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _form(BuildContext context, {required bool compact}) {
    final c = context.swad;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        // On a narrow window the brand panel is gone, so the mark comes back
        // above the form rather than disappearing from the product entirely.
        if (!compact) ...[
          const Center(child: SwadBrandLogo(
            size: SwadLogoSize.lg,
            subtitle: 'Billing Station',
          )),
          const SizedBox(height: SwadSpacing.xxl),
        ],

        Text(
          'Sign in',
          style: TextStyle(
            fontFamily: SwadType.display,
            package: SwadType.package,
            fontFamilyFallback: SwadType.fallback,
            fontSize: 26,
            fontWeight: FontWeight.w700,
            fontVariations: const [FontVariation('wght', 700)],
            color: c.ink,
            letterSpacing: -0.5,
          ),
        ),
        const SizedBox(height: SwadSpacing.xs),
        Text(
          'Use your staff account to open this till.',
          style: TextStyle(fontSize: SwadType.bodySmall, color: c.inkSoft),
        ),
        const SizedBox(height: SwadSpacing.xl),

        _label(context, 'Email address'),
        const SizedBox(height: 6),
        TextField(
          key: const ValueKey('login-email'),
          controller: _email,
          autofocus: true,
          enabled: !_busy,
          keyboardType: TextInputType.emailAddress,
          textInputAction: TextInputAction.next,
          autofillHints: const [AutofillHints.username],
          decoration: InputDecoration(
            hintText: 'you@example.com',
            prefixIcon:
                Icon(Icons.mail_outline_rounded, size: 18, color: c.inkSoft),
          ),
          onSubmitted: (_) => _passwordFocus.requestFocus(),
        ),
        const SizedBox(height: SwadSpacing.lg),

        _label(context, 'Password'),
        const SizedBox(height: 6),
        TextField(
          key: const ValueKey('login-password'),
          controller: _password,
          focusNode: _passwordFocus,
          enabled: !_busy,
          obscureText: _obscurePassword,
          autofillHints: const [AutofillHints.password],
          decoration: InputDecoration(
            hintText: '••••••••',
            prefixIcon:
                Icon(Icons.lock_outline_rounded, size: 18, color: c.inkSoft),
            suffixIcon: IconButton(
              icon: Icon(
                _obscurePassword
                    ? Icons.visibility_off_outlined
                    : Icons.visibility_outlined,
                size: 18,
                color: c.inkSoft,
              ),
              // A cashier typing a password on a shared till needs to be able
              // to check it — the alternative is a lockout mid-rush.
              tooltip: _obscurePassword ? 'Show password' : 'Hide password',
              onPressed: () =>
                  setState(() => _obscurePassword = !_obscurePassword),
            ),
          ),
          onSubmitted: (_) => _submit(),
        ),

        if (_error != null) ...[
          const SizedBox(height: SwadSpacing.lg),
          SwadNotice(
            key: const ValueKey('login-error'),
            message: _error!,
            tone: StatusTone.danger,
          ),
        ],

        const SizedBox(height: SwadSpacing.xl),
        SizedBox(
          height: SwadSizing.posButtonHeight,
          child: FilledButton(
            key: const ValueKey('login-submit'),
            onPressed: _busy ? null : _submit,
            child: _busy
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.white,
                    ),
                  )
                : Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Text('Sign in'),
                      const SizedBox(width: SwadSpacing.sm),
                      Icon(Icons.arrow_forward_rounded,
                          size: 16, color: Colors.white.withValues(alpha: 0.9)),
                    ],
                  ),
          ),
        ),

        const SizedBox(height: SwadSpacing.xl),
        const _ServerLine(),
      ],
    );
  }

  Widget _label(BuildContext context, String text) => Text(
        text,
        style: TextStyle(
          fontSize: SwadType.bodySmall,
          fontWeight: FontWeight.w600,
          color: context.swad.ink,
        ),
      );
}

// ── Brand panel ───────────────────────────────────────────────────────────────

/// The left panel: the mark, what the product does, and this station's identity.
class _BrandPanel extends ConsumerWidget {
  const _BrandPanel();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.swad;
    // Available before sign-in because it is mirrored to disk from the last
    // session — a till that has run before already knows whose cafe it is.
    final settings = ref.watch(cafeSettingsProvider).valueOrNull;

    return DecoratedBox(
      decoration: BoxDecoration(
        // A warm wash rather than flat cream: this panel is the only decorative
        // surface in the product, and it is on screen for ten seconds a day.
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [c.saffronLight, c.paperDark, c.paper],
          stops: const [0, 0.55, 1],
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.all(SwadSpacing.xxxl),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const SwadBrandLogo(
              size: SwadLogoSize.lg,
              subtitle: 'Billing Station',
            ),
            const Spacer(),

            Text(
              'Bill fast.\nStay open offline.',
              style: TextStyle(
                fontFamily: SwadType.display,
                package: SwadType.package,
                fontFamilyFallback: SwadType.fallback,
                fontSize: 34,
                fontWeight: FontWeight.w700,
                fontVariations: const [FontVariation('wght', 700)],
                color: c.ink,
                height: 1.2,
                letterSpacing: -0.8,
              ),
            ),
            const SizedBox(height: SwadSpacing.md),
            SizedBox(
              width: 340,
              child: Text(
                'Every bill is kept on this machine first, so a dropped '
                'connection never stops a sale or loses a receipt.',
                style: TextStyle(
                  fontSize: SwadType.bodySmall,
                  color: c.inkSoft,
                  height: 1.6,
                ),
              ),
            ),
            const Spacer(),

            // Which cafe this till belongs to, if it has synced before. Shown
            // pre-login so an operator can spot a machine pointed at the wrong
            // cafe before they sign in to it.
            if (settings != null) ...[
              CafeIdentity(
                settings: settings,
                detail: 'Last synced cafe',
                logoSize: 40,
              ),
              const SizedBox(height: SwadSpacing.lg),
            ],
            _StationLine(),
          ],
        ),
      ),
    );
  }
}

/// This station's code — the bill-number prefix.
///
/// On screen because two tills sharing a code mint colliding bill numbers, and
/// the only cheap moment to notice that is before a shift, not after the server
/// rejects a day of sales.
class _StationLine extends ConsumerWidget {
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.swad;
    final code = ref.watch(deviceCodeProvider);

    return Row(
      children: [
        Icon(Icons.point_of_sale_rounded, size: 14, color: c.inkSoft),
        const SizedBox(width: SwadSpacing.sm),
        Text(
          'Station $code',
          style: TextStyle(
            fontSize: SwadType.micro,
            fontWeight: FontWeight.w700,
            color: c.inkSoft,
            letterSpacing: 0.4,
          ),
        ),
      ],
    );
  }
}

/// Which backend this build talks to, and whether it is currently reachable.
class _ServerLine extends ConsumerWidget {
  const _ServerLine();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.swad;
    final online = ref.watch(connectivityStateProvider);
    final tone = online ? StatusTone.success : StatusTone.danger;
    final resolved = c.toneOf(tone);

    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Container(
          width: 6,
          height: 6,
          decoration:
              BoxDecoration(color: resolved.border, shape: BoxShape.circle),
        ),
        const SizedBox(width: SwadSpacing.sm),
        Flexible(
          child: Text(
            // Host included: on a LAN install the single most common failure is
            // a till built against the wrong address, and it is invisible
            // otherwise.
            online ? swadlinkHost : 'Offline — cannot reach $swadlinkHost',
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
