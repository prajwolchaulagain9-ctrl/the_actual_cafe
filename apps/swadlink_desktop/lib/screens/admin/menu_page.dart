import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../../providers.dart';
import 'admin_shared.dart';

// ── Providers ─────────────────────────────────────────────────────────────────

final _menuItemsAdminProvider = FutureProvider.autoDispose<List<MenuItem>>(
    (ref) => ref.watch(menuServiceProvider).items());

final _categoriesAdminProvider = FutureProvider.autoDispose<List<Category>>(
    (ref) => ref.watch(menuServiceProvider).categories());

// ── Page ──────────────────────────────────────────────────────────────────────

class AdminMenuPage extends ConsumerStatefulWidget {
  const AdminMenuPage({super.key});

  @override
  ConsumerState<AdminMenuPage> createState() => _AdminMenuPageState();
}

class _AdminMenuPageState extends ConsumerState<AdminMenuPage> {
  String _search = '';
  String? _filterCategoryId;

  @override
  Widget build(BuildContext context) {
    final items = ref.watch(_menuItemsAdminProvider);
    final cats = ref.watch(_categoriesAdminProvider);
    final c = context.swad;

    return AdminPageScaffold(
      title: 'Menu',
      subtitle: 'Manage items and categories',
      onRefresh: () async {
        ref.invalidate(_menuItemsAdminProvider);
        ref.invalidate(_categoriesAdminProvider);
      },
      actions: [
        OutlinedButton.icon(
          icon: const Icon(Icons.add, size: 16),
          label: const Text('Add Category'),
          onPressed: () => _showCategoryDialog(context, ref),
        ),
        const SizedBox(width: SwadSpacing.sm),
        FilledButton.icon(
          icon: const Icon(Icons.add, size: 16),
          label: const Text('Add Item'),
          onPressed: () => _showItemDialog(context, ref, cats.valueOrNull ?? []),
        ),
      ],
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Search + category filter
          Row(children: [
            Expanded(
              child: TextField(
                decoration: const InputDecoration(
                  hintText: 'Search items…',
                  prefixIcon: Icon(Icons.search, size: 18),
                  isDense: true,
                ),
                onChanged: (v) => setState(() => _search = v),
              ),
            ),
            const SizedBox(width: SwadSpacing.md),
            cats.when(
              data: (list) => DropdownButton<String?>(
                value: _filterCategoryId,
                hint: const Text('All categories'),
                isDense: true,
                items: [
                  const DropdownMenuItem<String?>(
                      value: null, child: Text('All categories')),
                  ...list.map((c) =>
                      DropdownMenuItem(value: c.id, child: Text(c.nameEn))),
                ],
                onChanged: (v) => setState(() => _filterCategoryId = v),
              ),
              loading: () => const SizedBox(width: 160),
              error: (_, __) => const SizedBox(width: 160),
            ),
          ]),
          const SizedBox(height: SwadSpacing.lg),

          // Categories section
          AdminSection(
            title: 'Categories',
            child: AdminAsync<List<Category>>(
              value: cats,
              onRetry: () => ref.invalidate(_categoriesAdminProvider),
              emptyTitle: 'No categories yet',
              emptyHint: 'Add a category to group your menu items.',
              data: (list) => Wrap(
                spacing: SwadSpacing.sm,
                runSpacing: SwadSpacing.sm,
                children: list.map((cat) => _CategoryChip(
                      cat: cat,
                      onEdit: () =>
                          _showCategoryDialog(context, ref, cat: cat),
                      onDelete: () =>
                          _deleteCategory(context, ref, cat),
                    )).toList(),
              ),
            ),
          ),
          const SizedBox(height: SwadSpacing.xl),

          // Items list
          AdminSection(
            title: 'Menu Items',
            trailing: items.when(
              data: (list) => Text('${list.length} items',
                  style: TextStyle(fontSize: 12, color: c.inkSoft)),
              loading: () => const SizedBox.shrink(),
              error: (_, __) => const SizedBox.shrink(),
            ),
            padding: EdgeInsets.zero,
            child: AdminAsync<List<MenuItem>>(
              value: items,
              onRetry: () => ref.invalidate(_menuItemsAdminProvider),
              emptyTitle: 'No menu items',
              emptyHint: 'Add your first menu item to start taking orders.',
              data: (list) {
                final filtered = list.where((item) {
                  final matchSearch = _search.isEmpty ||
                      item.nameEn
                          .toLowerCase()
                          .contains(_search.toLowerCase()) ||
                      item.nameNe.contains(_search);
                  final matchCat = _filterCategoryId == null ||
                      item.categoryId == _filterCategoryId;
                  return matchSearch && matchCat;
                }).toList();

                if (filtered.isEmpty) {
                  return Padding(
                    padding: const EdgeInsets.all(SwadSpacing.xl),
                    child: Center(
                        child: Text('No items match your search.',
                            style: TextStyle(color: c.inkSoft))),
                  );
                }

                return Column(
                  children: filtered.asMap().entries.map((e) {
                    final item = e.value;
                    final isLast = e.key == filtered.length - 1;
                    return _MenuItemRow(
                      item: item,
                      cats: cats.valueOrNull ?? [],
                      isLast: isLast,
                      onToggle: () => _toggle(ref, item),
                      onEdit: () => _showItemDialog(context, ref,
                          cats.valueOrNull ?? [],
                          item: item),
                      onDelete: () => _deleteItem(context, ref, item),
                    );
                  }).toList(),
                );
              },
            ),
          ),
          const SizedBox(height: SwadSpacing.xl),
        ],
      ),
    );
  }

  Future<void> _toggle(WidgetRef ref, MenuItem item) async {
    try {
      await ref.read(menuServiceProvider).toggleAvailability(item.id);
      ref.invalidate(_menuItemsAdminProvider);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Could not toggle: $e')));
      }
    }
  }

  Future<void> _deleteItem(
      BuildContext context, WidgetRef ref, MenuItem item) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => _ConfirmDialog(
        title: 'Delete "${item.nameEn}"?',
        body: 'This cannot be undone.',
        confirmLabel: 'Delete',
        isDanger: true,
      ),
    );
    if (ok == true) {
      try {
        await ref.read(menuServiceProvider).deleteItem(item.id);
        ref.invalidate(_menuItemsAdminProvider);
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('Could not delete: $e')));
        }
      }
    }
  }

  Future<void> _deleteCategory(
      BuildContext context, WidgetRef ref, Category cat) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => _ConfirmDialog(
        title: 'Delete category "${cat.nameEn}"?',
        body: 'Items in this category will be uncategorised.',
        confirmLabel: 'Delete',
        isDanger: true,
      ),
    );
    if (ok == true) {
      try {
        await ref.read(menuServiceProvider).deleteCategory(cat.id);
        ref.invalidate(_categoriesAdminProvider);
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('Could not delete: $e')));
        }
      }
    }
  }

  Future<void> _showCategoryDialog(BuildContext context, WidgetRef ref,
      {Category? cat}) async {
    await showDialog(
      context: context,
      builder: (ctx) =>
          _CategoryDialog(cat: cat, ref: ref),
    );
    ref.invalidate(_categoriesAdminProvider);
  }

  Future<void> _showItemDialog(
      BuildContext context, WidgetRef ref, List<Category> cats,
      {MenuItem? item}) async {
    await showDialog(
      context: context,
      builder: (ctx) => _ItemDialog(item: item, categories: cats, ref: ref),
    );
    ref.invalidate(_menuItemsAdminProvider);
  }
}

