'use client';

import { useEffect, useState } from 'react';
import { Flame, Plus, Trash2, Edit2, Loader2, Save } from 'lucide-react';
import { getMilestones, createMilestone, updateMilestone, deleteMilestone, type StreakMilestone } from '@/lib/services/streakService';
import { LoadingSkeleton, Toast, ConfirmSheet, type ToastType } from '@/components/shared';
import FeatureGate from '@/components/shared/FeatureGate';

function StreaksContent() {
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

  useEffect(() => { loadMilestones(); }, []);

  const loadMilestones = async () => {
    try {
      setMilestones(await getMilestones());
      setLoadError(null);
    } catch {
      setLoadError('Could not load milestones. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setIsCreating(true); setEditingId(null);
    setDayNumber(1); setPointsReward(10); setResetAfter(7); setIsActive(true);
  };

  const handleEdit = (m: StreakMilestone) => {
    setIsCreating(false); setEditingId(m.id);
    setDayNumber(m.day_number); setPointsReward(m.points_reward);
    setResetAfter(m.reset_after); setIsActive(m.is_active);
  };

  const handleCancel = () => { setIsCreating(false); setEditingId(null); };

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
    } catch { notify('Could not save milestone. Please try again.', 'error'); }
    finally { setSaving(false); }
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
    } catch { notify('Could not delete milestone. Please try again.', 'error'); }
  };

  if (loading) {
    return <div className="p-6 md:p-10 max-w-5xl mx-auto"><LoadingSkeleton variant="list-item" /></div>;
  }

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto pb-20 font-jakarta">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-turmeric-light flex items-center justify-center">
            <Flame size={19} className="text-turmeric" />
          </div>
          <div>
            <h1 className="font-fraunces text-2xl font-bold text-ink">Streak Milestones</h1>
            <p className="text-ink-soft text-sm mt-0.5">Reward customers for consecutive daily visits.</p>
          </div>
        </div>
        {!isCreating && !editingId && (
          <button
            onClick={handleCreate}
            className="h-10 px-4 bg-saffron text-white rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-saffron-dark transition-colors shadow-sm shrink-0"
          >
            <Plus size={15} /> Add Milestone
          </button>
        )}
      </div>

      {/* Inline form */}
      {(isCreating || editingId) && (
        <div className="bg-paper rounded-2xl border border-border shadow-card p-6 mb-6 animate-in slide-in-from-top-2 fade-in duration-200">
          <h2 className="font-fraunces text-lg font-bold text-ink mb-5">
            {isCreating ? 'New Milestone' : 'Edit Milestone'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-5">
            {[
              { label: 'Streak Day', value: dayNumber, setter: setDayNumber, min: 1, help: 'Which day to reward' },
              { label: 'Points Reward', value: pointsReward, setter: setPointsReward, min: 0, help: 'Points earned on this day' },
              { label: 'Reset After Day', value: resetAfter, setter: setResetAfter, min: 1, help: 'Streak resets after this day' },
            ].map(({ label, value, setter, min, help }) => (
              <div key={label}>
                <label className="block text-xs font-bold text-ink-soft uppercase tracking-wider mb-1.5">{label}</label>
                <input
                  type="number" min={min} value={value}
                  onChange={(e) => setter(parseInt(e.target.value) || 0)}
                  className="w-full h-11 rounded-xl border border-border px-3 outline-none focus:border-saffron focus:ring-2 focus:ring-saffron/20 text-sm bg-paper text-ink transition-colors"
                />
                <p className="text-xs text-ink-soft mt-1">{help}</p>
              </div>
            ))}
          </div>

          <label className="flex items-center gap-3 cursor-pointer mb-5 w-fit">
            <button
              type="button"
              onClick={() => setIsActive(!isActive)}
              className={`w-10 h-6 rounded-full p-0.5 transition-colors ${isActive ? 'bg-forest' : 'bg-border-strong'}`}
            >
              <span className={`block w-5 h-5 bg-white rounded-full shadow transition-transform ${isActive ? 'translate-x-4' : 'translate-x-0'}`} />
            </button>
            <span className="text-sm font-semibold text-ink">Active</span>
          </label>

          <div className="flex gap-3 pt-2 border-t border-border">
            <button onClick={handleCancel} className="h-10 px-5 rounded-xl border border-border text-sm font-semibold text-ink-soft hover:bg-paper-dark transition-colors">
              Cancel
            </button>
            <button onClick={handleSave} disabled={saving}
              className="h-10 px-5 rounded-xl bg-saffron text-white text-sm font-bold flex items-center gap-2 hover:bg-saffron-dark transition-colors disabled:opacity-60"
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      )}

      {/* List */}
      {loadError && (
        <div className="mb-5 p-4 bg-crimson-light text-crimson rounded-xl border border-crimson-light text-sm flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button onClick={() => { setLoading(true); loadMilestones(); }} className="font-bold underline shrink-0">Retry</button>
        </div>
      )}
      <div className="bg-paper rounded-2xl border border-border shadow-card overflow-hidden">
        <div className="grid grid-cols-5 px-5 py-3 border-b border-border text-[10px] font-bold text-ink-soft uppercase tracking-widest bg-paper-dark">
          <div>Day</div>
          <div>Points</div>
          <div>Resets At</div>
          <div>Status</div>
          <div className="text-right">Actions</div>
        </div>
        <div className="divide-y divide-border">
          {milestones.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <Flame size={28} className="mx-auto mb-3 text-ink-soft/30" />
              <p className="font-semibold text-ink">No milestones yet</p>
              <p className="text-sm text-ink-soft mt-1">Create your first milestone to reward loyal customers.</p>
            </div>
          ) : (
            milestones.map((m) => (
              <div key={m.id} className="grid grid-cols-5 items-center px-5 py-3.5 text-sm text-ink group hover:bg-paper-dark/40 transition-colors">
                <div className="font-fraunces font-bold text-lg text-turmeric">Day {m.day_number}</div>
                <div className="font-bold text-ink">+{m.points_reward} pts</div>
                <div className="text-ink-soft text-sm">Day {m.reset_after}</div>
                <div>
                  <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${m.is_active ? 'bg-forest/10 text-forest' : 'bg-paper-dark text-ink-soft'}`}>
                    {m.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => handleEdit(m)}
                    className="p-2 rounded-lg text-ink-soft hover:text-saffron hover:bg-saffron/10 transition-colors">
                    <Edit2 size={15} />
                  </button>
                  <button onClick={() => handleDelete(m.id)}
                    className="p-2 rounded-lg text-ink-soft hover:text-crimson hover:bg-crimson/10 transition-colors">
                    <Trash2 size={15} />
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

export default function OwnerStreaksPage() {
  return (
    <FeatureGate feature="streaks">
      <StreaksContent />
    </FeatureGate>
  );
}
