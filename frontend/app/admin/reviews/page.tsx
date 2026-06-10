'use client';

import { useEffect, useState } from 'react';
import { EyeOff, MessageSquare, Send, Star } from 'lucide-react';
import { listReviews, moderateReview, replyToReview, type Review } from '@/lib/services/reviewService';

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  const load = () => listReviews().then(setReviews).catch(console.error);
  useEffect(() => {
    void load();
  }, []);

  const reply = async (id: string) => {
    const text = replyText[id]?.trim();
    if (!text) return;
    await replyToReview(id, text);
    setReplyText({ ...replyText, [id]: '' });
    load();
  };

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto w-full pb-20">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink flex items-center gap-2"><MessageSquare size={24} /> Reviews</h1>
        <p className="text-sm text-ink-soft mt-1">Moderate visible reviews and reply for each cafe.</p>
      </div>
      <div className="grid gap-4">
        {reviews.map((review) => (
          <div key={review.id} className="bg-white border border-border rounded-lg p-5">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
              <div>
                <p className="font-semibold text-ink">{review.customer_name || 'Customer'}</p>
                <div className="mt-1 flex gap-0.5 text-turmeric">
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star key={index} size={15} className={index < review.rating ? 'fill-turmeric' : 'opacity-25'} />
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                {(['published', 'hidden'] as const).map((status) => (
                  <button
                    key={status}
                    onClick={() => moderateReview(review.id, status).then(load)}
                    className={`min-h-9 px-3 rounded-lg text-xs font-bold ${review.status === status ? 'bg-forest text-white' : 'bg-paper-dark text-ink-soft'}`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>
            <p className="mt-3 text-sm text-ink-soft">{review.comment}</p>
            {review.owner_reply && (
              <div className="mt-3 rounded-lg bg-paper-dark border-l-2 border-forest p-3 text-sm text-ink-soft">
                {review.owner_reply}
              </div>
            )}
            <div className="mt-4 flex flex-col sm:flex-row gap-2">
              <input
                value={replyText[review.id] || ''}
                onChange={(event) => setReplyText({ ...replyText, [review.id]: event.target.value })}
                placeholder="Write owner reply"
                className="h-11 flex-1 rounded-lg border border-border px-3 outline-none focus:border-forest"
              />
              <button onClick={() => reply(review.id)} className="min-h-11 px-4 rounded-lg bg-forest text-white font-semibold flex items-center justify-center gap-2">
                <Send size={16} /> Reply
              </button>
              <button onClick={() => moderateReview(review.id, 'hidden').then(load)} className="min-h-11 px-4 rounded-lg border border-border text-crimson font-semibold flex items-center justify-center gap-2">
                <EyeOff size={16} /> Hide
              </button>
            </div>
          </div>
        ))}
        {reviews.length === 0 && <div className="bg-white border border-border rounded-lg p-8 text-center text-ink-soft">No reviews yet.</div>}
      </div>
    </div>
  );
}
