import 'package:flutter/material.dart';
import 'package:swadlink_core/swadlink_core.dart';

import '../theme/swad_theme.dart';
import '../widgets/primitives.dart';
import '../widgets/widgets.dart';
import 'cart_panel.dart';

/// The POS screen.
///
/// A port of `frontend/app/staff/pos/page.tsx` — category rail, searchable item
/// grid, and a cart panel. Presentational by design: state is owned by the host
/// app so this widget can be driven by tests, by Riverpod, or by a preview.
///
/// Two-pane above [SwadSizing.twoPaneBreakpoint] (a till or landscape tablet),
/// tabbed below (a phone), from the same widget tree.
class PosScreen extends StatefulWidget {
  const PosScreen({
    super.key,
    required this.categories,
    required this.items,
    required this.cart,
    required this.onCartChanged,
    required this.onSubmit,
    this.onSettle,
    this.submitLabel = 'Send to kitchen',
    this.isOnline = true,
    this.queuedCount = 0,
    this.isSyncing = false,
    this.busy = false,
    this.loading = false,
    this.favouriteIds = const <String>{},
    this.recentIds = const <String>[],
    this.onToggleFavourite,
    this.onItemSelected,
  });

  final List<Category> categories;
  final List<MenuItem> items;
  final Cart cart;
  final ValueChanged<Cart> onCartChanged;
  final VoidCallback onSubmit;
  final VoidCallback? onSettle;
  final String submitLabel;
  final bool isOnline;
  final int queuedCount;
  final bool isSyncing;
  final bool busy;
  final bool loading;
  final Set<String> favouriteIds;
  final List<String> recentIds;
  final ValueChanged<String>? onToggleFavourite;
  final ValueChanged<String>? onItemSelected;

  @override
  State<PosScreen> createState() => _PosScreenState();
}

class _PosScreenState extends State<PosScreen> {
  String? _categoryId;
  String _query = '';
  String? _quickFilter;
  var _showCartOnNarrow = false;

  List<MenuItem> get _visible {
    final q = _query.trim().toLowerCase();
    return widget.items.where((i) {
      if (_quickFilter == 'favourites' && !widget.favouriteIds.contains(i.id)) return false;
      if (_quickFilter == 'recent' && !widget.recentIds.contains(i.id)) return false;
      if (_categoryId != null && i.categoryId != _categoryId) return false;
      if (q.isEmpty) return true;
      // Match both scripts: staff search in whichever they type fastest.
      return i.nameEn.toLowerCase().contains(q) || i.nameNe.contains(q);
    }).toList();
  }

  void _add(MenuItem item) {
    widget.onItemSelected?.call(item.id);
    widget.onCartChanged(widget.cart.add(item));
  }

