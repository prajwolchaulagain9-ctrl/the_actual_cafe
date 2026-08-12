import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:swadlink_core/swadlink_core.dart';
import 'package:swadlink_ui/swadlink_ui.dart';

import '../../providers.dart';
import 'admin_shared.dart';

// ── Providers ─────────────────────────────────────────────────────────────────

final _reviewsProvider = FutureProvider.autoDispose<List<Review>>(
    (ref) => ref.watch(adminServiceProvider).reviews());

// ── Page ──────────────────────────────────────────────────────────────────────

class AdminReviewsPage extends ConsumerStatefulWidget {
  const AdminReviewsPage({super.key});

  @override
  ConsumerState<AdminReviewsPage> createState() => _AdminReviewsPageState();
}

class _AdminReviewsPageState extends ConsumerState<AdminReviewsPage> {
  String _statusFilter = 'all';

  @override
  Widget build(BuildContext context) {
    final reviews = ref.watch(_reviewsProvider);
    final c = context.swad;

    return AdminPageScaffold(
      title: 'Reviews',
      subtitle: 'Moderate customer feedback and respond',
      onRefresh: () async => ref.invalidate(_reviewsProvider),
      child: Column(
        children: [
          // KPI strip
          reviews.when(
            data: (list) {
              final pending =
                  list.where((r) => r.status == 'pending').length;
              final approved =
                  list.where((r) => r.status == 'approved').length;
              final avg = list.isEmpty
                  ? 0.0
                  : list.map((r) => r.rating).fold(0, (a, b) => a + b) /
                      list.length;
              return Row(children: [
                Expanded(
                    child: StatCard(
                        label: 'Total Reviews',
                        value: '${list.length}',
                        icon: Icons.reviews_outlined)),
                const SizedBox(width: SwadSpacing.md),
                Expanded(
                    child: StatCard(
                        label: 'Avg Rating',
                        value: avg.toStringAsFixed(1) + ' ★',
                        icon: Icons.star_outlined,
                        accent: c.turmeric)),
                const SizedBox(width: SwadSpacing.md),
                Expanded(
                    child: StatCard(
                        label: 'Pending',
                        value: '$pending',
                        icon: Icons.pending_outlined,
                        accent: c.turmeric)),
                const SizedBox(width: SwadSpacing.md),
                Expanded(
                    child: StatCard(
                        label: 'Approved',
                        value: '$approved',
                        icon: Icons.check_circle_outline,
                        accent: c.forest)),
              ]);
            },
            loading: () => const SizedBox.shrink(),
            error: (_, __) => const SizedBox.shrink(),
          ),
          const SizedBox(height: SwadSpacing.xl),

          // Status filter
          Row(children: [
            for (final s in ['all', 'pending', 'approved', 'rejected'])
              Padding(
                padding: const EdgeInsets.only(right: SwadSpacing.sm),
                child: ChoiceChip(
                  label: Text(s.toUpperCase()),
                  selected: _statusFilter == s,
                  onSelected: (_) => setState(() => _statusFilter = s),
                ),
              ),
          ]),
          const SizedBox(height: SwadSpacing.lg),

          // Reviews list
          AdminAsync<List<Review>>(
            value: reviews,
            onRetry: () => ref.invalidate(_reviewsProvider),
            emptyTitle: 'No reviews yet',
            emptyHint: 'Customer reviews will appear here.',
            data: (list) {
              final filtered = _statusFilter == 'all'
                  ? list
                  : list
                      .where((r) => r.status == _statusFilter)
                      .toList();
              if (filtered.isEmpty) {
                return Padding(
                  padding: const EdgeInsets.all(SwadSpacing.xl),
                  child: Center(
                      child: Text('No ${_statusFilter} reviews.',
                          style: TextStyle(color: c.inkSoft))),
                );
              }
              return Column(
                children: filtered.map((r) => _ReviewCard(
                      review: r,
                      onApprove: () => _moderate(ref, r, 'approved'),
                      onReject: () => _moderate(ref, r, 'rejected'),
                      onReply: () =>
                          _showReplyDialog(context, ref, r),
                    )).toList(),
              );
            },
          ),
          const SizedBox(height: SwadSpacing.xl),
        ],
      ),
    );
  }

  Future<void> _moderate(
      WidgetRef ref, Review review, String status) async {
    try {
      await ref
          .read(adminServiceProvider)
          .moderateReview(review.id, status);
      ref.invalidate(_reviewsProvider);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Failed: $e')));
      }
    }
  }

  Future<void> _showReplyDialog(
      BuildContext context, WidgetRef ref, Review review) async {
    await showDialog(
      context: context,
      builder: (ctx) => _ReplyDialog(review: review, ref: ref),
    );
    ref.invalidate(_reviewsProvider);
  }
}

// ── Review Card ───────────────────────────────────────────────────────────────

