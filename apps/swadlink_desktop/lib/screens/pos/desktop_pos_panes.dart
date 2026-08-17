import 'package:decimal/decimal.dart';
import 'package:flutter/material.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

/// The till's menu pane: search, categories, and the item grid.
///
/// Desktop-native and deliberately NOT the shared [PosScreen] from swadlink_ui —
/// that widget also drives the mobile waiter app, where a 150px tile and a
/// collapsing single-pane layout are correct. A till has a keyboard, a cursor and
/// 1366 horizontal pixels, and wants none of those compromises.
class DesktopMenuPane extends StatelessWidget {
  const DesktopMenuPane({
    super.key,
    required this.categories,
    required this.items,
    required this.cart,
    required this.query,
    required this.categoryId,
    required this.onQueryChanged,
    required this.onCategoryChanged,
    required this.onItemTap,
    required this.searchFocus,
    required this.searchController,
    this.loading = false,
  });

  final List<Category> categories;
  final List<MenuItem> items;
  final Cart cart;
  final String query;
  final String? categoryId;
  final ValueChanged<String> onQueryChanged;
  final ValueChanged<String?> onCategoryChanged;
  final ValueChanged<MenuItem> onItemTap;
  final FocusNode searchFocus;
  final TextEditingController searchController;
  final bool loading;

  List<MenuItem> get _visible {
    final q = query.trim().toLowerCase();
    return items.where((i) {
      if (categoryId != null && i.categoryId != categoryId) return false;
      if (q.isEmpty) return true;
      // Match both scripts: staff search in whichever they type fastest.
      return i.nameEn.toLowerCase().contains(q) || i.nameNe.contains(q);
    }).toList();
  }

  /// How many items each category holds, so the rail can show counts. A cashier
  /// learning the menu benefits from knowing a category has three items, not
  /// thirty, before opening it.
  Map<String, int> get _counts {
    final counts = <String, int>{};
    for (final item in items) {
      counts[item.categoryId] = (counts[item.categoryId] ?? 0) + 1;
    }
    return counts;
  }

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final visible = _visible;

