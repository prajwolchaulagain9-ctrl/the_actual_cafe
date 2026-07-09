'use client';

import { useEffect, useState } from 'react';
import { Flame, Plus, Trash2, Edit2, Loader2, Save } from 'lucide-react';
import { getMilestones, createMilestone, updateMilestone, deleteMilestone, type StreakMilestone } from '@/lib/services/streakService';
import { LoadingSkeleton, Toast, ConfirmSheet, type ToastType } from '@/components/shared';

export default function AdminStreaksPage() {
  const [milestones, setMilestones] = useState<StreakMilestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: ToastType } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const notify = (msg: string, type: ToastType) => setToast({ msg, type });

  const [dayNumber, setDayNumber] = useState(0);
  const [pointsReward, setPointsReward] = useState(0);
  const [resetAfter, setResetAfter] = useState(7);
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    loadMilestones();
  }, []);

  const loadMilestones = async () => {
    try {
      const data = await getMilestones();
      setMilestones(data);
      setLoadError(null);
    } catch {
      setLoadError('Could not load milestones. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setIsCreating(true);
    setEditingId(null);
    setDayNumber(1);
    setPointsReward(10);
    setResetAfter(7);
    setIsActive(true);
  };

  const handleEdit = (m: StreakMilestone) => {
    setIsCreating(false);
    setEditingId(m.id);
    setDayNumber(m.day_number);
    setPointsReward(m.points_reward);
    setResetAfter(m.reset_after);
    setIsActive(m.is_active);
  };

  const handleCancel = () => {
    setIsCreating(false);
    setEditingId(null);
  };

  const handleSave = async () => {
    if (dayNumber <= 0 || pointsReward < 0 || resetAfter <= 0) { notify('Please enter valid values for all fields.', 'warning'); return; }
    setSaving(true);
    try {
      if (isCreating) {
        await createMilestone({ day_number: dayNumber, points_reward: pointsReward, is_active: isActive, reset_after: resetAfter });
        notify('Milestone created.', 'success');
      } else if (editingId) {
        await updateMilestone(editingId, { day_number: dayNumber, points_reward: pointsReward, is_active: isActive, reset_after: resetAfter });
        notify('Milestone updated.', 'success');
      }
      await loadMilestones();
      handleCancel();
    } catch {
      notify('Could not save milestone. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => setPendingDelete(id);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const id = pendingDelete;
    setPendingDelete(null);
    try {
      await deleteMilestone(id);
      setMilestones((prev) => prev.filter((m) => m.id !== id));
      notify('Milestone deleted.', 'success');
    } catch {
      notify('Could not delete milestone. Please try again.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="p-6 md:p-10 max-w-5xl mx-auto">
        <LoadingSkeleton variant="list-item" />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto font-jakarta">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-fraunces text-3xl font-bold text-ink flex items-center gap-2">
            <Flame className="text-saffron" /> Streak Milestones
          </h1>
          <p className="text-ink-soft text-sm mt-1">Configure daily check-in rewards for your customers.</p>
        </div>
        {!isCreating && !editingId && (
          <button
            onClick={handleCreate}
            className="bg-forest text-white px-5 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 hover:bg-forest-dark transition-colors shadow-sm"
          >
            <Plus size={16} /> Add Milestone
          </button>
        )}
      </div>

      {(isCreating || editingId) && (
        <div className="bg-paper rounded-xl border border-border shadow-md p-6 mb-8 animate-in slide-in-from-top-4 fade-in duration-300">
          <h2 className="font-fraunces text-xl font-bold text-ink mb-4">{isCreating ? 'New Milestone' : 'Edit Milestone'}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
            <div>
              <label className="block text-xs font-bold text-ink-soft uppercase mb-1.5">Streak Day Number</label>
              <input
                type="number"
                value={dayNumber}
                onChange={(e) => setDayNumber(parseInt(e.target.value) || 0)}
                className="w-full bg-paper border border-border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-forest/50 transition-shadow"
                min="1"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-soft uppercase mb-1.5">Points Reward</label>
              <input
                type="number"
                value={pointsReward}
                onChange={(e) => setPointsReward(parseInt(e.target.value) || 0)}
                className="w-full bg-paper border border-border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-forest/50 transition-shadow"
                min="0"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-soft uppercase mb-1.5">Reset Streak After Day</label>
              <input
                type="number"
                value={resetAfter}
                onChange={(e) => setResetAfter(parseInt(e.target.value) || 0)}
                className="w-full bg-paper border border-border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-forest/50 transition-shadow"
                min="1"
              />
            </div>
            <div className="flex items-center mt-6">
              <label className="flex items-center gap-3 cursor-pointer">
                <div className={`w-12 h-6 rounded-full p-1 transition-colors ${isActive ? 'bg-forest' : 'bg-border-strong'}`}>
                  <div className={`w-4 h-4 bg-paper rounded-full transition-transform ${isActive ? 'translate-x-6' : 'translate-x-0'}`} />
                </div>
                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="hidden" />
                <span className="text-sm font-bold text-ink uppercase">Active</span>
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <button onClick={handleCancel} className="px-5 py-2.5 rounded-lg text-sm font-bold text-ink-soft hover:bg-paper-dark transition-colors">
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="bg-forest text-white px-6 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 hover:bg-forest-dark transition-colors disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              Save
            </button>
          </div>
        </div>
      )}

      {loadError && (
        <div className="mb-6 p-4 bg-crimson-light text-crimson rounded-xl border border-crimson-light text-sm flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button onClick={() => { setLoading(true); loadMilestones(); }} className="font-bold underline shrink-0">Retry</button>
        </div>
      )}

      <div className="bg-paper rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="grid grid-cols-5 bg-paper px-6 py-3 border-b border-border text-xs font-bold text-ink-soft uppercase tracking-widest">
          <div>Day</div>
          <div>Reward</div>
          <div>Reset After</div>
          <div>Status</div>
          <div className="text-right">Actions</div>
        </div>
        <div className="divide-y divide-border">
          {milestones.length === 0 ? (
            <div className="px-6 py-12 text-center text-ink-soft text-sm">No milestones configured. Create one to reward your customers!</div>
          ) : (
            milestones.map((m) => (
              <div key={m.id} className="grid grid-cols-5 items-center px-6 py-4 text-sm text-ink group hover:bg-paper/50 transition-colors">
                <div className="font-fraunces font-bold text-lg text-saffron">Day {m.day_number}</div>
                <div className="font-bold">+{m.points_reward} pts</div>
                <div className="text-ink-soft">Day {m.reset_after}</div>
                <div>
                  <span className={`inline-flex px-2.5 py-1 rounded-pill text-[10px] font-bold uppercase tracking-wider ${m.is_active ? 'bg-forest-light text-forest-dark' : 'bg-paper-dark text-ink-soft'}`}>
                    {m.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => handleEdit(m)} className="p-2 text-ink-soft hover:text-forest hover:bg-forest-light rounded-lg transition-colors">
                    <Edit2 size={16} />
                  </button>
                  <button onClick={() => handleDelete(m.id)} className="p-2 text-ink-soft hover:text-crimson hover:bg-crimson-light rounded-lg transition-colors">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      <ConfirmSheet
        isOpen={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        title="Delete milestone"
        description="Are you sure you want to delete this streak milestone? This cannot be undone."
        dangerActionLabel="Delete milestone"
        onConfirm={confirmDelete}
      />
    </div>
  );
}