// ── Category Chip ─────────────────────────────────────────────────────────────

class _CategoryChip extends StatelessWidget {
  const _CategoryChip(
      {required this.cat, required this.onEdit, required this.onDelete});
  final Category cat;
  final VoidCallback onEdit;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return Container(
      decoration: BoxDecoration(
        color: c.paperDark,
        border: Border.all(color: c.border),
        borderRadius: BorderRadius.circular(SwadRadius.pill),
      ),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        const SizedBox(width: SwadSpacing.md),
        Text(cat.nameEn,
            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500)),
        const SizedBox(width: SwadSpacing.xs),
        IconButton(
          icon: const Icon(Icons.edit_outlined, size: 14),
          onPressed: onEdit,
          padding: const EdgeInsets.all(4),
          constraints: const BoxConstraints(),
          tooltip: 'Edit',
        ),
        IconButton(
          icon: Icon(Icons.delete_outline, size: 14,
              color: c.crimson),
          onPressed: onDelete,
          padding: const EdgeInsets.all(4),
          constraints: const BoxConstraints(),
          tooltip: 'Delete',
        ),
        const SizedBox(width: SwadSpacing.xs),
      ]),
    );
  }
}

// ── Menu Item Row ─────────────────────────────────────────────────────────────

class _MenuItemRow extends StatelessWidget {
  const _MenuItemRow({
    required this.item,
    required this.cats,
    required this.isLast,
    required this.onToggle,
    required this.onEdit,
    required this.onDelete,
  });