class _ReviewCard extends StatelessWidget {
  const _ReviewCard({
    required this.review,
    required this.onApprove,
    required this.onReject,
    required this.onReply,
  });

  final Review review;
  final VoidCallback onApprove;
  final VoidCallback onReject;
  final VoidCallback onReply;

  @override
  Widget build(BuildContext context) {
    final c = context.swad;
    final (statusTone, statusLabel) = switch (review.status) {
      'approved' => (StatusTone.success, 'APPROVED'),
      'rejected' => (StatusTone.danger, 'REJECTED'),
      _ => (StatusTone.warning, 'PENDING'),
    };

    return AdminSection(
      padding: const EdgeInsets.all(SwadSpacing.lg),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        // Header
        Row(children: [
          CircleAvatar(
            radius: 16,
            backgroundColor: c.saffronLight,
            child: Text(
              (review.customerName?.isNotEmpty == true)
                  ? review.customerName![0].toUpperCase()
                  : '?',
              style: TextStyle(
                  fontWeight: FontWeight.bold,
                  fontSize: 12,
                  color: c.saffronDark),
            ),
          ),
          const SizedBox(width: SwadSpacing.sm),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(review.customerName ?? 'Guest',
                  style: const TextStyle(
                      fontWeight: FontWeight.bold, fontSize: 13)),
              Text(_formatDate(review.createdAt),
                  style: TextStyle(fontSize: 11, color: c.inkSoft)),
            ]),
          ),
          // Star rating
          Row(children: List.generate(
            5,
            (i) => Icon(
              i < review.rating ? Icons.star : Icons.star_border,
              color: c.turmeric,
              size: 16,
            ),
          )),
          const SizedBox(width: SwadSpacing.sm),
          StatusPill(label: statusLabel, tone: statusTone),
        ]),
        const SizedBox(height: SwadSpacing.md),
        // Comment
        Text(review.comment,
            style: TextStyle(fontSize: 13, height: 1.5, color: c.ink)),
        // Owner reply
        if (review.ownerReply != null) ...[
          const SizedBox(height: SwadSpacing.md),
          Container(
            padding: const EdgeInsets.all(SwadSpacing.md),
            decoration: BoxDecoration(
              color: c.paperDark,
              borderRadius: BorderRadius.circular(SwadRadius.md),
              border: Border(left: BorderSide(color: c.saffron, width: 3)),
            ),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('Your reply',
                  style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      color: c.saffronDark)),
              const SizedBox(height: 4),
              Text(review.ownerReply!,
                  style: TextStyle(fontSize: 12, color: c.ink)),
            ]),
          ),
        ],
        // Actions
        const SizedBox(height: SwadSpacing.md),
        Row(children: [
          if (review.status != 'approved')
            OutlinedButton.icon(
              icon: const Icon(Icons.check, size: 14),
              label: const Text('Approve'),
              style: OutlinedButton.styleFrom(
                  foregroundColor: c.forest,
                  side: BorderSide(color: c.forest)),
              onPressed: onApprove,
            ),
          if (review.status != 'approved')
            const SizedBox(width: SwadSpacing.sm),
          if (review.status != 'rejected')
            OutlinedButton.icon(
              icon: const Icon(Icons.close, size: 14),
              label: const Text('Reject'),
              style: OutlinedButton.styleFrom(
                  foregroundColor: c.crimson,
                  side: BorderSide(color: c.crimson)),
              onPressed: onReject,
            ),
          const Spacer(),
          TextButton.icon(
            icon: const Icon(Icons.reply, size: 14),
            label: Text(review.ownerReply != null ? 'Edit Reply' : 'Reply'),
            onPressed: onReply,
          ),
        ]),
      ]),
    );
  }

  String _formatDate(DateTime d) =>
      '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
}

// ── Reply Dialog ──────────────────────────────────────────────────────────────

class _ReplyDialog extends StatefulWidget {
  const _ReplyDialog({required this.review, required this.ref});
  final Review review;
  final WidgetRef ref;

  @override
  State<_ReplyDialog> createState() => _ReplyDialogState();
}

class _ReplyDialogState extends State<_ReplyDialog> {
  late final _reply =
      TextEditingController(text: widget.review.ownerReply ?? '');
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _reply.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Reply to Review'),
      content: SizedBox(
        width: 460,
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          if (_error != null) ...[
            AdminFormError(_error!),
            const SizedBox(height: SwadSpacing.md),
          ],
          TextField(
            controller: _reply,
            maxLines: 4,
            decoration: const InputDecoration(
              hintText: 'Write a professional reply…',
              isDense: true,
            ),
          ),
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
              : const Text('Send Reply'),
        ),
      ],
    );
  }

  Future<void> _save() async {
    if (_reply.text.trim().isEmpty) {
      setState(() => _error = 'Reply cannot be empty.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await widget.ref
          .read(adminServiceProvider)
          .replyToReview(widget.review.id, _reply.text.trim());
      if (mounted) Navigator.pop(context);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }
}