  @override
  Widget build(BuildContext context) {
    final wide = context.isWide;

    return Scaffold(
      backgroundColor: context.swad.paper,
      body: SafeArea(
        child: Column(
          children: [
            ConnectionBanner(
              isOnline: widget.isOnline,
              queuedCount: widget.queuedCount,
              isSyncing: widget.isSyncing,
            ),
            Expanded(
              child: wide ? _twoPane(context) : _narrow(context),
            ),
          ],
        ),
      ),
      // On a phone the cart is a sheet, so it needs a way back.
      floatingActionButton: (!wide && !_showCartOnNarrow && widget.cart.isNotEmpty)
          ? FloatingActionButton.extended(
              key: const ValueKey('pos-view-cart'),
              onPressed: () => setState(() => _showCartOnNarrow = true),
              backgroundColor: context.swad.forest,
              foregroundColor: Colors.white,
              // Forest, not saffron: this is the confirm-and-proceed action, and
              // the web POS uses the same green for its floating cart bar.
              icon: const Icon(Icons.shopping_cart_rounded, size: 18),
              label: Text(
                '${widget.cart.itemCount} · '
                'Rs ${Money.format(widget.cart.grandTotal)}',
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                  fontFeatures: SwadType.tabular,
                ),
              ),
            )
          : null,
    );
  }

  Widget _twoPane(BuildContext context) => Row(
        children: [
          Expanded(flex: 3, child: _menuPane(context)),
          SizedBox(width: 380, child: _cartPane(context)),
        ],
      );

  Widget _narrow(BuildContext context) =>
      _showCartOnNarrow ? _cartPane(context) : _menuPane(context);

  Widget _menuPane(BuildContext context) {
    if (widget.loading) {
      return const Center(child: CircularProgressIndicator());
    }
    return Column(
      children: [
        _searchBar(context),
        _categoryRail(context),
        Expanded(child: _grid(context)),
      ],
    );
  }

  Widget _cartPane(BuildContext context) => Column(
        children: [
          if (!context.isWide)
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                key: const ValueKey('pos-back-to-menu'),
                onPressed: () => setState(() => _showCartOnNarrow = false),
                icon: const Icon(Icons.arrow_back, size: 16),
                label: const Text('Back to menu'),
              ),
            ),
          Expanded(
            child: CartPanel(
              cart: widget.cart,
              busy: widget.busy,
              onQuantityChanged: (line, qty) => widget.onCartChanged(
                widget.cart.setQuantity(line.item.id, qty,
                    instructions: line.instructions),
              ),
              onRemove: (line) => widget.onCartChanged(
                widget.cart.remove(line.item.id, instructions: line.instructions),
              ),
              onClear: () => widget.onCartChanged(widget.cart.clear()),
              onSubmit: widget.onSubmit,
              onSettle: widget.onSettle,
              submitLabel: widget.submitLabel,
            ),
          ),
        ],
      );

  Widget _searchBar(BuildContext context) {
    final c = context.swad;
    return Container(
      color: c.paper,
      padding: const EdgeInsets.fromLTRB(
          SwadSpacing.md, SwadSpacing.md, SwadSpacing.md, SwadSpacing.sm),
      child: TextField(
        key: const ValueKey('pos-search'),
        onChanged: (v) => setState(() => _query = v),
        textInputAction: TextInputAction.search,
        decoration: InputDecoration(
          hintText: 'Search the menu',
          prefixIcon: Icon(Icons.search_rounded, size: 18, color: c.inkSoft),
          isDense: true,
          contentPadding: const EdgeInsets.symmetric(
              horizontal: SwadSpacing.md, vertical: SwadSpacing.md),
        ),
      ),
    );
  }

  Widget _categoryRail(BuildContext context) {
    final c = context.swad;
    return Container(
      height: 50,
      decoration: BoxDecoration(
        color: c.paper,
        border: Border(bottom: BorderSide(color: c.border)),
      ),
      child: ListView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: SwadSpacing.md),
        children: [
          _chip(context,
              label: 'All',
              selected: _categoryId == null,
              onTap: () => setState(() => _categoryId = null)),
          for (final cat in widget.categories)
            _chip(context,
                label: cat.nameEn,
                selected: _categoryId == cat.id,
                onTap: () => setState(() => _categoryId = cat.id)),
          if (widget.onToggleFavourite != null)
            _chip(context, label: 'Favourites', selected: _quickFilter == 'favourites', onTap: () => setState(() => _quickFilter = _quickFilter == 'favourites' ? null : 'favourites')),
          if (widget.onToggleFavourite != null)
            _chip(context, label: 'Recent', selected: _quickFilter == 'recent', onTap: () => setState(() => _quickFilter = _quickFilter == 'recent' ? null : 'recent')),
        ]
            .map((w) => Padding(
                  padding: const EdgeInsets.only(right: SwadSpacing.sm),
                  child: Center(child: w),
                ))
            .toList(),
      ),
    );
  }

  Widget _chip(BuildContext context,
      {required String label,
      required bool selected,
      required VoidCallback onTap}) {
    final c = context.swad;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(SwadRadius.pill),
      child: AnimatedContainer(
        duration: context.motion(SwadMotion.fast),
        curve: SwadMotion.standard,
        padding: const EdgeInsets.symmetric(
            horizontal: SwadSpacing.lg, vertical: SwadSpacing.sm + 1),
        decoration: BoxDecoration(
          // Ink for the active category, matching the till and the web POS.
          // Saffron is reserved for "in the cart", so the two never compete.
          color: selected ? c.ink : c.paperDark,
          borderRadius: BorderRadius.circular(SwadRadius.pill),
          border: Border.all(color: selected ? c.ink : c.border),
        ),
        child: Text(
          label,
          style: TextStyle(
            color: selected ? c.paper : c.ink,
            fontWeight: FontWeight.w700,
            fontSize: SwadType.caption,
          ),
        ),
      ),
    );
  }

  Widget _grid(BuildContext context) {
    final items = _visible;
    if (items.isEmpty) {
      return SwadEmptyState(
        icon: _query.isEmpty
            ? Icons.restaurant_menu_rounded
            : Icons.search_off_rounded,
        // Both titles are asserted verbatim by pos_screen_test.dart.
        title: _query.isEmpty ? 'No items in this category' : 'No matches',
        message: _query.isEmpty
            ? 'Try another category.'
            : 'Nothing matches "$_query". Try a shorter word, or search in '
                'Nepali.',
        compact: true,
      );
    }
    return GridView.builder(
      padding: const EdgeInsets.fromLTRB(SwadSpacing.md, SwadSpacing.md,
          SwadSpacing.md,
          // Clears the cart FAB, which would otherwise sit on top of the last
          // row of items — exactly the row a waiter is reaching for.
          SwadSpacing.xxxl + SwadSpacing.lg),
      gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
        maxCrossAxisExtent: 220,
        mainAxisExtent: 118,
        crossAxisSpacing: SwadSpacing.sm + 2,
        mainAxisSpacing: SwadSpacing.sm + 2,
      ),
      itemCount: items.length,
      itemBuilder: (_, i) {
        final item = items[i];
        return Stack(children: [
          Positioned.fill(child: MenuItemTile(key: ValueKey('pos-item-${item.id}'), item: item, quantityInCart: widget.cart.quantityOf(item.id), onTap: () => _add(item))),
          if (widget.onToggleFavourite != null) Positioned(top: 2, right: 2, child: IconButton(tooltip: widget.favouriteIds.contains(item.id) ? 'Remove favourite' : 'Add favourite', visualDensity: VisualDensity.compact, icon: Icon(widget.favouriteIds.contains(item.id) ? Icons.star_rounded : Icons.star_border_rounded, color: widget.favouriteIds.contains(item.id) ? context.swad.turmeric : context.swad.inkSoft), onPressed: () => widget.onToggleFavourite!(item.id))),
        ]);
      },
    );
  }
}
