'use client';

import { useEffect, useState } from 'react';
import { Flame, Award, Calendar, Target, Trophy } from 'lucide-react';
import { getMyStreak, type StreakData } from '@/lib/services/streakService';
import { LoadingSkeleton } from '@/components/shared';

export default function MyStreak() {
  const [streak, setStreak] = useState<StreakData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMyStreak()
      .then(setStreak)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSkeleton variant="card" />;
  if (!streak) return null;

  return (
    <div className="bg-white rounded-3xl p-6 md:p-8 border border-border shadow-sm mb-12">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center">
          <Flame size={24} className="text-orange-500" />
        </div>
        <div>
          <h2 className="font-fraunces text-2xl font-bold text-ink flex items-center gap-2">
            {streak.current_streak > 0 ? (
              <>🔥 {streak.current_streak}-Day Streak</>
            ) : (
              <>Start Your Streak</>
            )}
          </h2>
          <p className="text-ink-soft text-sm font-medium">Scan a table QR daily to earn rewards</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-paper-dark rounded-2xl p-5 border border-border flex items-center gap-4">
          <Trophy size={32} className="text-saffron" />
          <div>
            <p className="text-xs text-ink-soft font-bold uppercase tracking-widest">Longest Streak</p>
            <p className="font-fraunces text-2xl font-bold text-ink">{streak.longest_streak} Days</p>
          </div>
        </div>
        <div className="bg-paper-dark rounded-2xl p-5 border border-border flex items-center gap-4">
          <Target size={32} className="text-forest" />
          <div>
            <p className="text-xs text-ink-soft font-bold uppercase tracking-widest">Total Visits</p>
            <p className="font-fraunces text-2xl font-bold text-ink">{streak.total_check_ins}</p>
          </div>
        </div>
        {streak.next_milestone ? (
          <div className="bg-saffron-light/50 rounded-2xl p-5 border border-saffron/20 flex items-center gap-4">
            <Award size={32} className="text-saffron" />
            <div>
              <p className="text-xs text-saffron-dark font-bold uppercase tracking-widest">Next Reward</p>
              <p className="font-bold text-ink">
                {streak.next_milestone.points} pts in {streak.next_milestone.days_away} day{streak.next_milestone.days_away !== 1 ? 's' : ''}
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-paper-dark rounded-2xl p-5 border border-border flex items-center gap-4 opacity-50">
            <Award size={32} className="text-ink-soft" />
            <div>
              <p className="text-xs text-ink-soft font-bold uppercase tracking-widest">Next Reward</p>
              <p className="font-bold text-ink">No milestones set</p>
            </div>
          </div>
        )}
      </div>

      <div>
        <p className="text-sm font-bold text-ink-soft uppercase tracking-widest mb-4 flex items-center gap-2">
          <Calendar size={16} /> Last 7 Days
        </p>
        <div className="flex gap-2 justify-between max-w-lg">
          {streak.last_7_days.map((day, i) => {
            const dateObj = new Date(day.date);
            const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'short' });
            return (
              <div key={i} className="flex flex-col items-center gap-2 flex-1">
                <div 
                  className={`w-full aspect-square rounded-full flex items-center justify-center border-2 transition-all ${
                    day.checked_in 
                      ? 'bg-orange-500 border-orange-500 text-white shadow-md' 
                      : 'bg-paper border-border text-ink-soft'
                  }`}
                >
                  {day.checked_in ? <Flame size={18} /> : <span className="w-2 h-2 rounded-full bg-border-strong" />}
                </div>
                <span className={`text-[10px] font-bold uppercase ${day.checked_in ? 'text-orange-600' : 'text-ink-soft'}`}>
                  {dayName}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
