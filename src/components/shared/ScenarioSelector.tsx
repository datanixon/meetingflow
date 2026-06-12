import { useMeetingStore } from '../../store/meetingStore';

export function ScenarioSelector() {
  const scenarios = useMeetingStore(s => s.scenarios);
  const activeTab = useMeetingStore(s => s.activeTab);
  const activeScenario = useMeetingStore(s => s.activeScenario);
  const loadScenario = useMeetingStore(s => s.loadScenario);

  const filtered = scenarios.filter(
    s => s.metaphor === activeTab || s.metaphor === 'combined'
  );

  if (filtered.length === 0) {
    return (
      <span className="text-xs" style={{ color: 'var(--shell-muted)' }}>
        No scenarios loaded
      </span>
    );
  }

  return (
    <div className="flex gap-2 flex-wrap">
      {filtered.map(scenario => (
        <button
          key={scenario.id}
          onClick={() => loadScenario(scenario.id)}
          className="px-3 py-1.5 rounded-md text-[13px] font-medium border transition-all"
          style={{
            background: activeScenario === scenario.id
              ? 'rgba(192,57,43,0.08)'
              : 'var(--shell-surface)',
            borderColor: activeScenario === scenario.id
              ? 'var(--shell-accent)'
              : 'var(--shell-border)',
            color: activeScenario === scenario.id
              ? 'var(--shell-accent)'
              : 'var(--shell-muted)',
          }}
        >
          {scenario.title}
        </button>
      ))}
    </div>
  );
}
