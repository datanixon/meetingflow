import { useState } from 'react';
import { useMeetingStore } from '../../store/meetingStore';
import type { SpeakerGroup, NormalizationPlan } from '../../intake/types';
import type { Discipline } from '../../store/types';

interface EditGroup {
  id: number;
  canonical: string;
  members: string[];
  excluded: boolean;
  selected: boolean;
  discipline?: Discipline;
}

function toEditGroups(groups: SpeakerGroup[]): EditGroup[] {
  return groups.map((g, id) => ({ id, canonical: g.canonical, members: g.members, excluded: false, selected: false }));
}

function derivePlan(groups: EditGroup[]): NormalizationPlan {
  const canonicalOf: Record<string, string> = {};
  const excluded: string[] = [];
  const disciplines: Record<string, Discipline> = {};
  for (const g of groups) {
    if (g.excluded) excluded.push(...g.members);
    else {
      for (const m of g.members) canonicalOf[m] = g.canonical;
      if (g.discipline) disciplines[g.canonical] = g.discipline;
    }
  }
  return { canonicalOf, excluded, disciplines };
}

// Pre-extraction review: merge duplicate speaker labels, rename the canonical,
// and exclude noise speakers. Confirm runs extraction on the normalized speakers.
export function SpeakerReview() {
  const initial = useMeetingStore(s => s.speakerGroups);
  const confirmExtraction = useMeetingStore(s => s.confirmExtraction);
  const cancelReview = useMeetingStore(s => s.cancelReview);

  const [groups, setGroups] = useState<EditGroup[]>(() => toEditGroups(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (id: number, patch: Partial<EditGroup>) =>
    setGroups(gs => gs.map(g => (g.id === id ? { ...g, ...patch } : g)));

  const mergeSelected = () => {
    const sel = groups.filter(g => g.selected);
    if (sel.length < 2) return;
    const canonical = sel.reduce((a, b) => (b.canonical.length > a.canonical.length ? b : a)).canonical;
    const members = sel.flatMap(g => g.members);
    const merged: EditGroup = { id: sel[0].id, canonical, members, excluded: false, selected: false };
    setGroups(gs => [merged, ...gs.filter(g => !g.selected)].sort((a, b) => a.id - b.id));
  };

  const splitMember = (member: string) =>
    setGroups(gs => {
      const next = gs
        .map(g => (g.members.includes(member) ? { ...g, members: g.members.filter(m => m !== member) } : g))
        .filter(g => g.members.length > 0);
      const newId = Math.max(0, ...gs.map(g => g.id)) + 1;
      next.push({ id: newId, canonical: member, members: [member], excluded: false, selected: false });
      return next;
    });

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await confirmExtraction(derivePlan(groups));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Extraction failed.');
      setBusy(false);
    }
  };

  const selectedCount = groups.filter(g => g.selected).length;

  return (
    <div className="h-full overflow-y-auto rounded-lg p-6" style={{ background: 'var(--surface)' }}>
      <h2 className="text-lg mb-1" style={{ fontFamily: 'var(--font-display)', color: 'var(--fg)' }}>
        Review speakers
      </h2>
      <p className="text-[13px] mb-4" style={{ color: 'var(--fg-muted)' }}>
        Merge duplicate labels, rename, or exclude noise speakers before analysis.
      </p>

      <div className="flex flex-col gap-2 mb-4">
        {groups.map(g => (
          <div
            key={g.id}
            className="flex items-center gap-3 rounded-md px-3 py-2"
            style={{ background: 'var(--bg)', border: '1px solid var(--border)', opacity: g.excluded ? 0.55 : 1 }}
          >
            <input type="checkbox" checked={g.selected} onChange={e => update(g.id, { selected: e.target.checked })} />
            <input
              value={g.canonical}
              onChange={e => update(g.id, { canonical: e.target.value })}
              disabled={g.excluded}
              className="text-[13px] font-medium bg-transparent outline-none border-b"
              style={{ color: 'var(--fg)', borderColor: 'var(--border)' }}
            />
            <div className="flex flex-wrap gap-1 flex-1">
              {g.members.map(m => (
                <button
                  key={m}
                  onClick={() => splitMember(m)}
                  title="Split out"
                  className="text-[10px] px-1.5 py-0.5 rounded"
                  style={{ background: 'var(--surface-2)', color: 'var(--fg-muted)' }}
                >
                  {m} {g.members.length > 1 ? '×' : ''}
                </button>
              ))}
            </div>
            <select
              value={g.discipline ?? ''}
              onChange={e => update(g.id, { discipline: (e.target.value || undefined) as Discipline | undefined })}
              disabled={g.excluded}
              className="text-[11px] rounded px-1 py-1 bg-transparent outline-none border"
              style={{ color: 'var(--fg-muted)', borderColor: 'var(--border)' }}
            >
              <option value="">— function</option>
              <option value="product">Product</option>
              <option value="engineering">Engineering</option>
              <option value="design">Design</option>
              <option value="leadership">Leadership</option>
            </select>
            <button
              onClick={() => update(g.id, { excluded: !g.excluded })}
              className="text-[11px] px-2 py-1 rounded"
              style={{ color: g.excluded ? 'var(--tl-status-stale-fg)' : 'var(--fg-muted)' }}
            >
              {g.excluded ? 'excluded' : 'exclude'}
            </button>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={mergeSelected}
          disabled={selectedCount < 2}
          className="px-3 py-1.5 rounded-md text-[13px] font-medium border disabled:opacity-50"
          style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--fg)' }}
        >
          Merge selected ({selectedCount})
        </button>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={cancelReview} className="px-3 py-1.5 rounded-md text-[13px]" style={{ color: 'var(--fg-muted)' }}>
            Cancel
          </button>
          <button
            onClick={confirm}
            disabled={busy}
            className="px-4 py-1.5 rounded-md text-[13px] font-medium border disabled:opacity-60"
            style={{ background: 'var(--band)', color: 'var(--band-fg)', borderColor: 'var(--border-strong)' }}
          >
            {busy ? 'Analyzing…' : 'Confirm & analyze'}
          </button>
        </div>
      </div>
      {error && <p className="text-xs mt-3" style={{ color: 'var(--tl-status-critical-fg)' }}>{error}</p>}
    </div>
  );
}
