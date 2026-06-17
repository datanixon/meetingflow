import { useMeetingStore } from '../../store/meetingStore';
import type { TabId } from '../../store/types';

const tabs: { id: TabId; label: string }[] = [
  { id: 'river', label: 'River Delta' },
  { id: 'pulse', label: 'Pulse' },
  { id: 'fracture', label: 'Fracture Map' },
];

export function TabBar() {
  const activeTab = useMeetingStore(s => s.activeTab);
  const setActiveTab = useMeetingStore(s => s.setActiveTab);
  const source = useMeetingStore(s => s.source);
  const fracturedCount = useMeetingStore(s => s.conceptsState.fracturedCount);

  // A source advertises which lenses it can populate (Live = River only,
  // some scenarios are single-lens). Tabs it doesn't support are locked.
  const supported = source?.supportedKinds();

  return (
    <nav className="mx-auto w-full max-w-[1200px] flex gap-1 px-8 pt-2 pb-0">
      {tabs.map(tab => {
        const active = activeTab === tab.id;
        const locked = !!supported && !supported.includes(tab.id);
        const showBadge = tab.id === 'fracture' && fracturedCount > 0;
        return (
          <button
            key={tab.id}
            onClick={() => { if (!locked) setActiveTab(tab.id); }}
            disabled={locked}
            title={locked ? 'Not available for this source' : undefined}
            className="px-4 py-2 text-sm font-medium rounded-t-md transition-colors flex items-center gap-2"
            style={{
              background: active ? 'var(--surface)' : 'transparent',
              color: active ? 'var(--fg)' : 'var(--fg-muted)',
              opacity: locked ? 0.4 : 1,
              cursor: locked ? 'not-allowed' : 'pointer',
              borderBottom: active ? '2px solid var(--fg)' : '2px solid transparent',
            }}
          >
            {tab.label}
            {showBadge && (
              <span
                className="inline-flex items-center justify-center text-[10px] font-semibold rounded-full min-w-[16px] h-4 px-1"
                style={{
                  background: 'var(--tl-status-critical-bg)',
                  color: 'var(--tl-status-critical-fg)',
                }}
              >
                {fracturedCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
