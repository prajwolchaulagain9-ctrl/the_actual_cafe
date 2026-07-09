'use client';

import { useEffect, useState } from 'react';
import { EyeOff, Loader2, MessageSquare, Send, Star } from 'lucide-react';
import { listReviews, moderateReview, replyToReview, type Review } from '@/lib/services/reviewService';
import { Button, Input, LoadError } from '@/components/shared';

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [replying, setReplying] = useState<string | null>(null);
  const [replyError, setReplyError] = useState<string | null>(null);

  const load = () => listReviews().then((data) => { setReviews(data); setLoadError(null); }).catch(() => setLoadError('Could not load reviews.'));
  useEffect(() => { void load(); }, []);

  const reply = async (id: string) => {
    const text = replyText[id]?.trim();
    if (!text || replying === id) return;
    setReplying(id);
    setReplyError(null);
    try {
      await replyToReview(id, text);
      setReplyText((prev) => ({ ...prev, [id]: '' }));
      void load();
    } catch {
      setReplyError('Could not post reply. Please try again.');
    } finally {
      setReplying(null);
    }
  };

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto w-full pb-20 font-jakarta">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink font-fraunces flex items-center gap-2">
          <MessageSquare size={22} className="text-forest" /> Reviews
        </h1>
        <p className="text-sm text-ink-soft mt-1">Moderate visible reviews and reply for each cafe.</p>
      </div>
      {loadError && <LoadError message={loadError} onRetry={() => void load()} />}
      <div className="flex flex-col gap-4">
        {reviews.map((review) => (
          <div key={review.id} className="bg-paper border border-border rounded-2xl p-5 shadow-card">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
              <div>
                <p className="font-semibold text-ink">{review.customer_name || 'Customer'}</p>
                <div className="mt-1 flex gap-0.5">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star key={index} size={15} className={index < review.rating ? 'fill-turmeric text-turmeric' : 'text-border'} />
                  ))}
                </div>
              </div>
              <div className="flex gap-2 flex-wrap">
                {(['published', 'hidden'] as const).map((status) => (
                  <button
                    key={status}
                    onClick={() => moderateReview(review.id, status).then(load)}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors ${review.status === status ? 'bg-forest text-white' : 'bg-paper-dark text-ink-soft hover:bg-paper'}`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>
            <p className="mt-3 text-sm text-ink-soft">{review.comment}</p>
            {review.owner_reply && (
              <div className="mt-3 rounded-xl bg-paper-dark border-l-2 border-forest p-3 text-sm text-ink-soft">
                {review.owner_reply}
              </div>
            )}
            <div className="mt-4 flex flex-col gap-2">
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  value={replyText[review.id] || ''}
                  onChange={(e) => setReplyText({ ...replyText, [review.id]: e.target.value })}
                  placeholder="Write owner reply..."
                  className="flex-1"
                />
                <Button
                  variant="forest"
                  onClick={() => reply(review.id)}
                  disabled={replying === review.id}
                  leftIcon={replying === review.id ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                >
                  {replying === review.id ? 'Posting…' : 'Reply'}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => moderateReview(review.id, 'hidden').then(load)}
                  leftIcon={<EyeOff size={15} />}
                  className="text-crimson"
                >
                  Hide
                </Button>
              </div>
              {replyError && replying === null && (
                <p className="text-xs text-crimson">{replyError}</p>
              )}
            </div>
          </div>
        ))}
        {reviews.length === 0 && (
          <div className="bg-paper border border-border rounded-2xl p-12 text-center shadow-card">
            <div className="w-14 h-14 rounded-2xl bg-paper-dark flex items-center justify-center mb-4 mx-auto">
              <MessageSquare size={26} className="text-ink-soft" />
            </div>
            <p className="font-semibold text-ink">No reviews yet</p>
            <p className="text-sm text-ink-soft mt-1">Customer reviews will appear here once submitted.</p>
          </div>
        )}
      </div>
    </div>
  );
}
