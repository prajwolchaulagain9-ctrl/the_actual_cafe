import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../providers.dart';
import 'admin/admin_pages.dart';

/// Signed-in user — decides what the admin surface may show.
final adminUserProvider = FutureProvider<AuthUser?>((ref) async {
  try {
    return await ref.watch(authServiceProvider).me();
  } catch (_) {
    // A till must keep working when /auth/me is unreachable; null hides
    // nothing (the server still enforces) but keeps the shell stable.
    return null;
  }
});

final adminCapabilitiesProvider = Provider<AdminCapabilities>((ref) {
  final user = ref.watch(adminUserProvider).valueOrNull;
  // Default to the least-privileged role; the server 403s anything higher.
  return AdminCapabilities(user?.role ?? UserRole.waiter);
});

/// The plan banner, used by every admin page header.
final adminCafeProfileProvider = FutureProvider<CafeProfileData?>((ref) async {
  try {
    return await ref.watch(cafeServiceProvider).profileDetail();
  } catch (_) {
    return null;
  }
});

/// The till's admin portal: a faithful desktop port of the web `/admin` area.
///
/// One destination per web route, grouped the same way, with the same copy and
/// the same status semantics. Desktop-only by design — a manager reconciles a
/// shift at the till. Read-mostly by policy: the actions exposed are the ones a
/// manager needs mid-service; full account CRUD stays in the web app.
class AdminScreen extends ConsumerStatefulWidget {
  const AdminScreen({super.key});

  @override
  ConsumerState<AdminScreen> createState() => _AdminScreenState();
}

class _NavDestination {
  const _NavDestination({
    required this.icon,
    required this.label,
    required this.builder,
    this.requiresRevenue = false,
  });

  final IconData icon;
  final String label;
  final WidgetBuilder builder;

  /// Mirrors the web guard: revenue pages are hidden from floor staff.
  final bool requiresRevenue;
}

class _NavSection {
  const _NavSection({required this.label, required this.items});
  final String label;
  final List<_NavDestination> items;
}

class _AdminScreenState extends ConsumerState<AdminScreen> {
  var _selected = 0;

  late final List<_NavSection> _sections = [
    _NavSection(label: 'Operations', items: [
      _NavDestination(
        icon: Icons.point_of_sale_outlined,
        label: 'Dashboard',
        builder: (_) => const AdminDashboardPage(),
        requiresRevenue: true,
      ),
      _NavDestination(
        icon: Icons.restaurant_menu_outlined,
        label: 'Menu',
        builder: (_) => const AdminMenuPage(),
      ),
      _NavDestination(
        icon: Icons.table_bar_outlined,
        label: 'Tables & QR',
        builder: (_) => const AdminTablesPage(),
      ),
      _NavDestination(
        icon: Icons.inventory_2_outlined,
        label: 'Inventory',
        builder: (_) => const AdminInventoryPage(),
      ),
    ]),
    _NavSection(label: 'Guests', items: [
      _NavDestination(
        icon: Icons.groups_outlined,
        label: 'Customers',
        builder: (_) => const AdminCustomersPage(),
        requiresRevenue: true,
      ),
      _NavDestination(
        icon: Icons.reviews_outlined,
        label: 'Reviews',
        builder: (_) => const AdminReviewsPage(),
      ),
      _NavDestination(
        icon: Icons.redeem_outlined,
        label: 'Loyalty',
        builder: (_) => const AdminLoyaltyPage(),
        requiresRevenue: true,
      ),
      _NavDestination(
        icon: Icons.confirmation_number_outlined,
        label: 'Coupons',
        builder: (_) => const AdminCouponsPage(),
      ),
    ]),
    _NavSection(label: 'Settings', items: [
      _NavDestination(
        icon: Icons.store_outlined,
        label: 'Cafe Profile',
        builder: (_) => const AdminCafeProfilePage(),
      ),
      _NavDestination(
        icon: Icons.badge_outlined,
        label: 'Staff',
        builder: (_) => const AdminStaffPage(),
      ),
      _NavDestination(
        icon: Icons.lock_outline,
        label: 'Security',
        builder: (_) => const AdminSecurityPage(),
      ),
    ]),
  ];

  List<_NavDestination> get _flat =>
      [for (final s in _sections) ...s.items];

