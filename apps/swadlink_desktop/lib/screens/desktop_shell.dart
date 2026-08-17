import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../providers.dart';

/// The till's chrome: a status strip across the top and a labelled rail down the
/// left, wrapped around whichever surface is selected.
///
/// Split out of main.dart, which had grown a sidebar, a banner and a printer
/// form in one file.
///
/// Two things here are deliberate. The rail carries text labels, not just icons:
/// an icon-only rail makes staff guess and they guess wrong. And the whole shell
/// is keyboard-driven — F1/F2/F3 switch surfaces — because a cashier's hands are
/// on a keyboard and a cash drawer, not a mouse.
class DesktopShell extends ConsumerStatefulWidget {
  const DesktopShell({
    super.key,
    required this.surfaces,
    this.onSignOut,
  });

  /// The surfaces the rail switches between, in rail order.
  final List<DesktopSurface> surfaces;

  final Future<void> Function()? onSignOut;

  @override
  ConsumerState<DesktopShell> createState() => _DesktopShellState();
}

/// One destination in the shell.
class DesktopSurface {
  const DesktopSurface({
    required this.label,
    required this.icon,
    required this.builder,
    required this.shortcut,
  });

  final String label;
  final IconData icon;
  final WidgetBuilder builder;

  /// The function key that jumps here, shown in the rail tooltip so it is
  /// discoverable rather than folklore.
  final LogicalKeyboardKey shortcut;
}

class _DesktopShellState extends ConsumerState<DesktopShell> {
  var _index = 0;
  StreamSubscription? _realtimeSub;

  @override
  void initState() {
    super.initState();
    // Connect realtime websocket feed and auto-refresh orders and tables on events
    final realtime = ref.read(realtimeServiceProvider);
    unawaited(realtime.connect());
    _realtimeSub = realtime.events.listen((event) {
      if (event.name.startsWith('order:') || event.name.startsWith('table:') || event.name.startsWith('kot:')) {
        ref.invalidate(activeOrdersProvider);
        ref.invalidate(tablesProvider);
      }
    });
  }

  @override
  void dispose() {
    _realtimeSub?.cancel();
    super.dispose();
  }

  void _select(int i) {
    if (i == _index || i < 0 || i >= widget.surfaces.length) return;
    setState(() => _index = i);
  }