  final MenuItem item;
  final List<Category> cats;
  final bool isLast;
  final VoidCallback onToggle;
  final VoidCallback onEdit;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final catName = cats
            .where((cat) => cat.id == item.categoryId)
            .firstOrNull
            ?.nameEn ??
        '';

    return Container(
      decoration: BoxDecoration(
        border: isLast
            ? null
            : Border(bottom: BorderSide(color: c.border)),
      ),
      padding: const EdgeInsets.symmetric(
          horizontal: SwadSpacing.lg, vertical: SwadSpacing.md),
      child: Row(children: [
        // Availability indicator
        Switch(
          value: item.isAvailable,
          onChanged: (_) => onToggle(),
          materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
        ),
        const SizedBox(width: SwadSpacing.md),
        // Name + category
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Text(item.nameEn,
                  style: const TextStyle(
                      fontWeight: FontWeight.w600, fontSize: 13)),
              if (item.isTodaysSpecial) ...[
                const SizedBox(width: SwadSpacing.xs),
                StatusPill(label: 'SPECIAL', tone: StatusTone.info),
              ],
              if (!item.isAvailable) ...[
                const SizedBox(width: SwadSpacing.xs),
                StatusPill(label: 'UNAVAILABLE', tone: StatusTone.danger),
              ],
            ]),
            if (catName.isNotEmpty)
              Text(catName,
                  style: TextStyle(fontSize: 11, color: c.inkSoft)),
          ]),
        ),
        // Price
        Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
          MoneyText(item.effectivePrice,
              style: const TextStyle(
                  fontWeight: FontWeight.bold, fontSize: 14)),
          if (item.isDiscounted)
            Text(Money.format(item.price),
                style: TextStyle(
                    fontSize: 11,
                    color: c.inkSoft,
                    decoration: TextDecoration.lineThrough)),
        ]),
        const SizedBox(width: SwadSpacing.md),
        IconButton(
          icon: const Icon(Icons.edit_outlined, size: 18),
          onPressed: onEdit,
          tooltip: 'Edit',
        ),
        IconButton(
          icon: Icon(Icons.delete_outline, size: 18, color: c.crimson),
          onPressed: onDelete,
          tooltip: 'Delete',
        ),
      ]),
    );
  }
}

// ── Category Dialog ───────────────────────────────────────────────────────────

class _CategoryDialog extends StatefulWidget {
  const _CategoryDialog({this.cat, required this.ref});
  final Category? cat;
  final WidgetRef ref;

  @override
  State<_CategoryDialog> createState() => _CategoryDialogState();
}

class _CategoryDialogState extends State<_CategoryDialog> {
  late final _nameEn = TextEditingController(text: widget.cat?.nameEn ?? '');
  late final _nameNe = TextEditingController(text: widget.cat?.nameNe ?? '');
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _nameEn.dispose();
    _nameNe.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isEdit = widget.cat != null;
    return AlertDialog(
      title: Text(isEdit ? 'Edit Category' : 'Add Category'),
      content: SizedBox(
        width: 400,
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          if (_error != null) ...[
            AdminFormError(_error!),
            const SizedBox(height: SwadSpacing.md),
          ],
          AdminInput(controller: _nameEn, label: 'Name (English)'),
          const SizedBox(height: SwadSpacing.md),
          AdminInput(controller: _nameNe, label: 'Name (Nepali)'),
        ]),
      ),
      actions: [
        TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel')),
        FilledButton(
          onPressed: _saving ? null : _save,
          child: _saving
              ? const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2))
              : Text(isEdit ? 'Save' : 'Add'),
        ),
      ],
    );
  }

  Future<void> _save() async {
    if (_nameEn.text.trim().isEmpty) {
      setState(() => _error = 'English name is required.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final payload = {
        'name_en': _nameEn.text.trim(),
        'name_ne': _nameNe.text.trim(),
      };
      if (widget.cat != null) {
        await widget.ref
            .read(menuServiceProvider)
            .updateCategory(widget.cat!.id, payload);
      } else {
        await widget.ref
            .read(menuServiceProvider)
            .createCategory(payload);
      }
      if (mounted) Navigator.pop(context);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }
}

// ── Item Dialog ───────────────────────────────────────────────────────────────

class _ItemDialog extends StatefulWidget {
  const _ItemDialog(
      {this.item, required this.categories, required this.ref});
  final MenuItem? item;
  final List<Category> categories;
  final WidgetRef ref;

  @override
  State<_ItemDialog> createState() => _ItemDialogState();
}