  @override
  Widget build(BuildContext context) {
    final caps = ref.watch(adminCapabilitiesProvider);
    final profile = ref.watch(adminCafeProfileProvider);
    final online = ref.watch(connectivityStateProvider);

    final visible = _flat.where((d) => !d.requiresRevenue || caps.canViewRevenue).toList();
    final index = _selected.clamp(0, (visible.length - 1).clamp(0, 999));
    final current = visible[index];

    return Scaffold(
      body: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _Sidebar(
            sections: _sections,
            visible: visible,
            selectedIndex: index,
            onSelect: (i) => setState(() => _selected = i),
          ),
          const VerticalDivider(width: 1),
          Expanded(
            child: Column(
              children: [
                _TopBar(profile: profile.valueOrNull, online: online),
                Expanded(child: current.builder(context)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Sidebar extends StatelessWidget {
  const _Sidebar({
    required this.sections,
    required this.visible,
    required this.selectedIndex,
    required this.onSelect,
  });

  final List<_NavSection> sections;
  final List<_NavDestination> visible;
  final int selectedIndex;
  final ValueChanged<int> onSelect;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    var flatIndex = 0;
    // Build the flat index values that survive after filtering.
    final visibleIndices = <int>[
      for (var i = 0; i < _allFlat().length; i++)
        if (visible.contains(_allFlat()[i])) i,
    ];

    return Container(
      width: 230,
      color: c.paperDark,
      child: ListView(
        padding: const EdgeInsets.symmetric(
            vertical: SwadSpacing.lg, horizontal: SwadSpacing.sm),
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: SwadSpacing.md),
            child: Text(
              'ADMIN PORTAL',
              style: TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.bold,
                  letterSpacing: 1.5,
                  color: c.inkSoft),
            ),
          ),
          const SizedBox(height: SwadSpacing.md),
          for (final section in sections)
            if (section.items.any(visible.contains)) ...[
              Padding(
                padding: const EdgeInsets.fromLTRB(SwadSpacing.md,
                    SwadSpacing.md, SwadSpacing.md, SwadSpacing.xs),
                child: Text(section.label.toUpperCase(),
                    style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.bold,
                        letterSpacing: 1.2,
                        color: c.inkSoft.withValues(alpha: 0.7))),
              ),
              for (final item in section.items.where(visible.contains))
                _buildTile(context, item, visibleIndices[flatIndex++]),
            ],
        ],
      ),
    );
  }

  List<_NavDestination> _allFlat() =>
      [for (final s in sections) ...s.items];

  Widget _buildTile(BuildContext context, _NavDestination item, int index) {
    final c = context.swad;
    final isActive = index == selectedIndex;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 1),
      child: Material(
        color: isActive ? c.saffronLight : Colors.transparent,
        borderRadius: BorderRadius.circular(SwadRadius.md),
        child: InkWell(
          onTap: () => onSelect(index),
          borderRadius: BorderRadius.circular(SwadRadius.md),
          child: Padding(
            padding: const EdgeInsets.symmetric(
                horizontal: SwadSpacing.md, vertical: SwadSpacing.sm),
            child: Row(children: [
              Icon(item.icon,
                  size: 16,
                  color: isActive ? c.saffronDark : c.inkSoft),
              const SizedBox(width: SwadSpacing.sm),
              Expanded(
                child: Text(item.label,
                    style: TextStyle(
                        fontSize: 13,
                        fontWeight:
                            isActive ? FontWeight.bold : FontWeight.w500,
                        color: isActive ? c.saffronDark : c.ink)),
              ),
              if (isActive)
                Container(
                    width: 6,
                    height: 6,
                    decoration:
                        BoxDecoration(color: c.saffron, shape: BoxShape.circle)),
            ]),
          ),
        ),
      ),
    );
  }
}

class _TopBar extends StatelessWidget {
  const _TopBar({required this.profile, required this.online});
  final CafeProfileData? profile;
  final bool online;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final days = profile?.daysRemaining;
    final trial = (profile?.planTier ?? 'trial') == 'trial';
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(
              horizontal: SwadSpacing.xl, vertical: SwadSpacing.sm),
          decoration: BoxDecoration(
              color: c.paper, border: Border(bottom: BorderSide(color: c.border))),
          child: Row(children: [
            Icon(Icons.store_mall_directory_outlined, size: 18, color: c.saffron),
            const SizedBox(width: SwadSpacing.sm),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(profile?.name ?? 'Cafe',
                    style: const TextStyle(
                        fontWeight: FontWeight.bold, fontSize: 13)),
                Text(
                  [
                    if (profile?.planTier != null) profile!.planTier.toUpperCase(),
                    if (days != null) '$days days ${days >= 0 ? "left" : "overdue"}',
                  ].join(' · '),
                  style: TextStyle(fontSize: 11, color: c.inkSoft),
                ),
              ]),
            ),
            StatusPill(
              label: online ? 'ONLINE' : 'OFFLINE',
              tone: online ? StatusTone.success : StatusTone.danger,
            ),
          ]),
        ),
        if (trial && days != null && days <= 7)
          Container(
            width: double.infinity,
            color: days < 0 ? c.crimsonLight : c.turmericLight,
            padding: const EdgeInsets.symmetric(
                horizontal: SwadSpacing.xl, vertical: SwadSpacing.sm),
            child: Text(
              days < 0
                  ? 'Your trial has expired. Contact Swad Link to reactivate.'
                  : 'Trial ends in $days day${days == 1 ? '' : 's'} — contact Swad Link to extend.',
              style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: days < 0 ? c.crimson : c.turmeric),
            ),
          ),
      ],
    );
  }
}
