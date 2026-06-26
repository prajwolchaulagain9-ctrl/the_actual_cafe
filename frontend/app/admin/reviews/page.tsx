'use client';

import { useEffect, useState } from 'react';
import { EyeOff, MessageSquare, Send, Star } from 'lucide-react';
import { listReviews, moderateReview, replyToReview, type Review } from '@/lib/services/reviewService';

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  const load = () => listReviews().then(setReviews).catch(console.error);
  useEffect(() => { void load(); }, []);

  const reply = async (id: string) => {
    const text = replyText[id]?.trim();
    if (!text) return;
    await replyToReview(id, text);
    setReplyText({ ...replyText, [id]: '' });
    load();
  };

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto w-full pb-20 font-jakarta">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink font-fraunces flex items-center gap-2">
          <MessageSquare size={22} className="text-forest" /> Reviews
        </h1>
        <p className="text-sm text-ink-soft mt-1">Moderate visible reviews and reply for each cafe.</p>
      </div>
      <div className="flex flex-col gap-4">
        {reviews.map((review) => (
          <div key={review.id} className="bg-white border border-border rounded-2xl p-5 shadow-card">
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
            <div className="mt-4 flex flex-col sm:flex-row gap-2">
              <input
                value={replyText[review.id] || ''}
                onChange={(e) => setReplyText({ ...replyText, [review.id]: e.target.value })}
                placeholder="Write owner reply..."
                className="h-11 flex-1 rounded-xl border border-border px-3 text-sm outline-none focus:border-forest focus:ring-2 focus:ring-forest/20"
              />
              <button
                onClick={() => reply(review.id)}
                className="h-11 px-4 rounded-xl bg-forest text-white font-semibold text-sm flex items-center gap-2 hover:bg-forest/90 transition-colors"
              >
                <Send size={15} /> Reply
              </button>
              <button
                onClick={() => moderateReview(review.id, 'hidden').then(load)}
                className="h-11 px-4 rounded-xl border border-border text-crimson font-semibold text-sm flex items-center gap-2 hover:bg-crimson-light transition-colors"
              >
                <EyeOff size={15} /> Hide
              </button>
            </div>
          </div>
        ))}
        {reviews.length === 0 && (
          <div className="bg-white border border-border rounded-2xl p-12 text-center shadow-card">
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
