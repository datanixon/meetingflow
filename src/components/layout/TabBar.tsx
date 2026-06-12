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

  return (
    <nav className="flex gap-1 px-8 pt-2 pb-0">
      {tabs.map(tab => (
        <button
          key={tab.id}
          onClick={() => setActiveTab(tab.id)}
          className="px-4 py-2 text-sm font-medium rounded-t-md transition-colors"
          style={{
            background: activeTab === tab.id ? 'var(--shell-surface)' : 'transparent',
            color: activeTab === tab.id ? 'var(--shell-accent)' : 'var(--shell-muted)',
            borderBottom: activeTab === tab.id ? '2px solid var(--shell-accent)' : '2px solid transparent',
          }}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
