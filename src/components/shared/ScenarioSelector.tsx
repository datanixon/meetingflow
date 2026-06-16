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
      <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>
        No scenarios loaded
      </span>
    );
  }

  return (
    <div className="flex gap-2 flex-wrap">
      {filtered.map(scenario => {
        const active = activeScenario === scenario.id;
        return (
          <button
            key={scenario.id}
            onClick={() => loadScenario(scenario.id)}
            className="px-3 py-1.5 rounded-md text-[13px] font-medium border transition-all"
            style={{
              background: active
                ? 'color-mix(in srgb, var(--accent) 12%, var(--surface))'
                : 'var(--surface)',
              borderColor: active ? 'var(--accent)' : 'var(--border)',
              color: active ? 'var(--fg)' : 'var(--fg-muted)',
            }}
          >
            {scenario.title}
          </button>
        );
      })}
    </div>
  );
}
