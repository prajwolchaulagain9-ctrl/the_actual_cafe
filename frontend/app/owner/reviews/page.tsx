'use client';

import { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Loader2, MessageSquare, Send, Star } from 'lucide-react';
import { listReviews, moderateReview, replyToReview, type Review } from '@/lib/services/reviewService';
import FeatureGate from '@/components/shared/FeatureGate';
import LoadError from '@/components/shared/LoadError';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function StarRow({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          size={size}
          className={i < rating ? 'fill-turmeric text-turmeric' : 'text-border fill-border'}
        />
      ))}
    </div>
  );
}

function timeAgo(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60)       return 'just now';
  if (diff < 3600)     return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400)    return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 2592000)  return `${Math.floor(diff / 86400)}d ago`;
  return new Date(iso).toLocaleDateString('en-NP', { day: 'numeric', month: 'short' });
}

// ─── Review card ──────────────────────────────────────────────────────────────

interface ReviewCardProps {
  review: Review;
  replyText: string;
  onReplyChange: (v: string) => void;
  onReply: () => void;
  onModerate: (status: 'published' | 'hidden') => void;
  submitting: boolean;
}

function ReviewCard({ review, replyText, onReplyChange, onReply, onModerate, submitting }: ReviewCardProps) {
  const initial = (review.customer_name || 'C').charAt(0).toUpperCase();
  const isPublished = review.status === 'published';
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={`bg-paper border rounded-2xl shadow-card overflow-hidden transition-all duration-200 ${isPublished ? 'border-border' : 'border-border/60 opacity-80'}`}>
      {/* Card header */}
      <div className="p-5">
        <div className="flex items-start gap-3">
          {/* Avatar */}
          <div className="w-9 h-9 rounded-full bg-saffron/10 flex items-center justify-center shrink-0">
            <span className="font-fraunces font-bold text-saffron text-base">{initial}</span>
          </div>

          {/* Meta */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div>
                <p className="font-semibold text-ink text-sm leading-none">
                  {review.customer_name || 'Anonymous'}
                </p>
                <div className="flex items-center gap-2 mt-1.5">
                  <StarRow rating={review.rating} />
                  <span className="text-[11px] text-ink-soft">{timeAgo(review.created_at)}</span>
                </div>
              </div>

              {/* Status + actions */}
              <div className="flex items-center gap-1.5 shrink-0">
                <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${isPublished ? 'bg-forest/10 text-forest' : 'bg-paper-dark text-ink-soft'}`}>
                  {isPublished ? 'Published' : 'Hidden'}
                </span>
                <button
                  onClick={() => onModerate(isPublished ? 'hidden' : 'published')}
                  title={isPublished ? 'Hide review' : 'Publish review'}
                  className={`p-1.5 rounded-lg transition-colors ${isPublished ? 'text-ink-soft hover:bg-crimson/10 hover:text-crimson' : 'text-ink-soft hover:bg-forest/10 hover:text-forest'}`}
                >
                  {isPublished ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            {/* Comment */}
            {review.comment && (
              <p className="text-sm text-ink-soft mt-2.5 leading-relaxed">{review.comment}</p>
            )}
          </div>
        </div>

        {/* Existing owner reply */}
        {review.owner_reply && (
          <div className="mt-3 ml-12 rounded-xl bg-saffron/5 border border-saffron/15 px-4 py-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-saffron/70 mb-1">Owner Reply</p>
            <p className="text-sm text-ink-soft leading-relaxed">{review.owner_reply}</p>
          </div>
        )}
      </div>

      {/* Reply input */}
      <div className="border-t border-border px-5 py-3">
        {expanded ? (
          <div className="flex gap-2">
            <input
              value={replyText}
              onChange={(e) => onReplyChange(e.target.value)}
              placeholder="Write a reply…"
              className="h-10 flex-1 rounded-xl border border-border px-3 text-sm outline-none focus:border-saffron bg-paper text-ink transition-colors"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && onReply()}
            />
            <button
              onClick={onReply}
              disabled={!replyText.trim() || submitting}
              className="h-10 px-4 rounded-xl bg-saffron text-white text-sm font-semibold flex items-center gap-1.5 hover:bg-saffron-dark transition-colors disabled:opacity-50"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={13} />}
              Reply
            </button>
            <button
              onClick={() => setExpanded(false)}
              className="h-10 px-3 rounded-xl border border-border text-sm text-ink-soft hover:bg-paper-dark transition-colors"
            >Cancel</button>
          </div>
        ) : (
          <button
            onClick={() => setExpanded(true)}
            className="text-xs font-semibold text-saffron hover:underline flex items-center gap-1"
          >
            <MessageSquare size={12} />
            {review.owner_reply ? 'Edit reply' : 'Reply to customer'}
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Rating distribution bar ─────────────────────────────────────────────────

function RatingBar({ star, count, total }: { star: number; count: number; total: number }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  const colors = ['', '#EF4444', '#F97316', '#F59E0B', '#84CC16', '#22C55E'];
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-semibold text-ink-soft w-3 text-right shrink-0">{star}</span>
      <Star size={11} className="text-turmeric fill-turmeric shrink-0" />
      <div className="flex-1 h-2 rounded-full bg-paper-dark overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, backgroundColor: colors[star] }}
        />
      </div>
      <span className="text-xs text-ink-soft w-5 text-right shrink-0">{count}</span>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

type FilterTab = 'all' | 'published' | 'hidden';
const FILTER_TABS: { label: string; value: FilterTab }[] = [
  { label: 'All', value: 'all' },
  { label: 'Published', value: 'published' },
  { label: 'Hidden', value: 'hidden' },
];

function ReviewsContent() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    listReviews().then((data) => { setReviews(data); setLoadError(null); }).catch(() => setLoadError('Could not load reviews.')).finally(() => setLoading(false));
  };
  useEffect(() => { void load(); }, []);

  const reply = async (id: string) => {
    const text = replyText[id]?.trim();
    if (!text) return;
    setSubmittingId(id);
    try {
      await replyToReview(id, text);
      setReplyText((prev) => ({ ...prev, [id]: '' }));
      load();
    } finally { setSubmittingId(null); }
  };

  const moderate = async (id: string, status: 'published' | 'hidden') => {
    await moderateReview(id, status);
    setReviews((prev) => prev.map((r) => r.id === id ? { ...r, status } : r));
  };

  const filtered = useMemo(
    () => filter === 'all' ? reviews : reviews.filter((r) => r.status === filter),
    [reviews, filter]
  );

  // Stats
  const total = reviews.length;
  const avgRating = total > 0
    ? reviews.reduce((s, r) => s + r.rating, 0) / total
    : 0;
  const dist = useMemo(() => {
    const m: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    reviews.forEach((r) => { m[r.rating] = (m[r.rating] ?? 0) + 1; });
    return m;
  }, [reviews]);
  const publishedCount = reviews.filter((r) => r.status === 'published').length;

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto pb-20 font-jakarta">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-saffron-light flex items-center justify-center">
          <MessageSquare size={19} className="text-saffron" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-ink font-fraunces">Customer Reviews</h1>
          <p className="text-sm text-ink-soft mt-0.5">Moderate and reply to customer feedback.</p>
        </div>
      </div>

      {loadError && !loading && <LoadError message={loadError} onRetry={() => void load()} />}

      {loading ? (
        <div className="flex items-center justify-center py-24 text-ink-soft gap-2">
          <Loader2 size={22} className="animate-spin text-saffron" /> Loading reviews…
        </div>
      ) : (
        <>
          {/* Stats row */}
          {total > 0 && (
            <div className="bg-paper border border-border rounded-2xl shadow-card p-5 mb-6">
              <div className="flex flex-col sm:flex-row gap-6">
                {/* Avg rating hero */}
                <div className="flex flex-col items-center justify-center text-center shrink-0 sm:pr-6 sm:border-r sm:border-border">
                  <p className="font-fraunces text-5xl font-bold text-ink leading-none">{avgRating.toFixed(1)}</p>
                  <StarRow rating={Math.round(avgRating)} size={16} />
                  <p className="text-xs text-ink-soft mt-1.5">{total} review{total !== 1 ? 's' : ''}</p>
                </div>
                {/* Distribution bars */}
                <div className="flex-1 space-y-2 justify-center flex flex-col">
                  {[5, 4, 3, 2, 1].map((s) => (
                    <RatingBar key={s} star={s} count={dist[s] ?? 0} total={total} />
                  ))}
                </div>
                {/* Summary chips */}
                <div className="flex flex-row sm:flex-col gap-2 sm:justify-center shrink-0 sm:pl-6 sm:border-l sm:border-border">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-forest font-fraunces">{publishedCount}</p>
                    <p className="text-[11px] text-ink-soft">Published</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-ink-soft font-fraunces">{total - publishedCount}</p>
                    <p className="text-[11px] text-ink-soft">Hidden</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Filter tabs */}
          <div className="flex gap-1 bg-paper-dark border border-border rounded-xl p-1 w-fit mb-5">
            {FILTER_TABS.map((t) => (
              <button
                key={t.value}
                onClick={() => setFilter(t.value)}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors ${filter === t.value ? 'bg-paper text-ink shadow-sm' : 'text-ink-soft hover:text-ink'}`}
              >
                {t.label}
                {t.value !== 'all' && (
                  <span className="ml-1.5 text-[10px] font-normal opacity-70">
                    ({t.value === 'published' ? publishedCount : total - publishedCount})
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Cards */}
          {filtered.length === 0 ? (
            <div className="bg-paper border border-border rounded-2xl p-14 text-center shadow-card">
              <MessageSquare size={28} className="mx-auto mb-3 text-ink-soft/30" />
              <p className="font-semibold text-ink">
                {total === 0 ? 'No reviews yet' : `No ${filter} reviews`}
              </p>
              <p className="text-sm text-ink-soft mt-1">
                {total === 0
                  ? 'Customer reviews will appear here once submitted.'
                  : 'Switch tabs to see other reviews.'}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {filtered.map((review) => (
                <ReviewCard
                  key={review.id}
                  review={review}
                  replyText={replyText[review.id] ?? ''}
                  onReplyChange={(v) => setReplyText((prev) => ({ ...prev, [review.id]: v }))}
                  onReply={() => reply(review.id)}
                  onModerate={(status) => moderate(review.id, status)}
                  submitting={submittingId === review.id}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function OwnerReviewsPage() {
  return (
    <FeatureGate feature="reviews">
      <ReviewsContent />
    </FeatureGate>
  );
}
