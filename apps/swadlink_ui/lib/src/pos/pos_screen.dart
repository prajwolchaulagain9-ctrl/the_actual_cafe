import 'package:flutter/material.dart';
import 'package:swadlink_core/swadlink_core.dart';

import '../theme/swad_theme.dart';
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
    required this.onSettle,
    this.isOnline = true,
    this.queuedCount = 0,
    this.isSyncing = false,
    this.busy = false,
    this.loading = false,
  });

  final List<Category> categories;
  final List<MenuItem> items;
  final Cart cart;
  final ValueChanged<Cart> onCartChanged;
  final VoidCallback onSubmit;
  final VoidCallback onSettle;
  final bool isOnline;
  final int queuedCount;
  final bool isSyncing;
  final bool busy;
  final bool loading;

  @override
  State<PosScreen> createState() => _PosScreenState();
}

class _PosScreenState extends State<PosScreen> {
  String? _categoryId;
  String _query = '';
  var _showCartOnNarrow = false;

  List<MenuItem> get _visible {
    final q = _query.trim().toLowerCase();
    return widget.items.where((i) {
      if (_categoryId != null && i.categoryId != _categoryId) return false;
      if (q.isEmpty) return true;
      // Match both scripts: staff search in whichever they type fastest.
      return i.nameEn.toLowerCase().contains(q) || i.nameNe.contains(q);
    }).toList();
  }

  void _add(MenuItem item) =>
      widget.onCartChanged(widget.cart.add(item));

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
              backgroundColor: context.swad.saffron,
              foregroundColor: Colors.white,
              icon: const Icon(Icons.shopping_cart),
              label: Text('${widget.cart.itemCount} · '
                  '${Money.format(widget.cart.grandTotal)}'),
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
            ),
          ),
        ],
      );

  Widget _searchBar(BuildContext context) => Padding(
        padding: const EdgeInsets.all(SwadSpacing.md),
        child: TextField(
          key: const ValueKey('pos-search'),
          onChanged: (v) => setState(() => _query = v),
          decoration: const InputDecoration(
            hintText: 'Search the menu',
            prefixIcon: Icon(Icons.search, size: 18),
            isDense: true,
          ),
        ),
      );

  Widget _categoryRail(BuildContext context) {
    return SizedBox(
      height: 44,
      child: ListView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: SwadSpacing.md),
        children: [
          _chip(context, label: 'All', selected: _categoryId == null,
              onTap: () => setState(() => _categoryId = null)),
          for (final cat in widget.categories)
            _chip(context,
                label: cat.nameEn,
                selected: _categoryId == cat.id,
                onTap: () => setState(() => _categoryId = cat.id)),
        ].map((w) => Padding(
              padding: const EdgeInsets.only(right: SwadSpacing.sm),
              child: Center(child: w),
            )).toList(),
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
      child: Container(
        padding: const EdgeInsets.symmetric(
            horizontal: SwadSpacing.lg, vertical: SwadSpacing.sm),
        decoration: BoxDecoration(
          color: selected ? c.saffron : c.paperDark,
          borderRadius: BorderRadius.circular(SwadRadius.pill),
          border: Border.all(color: selected ? c.saffron : c.border),
        ),
        child: Text(
          label,
          style: TextStyle(
            color: selected ? Colors.white : c.ink,
            fontWeight: FontWeight.bold,
            fontSize: 12,
          ),
        ),
      ),
    );
  }

  Widget _grid(BuildContext context) {
    final items = _visible;
    if (items.isEmpty) {
      return Center(
        child: Text(
          _query.isEmpty ? 'No items in this category' : 'No matches',
          style: TextStyle(color: context.swad.inkSoft),
        ),
      );
    }
    return GridView.builder(
      padding: const EdgeInsets.all(SwadSpacing.md),
      gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
        maxCrossAxisExtent: 220,
        mainAxisExtent: 118,
        crossAxisSpacing: SwadSpacing.sm,
        mainAxisSpacing: SwadSpacing.sm,
      ),
      itemCount: items.length,
      itemBuilder: (_, i) {
        final item = items[i];
        return MenuItemTile(
          key: ValueKey('pos-item-${item.id}'),
          item: item,
          quantityInCart: widget.cart.quantityOf(item.id),
          onTap: () => _add(item),
        );
      },
    );
  }
}