  @override
  Widget build(BuildContext context) {
    final parked = ref.watch(outboxParkedCountProvider);

    return Shortcuts(
      shortcuts: {
        for (final (i, surface) in widget.surfaces.indexed)
          LogicalKeySet(surface.shortcut): _SelectSurfaceIntent(i),
      },
      child: Actions(
        actions: {
          _SelectSurfaceIntent: CallbackAction<_SelectSurfaceIntent>(
            onInvoke: (intent) {
              _select(intent.index);
              return null;
            },
          ),
        },
        // The shell owns focus so the shortcuts fire without the user having to
        // click something first.
        child: Focus(
          autofocus: true,
          child: Scaffold(
            body: Column(
              children: [
                _StatusBar(
                  surfaceLabel: widget.surfaces[_index].label,
                  onSignOut: widget.onSignOut,
                ),
                // Parked entries are money taken from customers that the server
                // does not know about. This must never be buried in a log.
                if (parked > 0) _ParkedBanner(count: parked),
                Expanded(
                  child: Row(
                    children: [
                      _NavRail(
                        surfaces: widget.surfaces,
                        selectedIndex: _index,
                        onSelect: _select,
                      ),
                      Expanded(
                        child: widget.surfaces[_index].builder(context),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _SelectSurfaceIntent extends Intent {
  const _SelectSurfaceIntent(this.index);
  final int index;
}

// ── Status bar ────────────────────────────────────────────────────────────────

/// The top strip: which cafe, which station, and the state of the connection.
///
/// The connection and queue state lives here permanently rather than only inside
/// the POS. A cashier on the shift screen with 12 bills stuck in the outbox was
/// previously given no indication at all.
class _StatusBar extends ConsumerWidget {
  const _StatusBar({required this.surfaceLabel, this.onSignOut});

  final String surfaceLabel;
  final Future<void> Function()? onSignOut;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.swad;
    final settings = ref.watch(cafeSettingsProvider).valueOrNull;
    final station = ref.watch(deviceCodeProvider);

    return Container(
      height: SwadSizing.statusBarHeight,
      decoration: BoxDecoration(
        color: c.paper,
        border: Border(bottom: BorderSide(color: c.border)),
      ),
      padding: const EdgeInsets.symmetric(horizontal: SwadSpacing.md),
      child: Row(
        children: [
          // The cafe's own logo, not the product's — this answers "whose till is
          // this", which matters on a machine that serves one cafe all day.
          CafeIdentity(
            settings: settings,
            detail: 'Station $station',
            logoSize: 28,
            compact: true,
          ),
          const SizedBox(width: SwadSpacing.lg),
          Container(width: 1, height: 20, color: c.border),
          const SizedBox(width: SwadSpacing.lg),
          Text(
            surfaceLabel,
            style: TextStyle(
              fontSize: SwadType.bodySmall,
              fontWeight: FontWeight.w600,
              color: c.inkSoft,
            ),
          ),
          const Spacer(),
          const _SyncChip(),
          const SizedBox(width: SwadSpacing.sm),
          const _ConnectionChip(),
          if (onSignOut != null) ...[
            const SizedBox(width: SwadSpacing.sm),
            Container(width: 1, height: 20, color: c.border),
            const SizedBox(width: SwadSpacing.xs),
            _SignOutButton(onSignOut: onSignOut!),
          ],
        ],
      ),
    );
  }
}

/// Online/offline, as a chip that is impossible to mistake for decoration.
class _ConnectionChip extends ConsumerWidget {
  const _ConnectionChip();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.swad;
    final online = ref.watch(connectivityStateProvider);
    final tone = online ? StatusTone.success : StatusTone.danger;
    final resolved = c.toneOf(tone);

    return Tooltip(
      message: online
          ? 'Connected to $swadlinkHost'
          : 'No connection. Bills are saved here and will sync automatically.',
      child: Container(
        padding: const EdgeInsets.symmetric(
            horizontal: SwadSpacing.sm + 2, vertical: 5),
        decoration: BoxDecoration(
          color: resolved.bg,
          borderRadius: BorderRadius.circular(SwadRadius.pill),
        ),
        child: Row(
          children: [
            Icon(
              online ? Icons.cloud_done_rounded : Icons.cloud_off_rounded,
              size: 13,
              color: resolved.fg,
            ),
            const SizedBox(width: 5),
            Text(
              online ? 'Online' : 'Offline',
              style: TextStyle(
                fontSize: SwadType.micro,
                fontWeight: FontWeight.w700,
                color: resolved.fg,
                letterSpacing: 0.3,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The outbox depth, with a manual retry.
///
/// Hidden when the queue is empty and nothing is syncing: a permanent green
/// "all synced" badge trains people to ignore that corner of the screen, which
/// is precisely where the queue warning will later appear.
class _SyncChip extends ConsumerStatefulWidget {
  const _SyncChip();

  @override
  ConsumerState<_SyncChip> createState() => _SyncChipState();
}

class _SyncChipState extends ConsumerState<_SyncChip> {
  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final pending = ref.watch(outboxPendingCountProvider);
    final syncing = ref.watch(syncingProvider);

    if (pending == 0 && !syncing) return const SizedBox.shrink();

    final resolved = c.toneOf(StatusTone.warning);
    final label = syncing
        ? (pending > 0 ? 'Syncing $pending…' : 'Syncing…')
        : '$pending queued';

    return Semantics(
      liveRegion: true,
      child: Tooltip(
        message: syncing
            ? 'Sending queued bills to the server.'
            : '$pending ${pending == 1 ? 'bill is' : 'bills are'} waiting to '
                'sync. Click to retry now.',
        child: InkWell(
          borderRadius: BorderRadius.circular(SwadRadius.pill),
          // Manual retry: waiting for the 2-second poll while a customer stands
          // there is worse than letting the cashier force it.
          onTap: syncing
              ? null
              : () => unawaited(ref.read(syncCoordinatorProvider).drainNow()),
          child: Container(
            padding: const EdgeInsets.symmetric(
                horizontal: SwadSpacing.sm + 2, vertical: 5),
            decoration: BoxDecoration(
              color: resolved.bg,
              borderRadius: BorderRadius.circular(SwadRadius.pill),
            ),
            child: Row(
              children: [
                if (syncing)
                  SizedBox(
                    width: 11,
                    height: 11,
                    child: CircularProgressIndicator(
                        strokeWidth: 2, color: resolved.fg),
                  )
                else
                  Icon(Icons.cloud_upload_rounded,
                      size: 13, color: resolved.fg),
                const SizedBox(width: 5),
                Text(
                  label,
                  style: TextStyle(
                    fontSize: SwadType.micro,
                    fontWeight: FontWeight.w700,
                    color: resolved.fg,
                    letterSpacing: 0.3,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Sign out, behind a confirmation.
///
/// Confirmed because signing out on a till with queued bills strands them: the
/// entries survive, but nobody is watching the queue drain.
class _SignOutButton extends ConsumerWidget {
  const _SignOutButton({required this.onSignOut});

  final Future<void> Function() onSignOut;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final pending = ref.watch(outboxPendingCountProvider);

    return IconButton(
      key: const ValueKey('nav-sign-out'),
      icon: const Icon(Icons.logout_rounded, size: 17),
      tooltip: 'Sign out',
      onPressed: () async {
        final confirmed = await showDialog<bool>(
          context: context,
          builder: (dialogContext) => AlertDialog(
            title: const Text('Sign out of this till?'),
            content: Text(
              pending > 0
                  ? 'There ${pending == 1 ? 'is' : 'are'} still $pending '
                      '${pending == 1 ? 'bill' : 'bills'} waiting to sync. '
                      'They are saved on this machine and will be sent when '
                      'someone signs in again — but nobody will be watching '
                      'until then.'
                  : 'You will need your email and password to open it again.',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(dialogContext).pop(false),
                child: const Text('Stay signed in'),
              ),
              FilledButton(
                key: const ValueKey('confirm-sign-out'),
                onPressed: () => Navigator.of(dialogContext).pop(true),
                child: const Text('Sign out'),
              ),
            ],
          ),
        );
        if (confirmed ?? false) await onSignOut();
      },
    );
  }
}

// ── Parked banner ─────────────────────────────────────────────────────────────

/// Bills the server refused. Money was taken; there is no server record.
class _ParkedBanner extends StatelessWidget {
  const _ParkedBanner({required this.count});

  final int count;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Semantics(
      liveRegion: true,
      child: Container(
        width: double.infinity,
        color: c.crimsonLight,
        padding: const EdgeInsets.symmetric(
            horizontal: SwadSpacing.lg, vertical: SwadSpacing.sm),
        child: Row(
          children: [
            Icon(Icons.error_outline_rounded, size: 16, color: c.crimson),
            const SizedBox(width: SwadSpacing.sm),
            Expanded(
              child: Text(
                '$count ${count == 1 ? 'bill' : 'bills'} could not sync and '
                'need attention. The money was taken but the server has no '
                'record — do not clear this without reconciling.',
                style: TextStyle(
                  color: c.crimson,
                  fontSize: SwadType.caption,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ── Nav rail ──────────────────────────────────────────────────────────────────

/// The left rail. Labelled, with the shortcut in each tooltip.
class _NavRail extends StatelessWidget {
  const _NavRail({
    required this.surfaces,
    required this.selectedIndex,
    required this.onSelect,
  });

  final List<DesktopSurface> surfaces;
  final int selectedIndex;
  final ValueChanged<int> onSelect;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;

    return Container(
      width: SwadSizing.navRailWidth,
      decoration: BoxDecoration(
        // bg-paper with a right border, matching the web staff shell.
        color: c.paper,
        border: Border(right: BorderSide(color: c.border)),
      ),
      child: Column(
        children: [
          const SizedBox(height: SwadSpacing.sm),
          for (final (i, surface) in surfaces.indexed)
            Padding(
              padding: const EdgeInsets.symmetric(
                  horizontal: SwadSpacing.sm, vertical: 2),
              child: _NavItem(
                surface: surface,
                selected: i == selectedIndex,
                onTap: () => onSelect(i),
              ),
            ),
          const Spacer(),
          // The product mark sits at the foot of the rail — present, but not
          // competing with the cafe's own logo in the status bar.
          const Padding(
            padding: EdgeInsets.only(bottom: SwadSpacing.md),
            child: Opacity(
              opacity: 0.5,
              child: SwadBrandLogo(
                size: SwadLogoSize.sm,
                showText: false,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _NavItem extends StatefulWidget {
  const _NavItem({
    required this.surface,
    required this.selected,
    required this.onTap,
  });

  final DesktopSurface surface;
  final bool selected;
  final VoidCallback onTap;

  @override
  State<_NavItem> createState() => _NavItemState();
}

class _NavItemState extends State<_NavItem> {
  var _hovered = false;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final selected = widget.selected;
    final fg = selected ? c.saffron : (_hovered ? c.ink : c.inkSoft);

    return Tooltip(
      // Names the shortcut, so it is discoverable instead of folklore.
      message: '${widget.surface.label} · '
          '${widget.surface.shortcut.keyLabel}',
      preferBelow: false,
      child: Semantics(
        button: true,
        selected: selected,
        label: widget.surface.label,
        child: MouseRegion(
          cursor: SystemMouseCursors.click,
          onEnter: (_) => setState(() => _hovered = true),
          onExit: (_) => setState(() => _hovered = false),
          child: GestureDetector(
            key: ValueKey('nav-${widget.surface.label.toLowerCase()}'),
            onTap: widget.onTap,
            child: AnimatedContainer(
              duration: context.motion(SwadMotion.fast),
              curve: SwadMotion.standard,
              padding: const EdgeInsets.symmetric(vertical: SwadSpacing.sm + 2),
              decoration: BoxDecoration(
                color: selected
                    ? c.saffronLight
                    : (_hovered ? c.paperDark : Colors.transparent),
                borderRadius: BorderRadius.circular(SwadRadius.md),
              ),
              child: Column(
                children: [
                  Icon(widget.surface.icon, size: 21, color: fg),
                  const SizedBox(height: 5),
                  Text(
                    widget.surface.label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: SwadType.micro,
                      fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
                      color: fg,
                      letterSpacing: 0.2,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
