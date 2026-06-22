import api from '@/lib/api';

export interface StreakData {
  current_streak: number;
  longest_streak: number;
  total_check_ins: number;
  last_scan_date: string | null;
  next_milestone: {
    day: number;
    points: number;
    days_away: number;
  } | null;
  last_7_days: {
    date: string;
    checked_in: boolean;
  }[];
}

export interface StreakMilestone {
  id: string;
  day_number: number;
  points_reward: number;
  is_active: boolean;
  reset_after: number;
}

export async function getMyStreak(): Promise<StreakData> {
  const { data } = await api.get('/scans/my-streak');
  return data;
}

export async function getMilestones(): Promise<StreakMilestone[]> {
  const { data } = await api.get('/scans/milestones');
  return data;
}

export async function createMilestone(milestone: Omit<StreakMilestone, 'id'>): Promise<StreakMilestone> {
  const { data } = await api.post('/scans/milestones', milestone);
  return data;
}

export async function updateMilestone(id: string, milestone: Partial<StreakMilestone>): Promise<StreakMilestone> {
  const { data } = await api.patch(`/scans/milestones/${id}`, milestone);
  return data;
}

export async function deleteMilestone(id: string): Promise<void> {
  await api.delete(`/scans/milestones/${id}`);
}