    return Container(
      color: c.paperDark,
      child: Column(
        children: [
          _searchBar(context),
          _categoryRail(context),
          Expanded(
            child: loading
                ? const _MenuSkeleton()
                : (visible.isEmpty
                    ? _empty(context)
                    : _grid(context, visible)),
          ),
        ],
      ),
    );
  }

  Widget _searchBar(BuildContext context) {
    final c = context.swad;
    return Container(
      padding: const EdgeInsets.fromLTRB(SwadSpacing.md, SwadSpacing.md,
          SwadSpacing.md, SwadSpacing.sm),
      color: c.paper,
      child: Row(
        children: [
          Expanded(
            child: TextField(
              key: const ValueKey('pos-search'),
              controller: searchController,
              focusNode: searchFocus,
              onChanged: onQueryChanged,
              textInputAction: TextInputAction.search,
              decoration: InputDecoration(
                // Names the shortcut in the placeholder, exactly as the web POS
                // does — otherwise nobody finds it.
                hintText: 'Search the menu…  (press /)',
                prefixIcon: Icon(Icons.search_rounded, size: 18, color: c.inkSoft),
                suffixIcon: query.isEmpty
                    ? null
                    : IconButton(
                        icon: const Icon(Icons.close_rounded, size: 16),
                        tooltip: 'Clear search (Esc)',
                        onPressed: () {
                          searchController.clear();
                          onQueryChanged('');
                        },
                      ),
                isDense: true,
                contentPadding: const EdgeInsets.symmetric(
                    horizontal: SwadSpacing.md, vertical: SwadSpacing.md),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _categoryRail(BuildContext context) {
    final c = context.swad;
    final counts = _counts;

    return Container(
      height: 52,
      decoration: BoxDecoration(
        color: c.paper,
        border: Border(bottom: BorderSide(color: c.border)),
      ),
      child: ListView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: SwadSpacing.md),
        children: [
          Center(
            child: _CategoryChip(
              label: 'All',
              count: items.length,
              selected: categoryId == null,
              onTap: () => onCategoryChanged(null),
            ),
          ),
          for (final cat in categories)
            Center(
              child: Padding(
                padding: const EdgeInsets.only(left: SwadSpacing.sm),
                child: _CategoryChip(
                  label: cat.nameEn,
                  count: counts[cat.id] ?? 0,
                  selected: categoryId == cat.id,
                  onTap: () => onCategoryChanged(cat.id),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _empty(BuildContext context) => SwadEmptyState(
        icon: query.isEmpty
            ? Icons.restaurant_menu_rounded
            : Icons.search_off_rounded,
        title: query.isEmpty ? 'No items in this category' : 'No matches',
        message: query.isEmpty
            ? 'Pick another category, or add items in the admin panel.'
            : 'Nothing matches "$query". Try a shorter word, or search in '
                'Nepali.',
        action: query.isEmpty
            ? null
            : OutlinedButton(
                onPressed: () {
                  searchController.clear();
                  onQueryChanged('');
                },
                child: const Text('Clear search'),
              ),
      );

  Widget _grid(BuildContext context, List<MenuItem> visible) =>
      GridView.builder(
        padding: const EdgeInsets.all(SwadSpacing.md),
        gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
          // Wider tiles than the phone's 220: a till has the room, and a bigger
          // target is a faster, more accurate tap during a rush.
          maxCrossAxisExtent: 232,
          mainAxisExtent: 104,
          crossAxisSpacing: SwadSpacing.md,
          mainAxisSpacing: SwadSpacing.md,
        ),
        itemCount: visible.length,
        itemBuilder: (_, i) {
          final item = visible[i];
          return DesktopMenuTile(
            key: ValueKey('pos-item-${item.id}'),
            item: item,
            quantityInCart: cart.quantityOf(item.id),
            onTap: () => onItemTap(item),
          );
        },
      );
}

/// A category chip with the number of items it holds.
class _CategoryChip extends StatefulWidget {
  const _CategoryChip({
    required this.label,
    required this.count,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final int count;
  final bool selected;
  final VoidCallback onTap;

  @override
  State<_CategoryChip> createState() => _CategoryChipState();
}

class _CategoryChipState extends State<_CategoryChip> {
  var _hovered = false;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final selected = widget.selected;

    return Semantics(
      button: true,
      selected: selected,
      child: MouseRegion(
        cursor: SystemMouseCursors.click,
        onEnter: (_) => setState(() => _hovered = true),
        onExit: (_) => setState(() => _hovered = false),
        child: GestureDetector(
          onTap: widget.onTap,
          child: AnimatedContainer(
            duration: context.motion(SwadMotion.fast),
            curve: SwadMotion.standard,
            padding: const EdgeInsets.symmetric(
                horizontal: SwadSpacing.lg, vertical: SwadSpacing.sm + 1),
            decoration: BoxDecoration(
              // Ink, not saffron, for the active category — matching the web
              // POS, and leaving saffron to mean "in the cart".
              color: selected
                  ? c.ink
                  : (_hovered ? c.paperDark : Colors.transparent),
              borderRadius: BorderRadius.circular(SwadRadius.pill),
              border: Border.all(
                color: selected ? c.ink : c.border,
              ),
            ),
            child: Row(
              children: [
                Text(
                  widget.label,
                  style: TextStyle(
                    color: selected ? c.paper : c.ink,
                    fontWeight: FontWeight.w700,
                    fontSize: SwadType.caption,
                  ),
                ),
                if (widget.count > 0) ...[
                  const SizedBox(width: SwadSpacing.sm - 2),
                  Text(
                    '${widget.count}',
                    style: TextStyle(
                      color: selected
                          ? c.paper.withValues(alpha: 0.6)
                          : c.inkSoft.withValues(alpha: 0.8),
                      fontWeight: FontWeight.w600,
                      fontSize: SwadType.micro,
                      fontFeatures: SwadType.tabular,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// A menu item tile sized for a till.
///
/// Carries its own hover state: on a desktop the cursor is the primary pointer,
/// and a grid with no hover feedback feels dead. The lift is colour and shadow
/// only — a tile that moves would shift the whole grid under the cursor.
class DesktopMenuTile extends StatefulWidget {
  const DesktopMenuTile({
    super.key,
    required this.item,
    required this.onTap,
    this.quantityInCart = 0,
  });

  final MenuItem item;
  final VoidCallback onTap;
  final int quantityInCart;

  @override
  State<DesktopMenuTile> createState() => _DesktopMenuTileState();
}

class _DesktopMenuTileState extends State<DesktopMenuTile> {
  var _hovered = false;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final item = widget.item;
    final unavailable = !item.isAvailable;
    final inCart = widget.quantityInCart > 0;

    final Color border = unavailable
        ? c.border
        : (inCart
            ? c.saffron
            : (_hovered ? c.saffron.withValues(alpha: 0.5) : c.border));

    return Semantics(
      button: !unavailable,
      enabled: !unavailable,
      label: '${item.nameEn}, ${Money.format(item.effectivePrice)}'
          '${unavailable ? ', unavailable' : ''}',
      child: MouseRegion(
        cursor: unavailable
            ? SystemMouseCursors.forbidden
            : SystemMouseCursors.click,
        onEnter: (_) => setState(() => _hovered = true),
        onExit: (_) => setState(() => _hovered = false),
        child: GestureDetector(
          // Tapping an unavailable item must do nothing — the kitchen cannot
          // make it, and letting it into a cart guarantees a refund later.
          onTap: unavailable ? null : widget.onTap,
          child: Opacity(
            opacity: unavailable ? 0.55 : 1,
            child: AnimatedContainer(
              duration: context.motion(SwadMotion.fast),
              curve: SwadMotion.standard,
              padding: const EdgeInsets.all(SwadSpacing.md),
              decoration: BoxDecoration(
                color: inCart ? c.saffronLight : c.paper,
                borderRadius: BorderRadius.circular(SwadRadius.lg),
                border: Border.all(color: border, width: inCart ? 2 : 1),
                boxShadow: _hovered && !unavailable
                    ? SwadShadow.hover
                    : SwadShadow.none,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (item.imageUrl != null && item.imageUrl!.isNotEmpty) ...[
                        ClipRRect(
                          borderRadius: BorderRadius.circular(SwadRadius.sm),
                          child: Image.network(
                            item.imageUrl!,
                            width: 34,
                            height: 34,
                            fit: BoxFit.cover,
                            errorBuilder: (_, _, _) => const SizedBox.shrink(),
                          ),
                        ),
                        const SizedBox(width: SwadSpacing.xs + 2),
                      ],
                      Expanded(
                        child: Text(
                          item.nameEn,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontWeight: FontWeight.w700,
                            fontSize: SwadType.bodySmall,
                            color: c.ink,
                            height: 1.25,
                          ),
                        ),
                      ),
                      if (inCart) ...[
                        const SizedBox(width: SwadSpacing.xs),
                        // The count badge doubles as the "it went in" receipt
                        // for the tap.
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 7, vertical: 2),
                          decoration: BoxDecoration(
                            color: c.saffron,
                            borderRadius:
                                BorderRadius.circular(SwadRadius.pill),
                          ),
                          child: Text(
                            '${widget.quantityInCart}',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: SwadType.overline,
                              fontWeight: FontWeight.w800,
                              fontFeatures: SwadType.tabular,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                  const Spacer(),
                  // Both prices must survive a narrow tile: an overflowing price
                  // row is the one thing here a cashier cannot afford to misread.
                  Row(
                    children: [
                      Flexible(
                        child: Text(
                          Money.format(item.effectivePrice),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: SwadType.money(
                            size: SwadType.moneyMedium - 2,
                            color: c.saffronDark,
                          ),
                        ),
                      ),
                      if (item.isDiscounted) ...[
                        const SizedBox(width: SwadSpacing.xs + 2),
                        // The struck-through list price is what makes a special
                        // legible as a discount rather than just a lower number.
                        Flexible(
                          child: Text(
                            Money.format(item.price),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: SwadType.overline,
                              color: c.inkSoft,
                              decoration: TextDecoration.lineThrough,
                              fontFeatures: SwadType.tabular,
                            ),
                          ),
                        ),
                      ],
                      if (unavailable) ...[
                        const Spacer(),
                        const StatusPill(
                            label: 'SOLD OUT', tone: StatusTone.danger),
                      ],
                    ],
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

/// Placeholder tiles while the menu loads.
///
/// Reserves the grid's shape so nothing jumps when the real items arrive.
class _MenuSkeleton extends StatelessWidget {
  const _MenuSkeleton();

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return GridView.builder(
      padding: const EdgeInsets.all(SwadSpacing.md),
      gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
        maxCrossAxisExtent: 232,
        mainAxisExtent: 104,
        crossAxisSpacing: SwadSpacing.md,
        mainAxisSpacing: SwadSpacing.md,
      ),
      itemCount: 12,
      itemBuilder: (_, _) => Container(
        padding: const EdgeInsets.all(SwadSpacing.md),
        decoration: BoxDecoration(
          color: c.paper,
          borderRadius: BorderRadius.circular(SwadRadius.lg),
          border: Border.all(color: c.border),
        ),
        child: const Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SwadSkeleton(width: 120),
            SizedBox(height: SwadSpacing.sm),
            SwadSkeleton(width: 70, height: 10),
            Spacer(),
            SwadSkeleton(width: 84, height: 16),
          ],
        ),
      ),
    );
  }
}

/// The till's cart pane.
///
/// Order type, table, customer, lines, totals and the two actions that commit a
/// sale. Everything a cashier needs to close a bill without leaving this column.
class DesktopCartPane extends StatelessWidget {
  const DesktopCartPane({
    super.key,
    required this.cart,
    required this.onQuantityChanged,
    required this.onRemove,
    required this.onClear,
    required this.onSubmit,
    required this.onSettle,
    required this.onOrderTypeChanged,
    required this.onPickTable,
    required this.onPickCustomer,
    this.busy = false,
    this.orderSent = false,
  });

  final Cart cart;
  final void Function(CartLine line, int quantity) onQuantityChanged;
  final void Function(CartLine line) onRemove;
  final VoidCallback onClear;
  final VoidCallback onSubmit;
  final VoidCallback onSettle;
  final ValueChanged<OrderType> onOrderTypeChanged;
  final VoidCallback onPickTable;
  final VoidCallback onPickCustomer;
  final bool busy;

  /// True once this cart has been sent to the kitchen, so the button can say
  /// "Update kitchen" rather than pretending nothing has happened.
  final bool orderSent;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;

    return Container(
      decoration: BoxDecoration(
        color: c.paper,
        border: Border(left: BorderSide(color: c.border)),
      ),
      child: Column(
        children: [
          _header(context),
          Expanded(
            child: cart.isEmpty
                ? _empty(context)
                : ListView.separated(
                    padding: const EdgeInsets.all(SwadSpacing.md),
                    itemCount: cart.lines.length,
                    separatorBuilder: (_, _) =>
                        const SizedBox(height: SwadSpacing.sm - 2),
                    itemBuilder: (_, i) => _CartLineRow(
                      line: cart.lines[i],
                      busy: busy,
                      onQuantityChanged: onQuantityChanged,
                      onRemove: onRemove,
                    ),
                  ),
          ),
          _totals(context),
        ],
      ),
    );
  }

  Widget _header(BuildContext context) {
    final c = context.swad;
    final dineIn = cart.orderType == OrderType.dineIn;

    return Container(
      padding: const EdgeInsets.all(SwadSpacing.md),
      decoration: BoxDecoration(
        color: c.paper,
        border: Border(bottom: BorderSide(color: c.border)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'Current order',
                  style: TextStyle(
                    fontFamily: SwadType.display,
                    package: SwadType.package,
                    fontFamilyFallback: SwadType.fallback,
                    fontSize: SwadType.title,
                    fontWeight: FontWeight.w700,
                    fontVariations: const [FontVariation('wght', 700)],
                    color: c.ink,
                    letterSpacing: -0.3,
                  ),
                ),
              ),
              if (cart.isNotEmpty)
                TextButton.icon(
                  key: const ValueKey('cart-clear'),
                  onPressed: busy ? null : onClear,
                  icon: Icon(Icons.delete_outline_rounded,
                      size: 15, color: c.crimson),
                  label: Text('Clear', style: TextStyle(color: c.crimson)),
                  style: TextButton.styleFrom(
                    padding: const EdgeInsets.symmetric(
                        horizontal: SwadSpacing.sm),
                    minimumSize: const Size(0, 32),
                  ),
                ),
            ],
          ),
          const SizedBox(height: SwadSpacing.sm),

          SwadSegmented<OrderType>(
            segments: const [
              (
                value: OrderType.dineIn,
                label: 'Dine in',
                icon: Icons.restaurant_rounded
              ),
              (
                value: OrderType.takeaway,
                label: 'Takeaway',
                icon: Icons.shopping_bag_outlined
              ),
            ],
            value: cart.orderType,
            enabled: !busy,
            onChanged: onOrderTypeChanged,
          ),
          const SizedBox(height: SwadSpacing.sm),

          Row(
            children: [
              // Only dine-in needs a table, and Cart.blockedReason enforces it —
              // so this control has to exist, or a dine-in cart can never be
              // sent at all.
              if (dineIn)
                Expanded(
                  child: _AttachButton(
                    key: const ValueKey('cart-pick-table'),
                    icon: Icons.table_restaurant_rounded,
                    label: cart.tableName ?? 'Select table',
                    filled: cart.tableId != null,
                    required: cart.tableId == null,
                    onTap: busy ? null : onPickTable,
                  ),
                ),
              if (dineIn) const SizedBox(width: SwadSpacing.sm),
              Expanded(
                child: _AttachButton(
                  key: const ValueKey('cart-pick-customer'),
                  icon: Icons.person_outline_rounded,
                  label: cart.customer?.displayName ?? 'Add customer',
                  filled: cart.customer != null,
                  onTap: busy ? null : onPickCustomer,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _empty(BuildContext context) => const SwadEmptyState(
        icon: Icons.shopping_cart_outlined,
        title: 'No items yet',
        message: 'Click a menu item to start the bill.',
        compact: true,
      );

  Widget _totals(BuildContext context) {
    final c = context.swad;
    final blocked = cart.blockedReason;

    return Container(
      padding: const EdgeInsets.all(SwadSpacing.md),
      decoration: BoxDecoration(
        color: c.paper,
        border: Border(top: BorderSide(color: c.border)),
        boxShadow: SwadShadow.bottomBar,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _totalRow(context, '${cart.itemCount} '
              '${cart.itemCount == 1 ? 'item' : 'items'}', cart.subtotal),
          if (cart.discountAmount != null) ...[
            const SizedBox(height: SwadSpacing.xs),
            _totalRow(context, 'Discount', cart.discountAmount!,
                negative: true),
          ],
          const Padding(
            padding: EdgeInsets.symmetric(vertical: SwadSpacing.sm),
            child: Divider(height: 1),
          ),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                'Total',
                style: TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: SwadType.subtitle,
                  color: c.ink,
                ),
              ),
              const Spacer(),
              Text(
                'Rs ',
                style: TextStyle(
                  fontSize: SwadType.bodySmall,
                  fontWeight: FontWeight.w600,
                  color: c.saffronDark.withValues(alpha: 0.7),
                ),
              ),
              Text(
                Money.format(cart.grandTotal),
                style: SwadType.money(
                  size: SwadType.moneyLarge,
                  color: c.saffronDark,
                  weight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: SwadSpacing.md),

          // Tell the cashier *why* they cannot proceed. A greyed-out button
          // with no explanation is the most common POS support call.
          if (blocked != null && cart.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: SwadSpacing.sm),
              child: Text(
                blocked,
                key: const ValueKey('cart-blocked-reason'),
                style: TextStyle(
                  fontSize: SwadType.caption,
                  color: c.crimson,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),

          Row(
            children: [
              Expanded(
                child: SizedBox(
                  height: SwadSizing.posButtonHeight - 6,
                  child: OutlinedButton.icon(
                    key: const ValueKey('cart-send-to-kitchen'),
                    onPressed: (busy || !cart.canSubmit) ? null : onSubmit,
                    icon: const Icon(Icons.soup_kitchen_outlined, size: 16),
                    label: Text(orderSent ? 'Update' : 'Kitchen'),
                  ),
                ),
              ),
              const SizedBox(width: SwadSpacing.sm),
              Expanded(
                flex: 2,
                child: SizedBox(
                  height: SwadSizing.posButtonHeight - 6,
                  child: FilledButton(
                    key: const ValueKey('cart-settle'),
                    onPressed: (busy || !cart.canSubmit) ? null : onSettle,
                    child: busy
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(
                                strokeWidth: 2, color: Colors.white),
                          )
                        : Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              const Icon(Icons.payments_rounded, size: 16),
                              const SizedBox(width: SwadSpacing.sm - 2),
                              const Text('Bill & pay'),
                              const SizedBox(width: SwadSpacing.sm),
                              const SwadKeyHint(['F4']),
                            ],
                          ),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _totalRow(BuildContext context, String label, Decimal amount,
      {bool negative = false}) {
    final c = context.swad;
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label,
            style: TextStyle(fontSize: SwadType.caption, color: c.inkSoft)),
        Row(
          children: [
            if (negative)
              Text('−',
                  style:
                      TextStyle(fontSize: SwadType.caption, color: c.forest)),
            MoneyText(
              amount,
              showCurrency: false,
              style: TextStyle(
                fontSize: SwadType.caption,
                color: negative ? c.forest : c.inkSoft,
              ),
            ),
          ],
        ),
      ],
    );
  }
}

/// A "table" or "customer" attach button.
///
/// Shows the attached value once set, so the cashier can read the state of the
/// bill without opening anything. A missing dine-in table is marked, because it
/// is the one attachment that blocks the sale.
class _AttachButton extends StatelessWidget {
  const _AttachButton({
    super.key,
    required this.icon,
    required this.label,
    required this.filled,
    required this.onTap,
    this.required = false,
  });

  final IconData icon;
  final String label;
  final bool filled;
  final VoidCallback? onTap;
  final bool required;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final Color fg = filled
        ? c.saffronDark
        : (required ? c.crimson : c.inkSoft);
    final Color bg = filled
        ? c.saffronLight
        : (required ? c.crimsonLight : c.paperDark);

    return Semantics(
      button: true,
      child: MouseRegion(
        cursor: onTap == null
            ? SystemMouseCursors.basic
            : SystemMouseCursors.click,
        child: GestureDetector(
          onTap: onTap,
          child: Container(
            height: 38,
            padding:
                const EdgeInsets.symmetric(horizontal: SwadSpacing.sm + 2),
            decoration: BoxDecoration(
              color: bg,
              borderRadius: BorderRadius.circular(SwadRadius.sm + 2),
              border: Border.all(
                color: filled
                    ? c.saffron.withValues(alpha: 0.4)
                    : (required
                        ? c.crimson.withValues(alpha: 0.3)
                        : c.border),
              ),
            ),
            child: Row(
              children: [
                Icon(icon, size: 15, color: fg),
                const SizedBox(width: SwadSpacing.sm - 2),
                Expanded(
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: SwadType.caption,
                      fontWeight: FontWeight.w600,
                      color: fg,
                    ),
                  ),
                ),
                Icon(Icons.unfold_more_rounded, size: 13, color: fg),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// One line in the cart.
class _CartLineRow extends StatefulWidget {
  const _CartLineRow({
    required this.line,
    required this.busy,
    required this.onQuantityChanged,
    required this.onRemove,
  });

  final CartLine line;
  final bool busy;
  final void Function(CartLine line, int quantity) onQuantityChanged;
  final void Function(CartLine line) onRemove;

  @override
  State<_CartLineRow> createState() => _CartLineRowState();
}

class _CartLineRowState extends State<_CartLineRow> {
  var _hovered = false;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final line = widget.line;

    return MouseRegion(
      onEnter: (_) => setState(() => _hovered = true),
      onExit: (_) => setState(() => _hovered = false),
      child: AnimatedContainer(
        duration: context.motion(SwadMotion.fast),
        key: ValueKey('cart-line-${line.item.id}-${line.instructions ?? ''}'),
        padding: const EdgeInsets.all(SwadSpacing.sm),
        decoration: BoxDecoration(
          color: _hovered ? c.saffronLight.withValues(alpha: 0.4) : c.paperDark,
          borderRadius: BorderRadius.circular(SwadRadius.md),
          border: Border.all(
            color: _hovered ? c.saffron.withValues(alpha: 0.3) : c.border,
          ),
        ),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    line.item.nameEn,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontWeight: FontWeight.w600,
                      fontSize: SwadType.bodySmall,
                      color: c.ink,
                      height: 1.25,
                    ),
                  ),
                  const SizedBox(height: 1),
                  Row(
                    children: [
                      Text(
                        Money.format(line.unitPrice),
                        style: TextStyle(
                          fontSize: SwadType.overline,
                          color: c.inkSoft,
                          fontFeatures: SwadType.tabular,
                        ),
                      ),
                      Text(
                        ' each',
                        style: TextStyle(
                            fontSize: SwadType.overline, color: c.inkSoft),
                      ),
                    ],
                  ),
                  if (line.instructions?.isNotEmpty ?? false)
                    Padding(
                      padding: const EdgeInsets.only(top: 2),
                      child: Text(
                        line.instructions!,
                        style: TextStyle(
                          fontSize: SwadType.overline,
                          color: c.turmeric,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(width: SwadSpacing.sm),
            _CompactStepper(
              quantity: line.quantity,
              enabled: !widget.busy,
              // One at the floor turns the minus into a delete, so undoing a
              // mis-tap is a single gesture rather than two.
              onDecrementAtFloor: () => widget.onRemove(line),
              onChanged: (q) => widget.onQuantityChanged(line, q),
            ),
            const SizedBox(width: SwadSpacing.sm),
            SizedBox(
              width: 72,
              child: Align(
                alignment: Alignment.centerRight,
                child: Text(
                  Money.format(line.lineTotal),
                  style: SwadType.money(
                    size: SwadType.bodySmall,
                    color: c.ink,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// A tighter stepper than the shared [QtyStepper], for a dense cart column.
class _CompactStepper extends StatelessWidget {
  const _CompactStepper({
    required this.quantity,
    required this.onChanged,
    required this.onDecrementAtFloor,
    this.enabled = true,
  });

  final int quantity;
  final ValueChanged<int> onChanged;
  final VoidCallback onDecrementAtFloor;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final atFloor = quantity <= 1;

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        _button(
          context,
          icon: atFloor ? Icons.delete_outline_rounded : Icons.remove_rounded,
          danger: atFloor,
          label: atFloor ? 'Remove item' : 'Decrease quantity',
          onTap: !enabled
              ? null
              : (atFloor ? onDecrementAtFloor : () => onChanged(quantity - 1)),
        ),
        Container(
          constraints: const BoxConstraints(minWidth: 30),
          alignment: Alignment.center,
          child: Text(
            '$quantity',
            style: TextStyle(
              fontWeight: FontWeight.w700,
              fontSize: SwadType.body,
              color: c.ink,
              fontFeatures: SwadType.tabular,
            ),
          ),
        ),
        _button(
          context,
          icon: Icons.add_rounded,
          label: 'Increase quantity',
          onTap: (!enabled || quantity >= 99) ? null : () => onChanged(quantity + 1),
        ),
      ],
    );
  }

  Widget _button(
    BuildContext context, {
    required IconData icon,
    required String label,
    required VoidCallback? onTap,
    bool danger = false,
  }) {
    final c = context.swad;
    final on = onTap != null;
    final fg = danger ? c.crimson : c.ink;

    return Semantics(
      button: true,
      enabled: on,
      label: label,
      child: Tooltip(
        message: label,
        waitDuration: const Duration(milliseconds: 700),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(SwadRadius.sm),
          child: Container(
            width: 30,
            height: 30,
            decoration: BoxDecoration(
              color: on ? c.paper : c.paperDark,
              borderRadius: BorderRadius.circular(SwadRadius.sm),
              border: Border.all(
                  color: on ? c.borderStrong : c.border.withValues(alpha: 0.5)),
            ),
            child: Icon(icon,
                size: 15, color: on ? fg : c.inkSoft.withValues(alpha: 0.5)),
          ),
        ),
      ),
    );
  }
}