class _ItemDialogState extends State<_ItemDialog> {
  late final _nameEn =
      TextEditingController(text: widget.item?.nameEn ?? '');
  late final _nameNe =
      TextEditingController(text: widget.item?.nameNe ?? '');
  late final _price = TextEditingController(
      text: widget.item != null ? Money.format(widget.item!.price) : '');
  late final _description =
      TextEditingController(text: widget.item?.descriptionEn ?? '');
  late String? _categoryId = widget.item?.categoryId;
  late bool _isAvailable = widget.item?.isAvailable ?? true;
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _nameEn.dispose();
    _nameNe.dispose();
    _price.dispose();
    _description.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isEdit = widget.item != null;
    return AlertDialog(
      title: Text(isEdit ? 'Edit Item' : 'Add Item'),
      content: SizedBox(
        width: 500,
        child: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            if (_error != null) ...[
              AdminFormError(_error!),
              const SizedBox(height: SwadSpacing.md),
            ],
            Row(children: [
              Expanded(
                  child: AdminInput(
                      controller: _nameEn, label: 'Name (English)')),
              const SizedBox(width: SwadSpacing.md),
              Expanded(
                  child: AdminInput(
                      controller: _nameNe, label: 'Name (Nepali)')),
            ]),
            const SizedBox(height: SwadSpacing.md),
            Row(children: [
              Expanded(
                child: AdminInput(
                  controller: _price,
                  label: 'Price (Rs)',
                  keyboardType:
                      const TextInputType.numberWithOptions(decimal: true),
                ),
              ),
              const SizedBox(width: SwadSpacing.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Category',
                        style: const TextStyle(
                            fontSize: 12, fontWeight: FontWeight.w600)),
                    const SizedBox(height: SwadSpacing.xs),
                    DropdownButtonFormField<String?>(
                      value: _categoryId,
                      hint: const Text('Select category'),
                      isDense: true,
                      decoration: const InputDecoration(isDense: true),
                      items: [
                        const DropdownMenuItem<String?>(
                            value: null, child: Text('No category')),
                        ...widget.categories.map((c) => DropdownMenuItem(
                            value: c.id, child: Text(c.nameEn))),
                      ],
                      onChanged: (v) => setState(() => _categoryId = v),
                    ),
                  ],
                ),
              ),
            ]),
            const SizedBox(height: SwadSpacing.md),
            AdminInput(
                controller: _description,
                label: 'Description (optional)'),
            const SizedBox(height: SwadSpacing.md),
            Row(children: [
              Checkbox(
                  value: _isAvailable,
                  onChanged: (v) =>
                      setState(() => _isAvailable = v ?? true)),
              const Text('Available'),
            ]),
          ]),
        ),
      ),
      actions: [
        TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel')),
        FilledButton(
          onPressed: _saving ? null : _save,
          child: _saving
              ? const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2))
              : Text(isEdit ? 'Save' : 'Add'),
        ),
      ],
    );
  }

  Future<void> _save() async {
    if (_nameEn.text.trim().isEmpty) {
      setState(() => _error = 'English name is required.');
      return;
    }
    final price = double.tryParse(_price.text.replaceAll(',', ''));
    if (price == null) {
      setState(() => _error = 'Enter a valid price.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final payload = {
        'name_en': _nameEn.text.trim(),
        'name_ne': _nameNe.text.trim(),
        'price': price,
        if (_categoryId != null) 'category_id': _categoryId,
        if (_description.text.isNotEmpty) 'description': _description.text,
        'is_available': _isAvailable,
      };
      if (widget.item != null) {
        await widget.ref
            .read(menuServiceProvider)
            .updateItem(widget.item!.id, payload);
      } else {
        await widget.ref.read(menuServiceProvider).createItem(payload);
      }
      if (mounted) Navigator.pop(context);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }
}

// ── Confirm Dialog ────────────────────────────────────────────────────────────

class _ConfirmDialog extends StatelessWidget {
  const _ConfirmDialog({
    required this.title,
    required this.body,
    required this.confirmLabel,
    this.isDanger = false,
  });
  final String title;
  final String body;
  final String confirmLabel;
  final bool isDanger;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    return AlertDialog(
      title: Text(title),
      content: Text(body),
      actions: [
        TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel')),
        FilledButton(
          style: isDanger
              ? FilledButton.styleFrom(backgroundColor: c.crimson)
              : null,
          onPressed: () => Navigator.pop(context, true),
          child: Text(confirmLabel),
        ),
      ],
    );
  }
}
