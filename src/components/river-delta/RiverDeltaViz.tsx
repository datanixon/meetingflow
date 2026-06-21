import { useRef, useEffect } from 'react';
import * as d3 from 'd3';
import { useMeetingStore } from '../../store/meetingStore';
import { useThemeKey } from '../../store/themeStore';
import { renderRiverDelta } from '../../viz/d3-river';
import { getPalette } from '../../viz/palettes';

export function RiverDeltaViz() {
  const svgRef = useRef<SVGSVGElement>(null);
  const riverTokens = useMeetingStore(s => s.riverTokens);
  const participants = useMeetingStore(s => s.participants);
  const participation = useMeetingStore(s => s.participation);
  const sessionDurationSec = useMeetingStore(s => s.sessionDurationSec);
  const themeKey = useThemeKey();
  const tooltipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!svgRef.current || participants.length === 0) return;
    const svg = d3.select(svgRef.current);
    const palette = getPalette(themeKey);
    // Resolve speaker identity colors against the active theme's categorical series.
    const themed = participants.map((p, i) => ({
      ...p,
      color: palette.series[i % palette.series.length],
    }));
    renderRiverDelta(
      svg,
      riverTokens,
      themed,
      participation,
      sessionDurationSec,
      palette,
      {
        onHover: (text: string) => { if (tooltipRef.current) tooltipRef.current.textContent = text; },
        onLeave: () => { if (tooltipRef.current) tooltipRef.current.textContent = ''; },
      },
    );
  }, [riverTokens, participants, participation, sessionDurationSec, themeKey]);

  return (
    <div className="w-full h-full flex flex-col min-h-0">
      <svg ref={svgRef} className="w-full flex-1 min-h-0" style={{ minHeight: 130, display: 'block' }} />
      <div
        ref={tooltipRef}
        className="h-[18px] text-[11px] font-medium px-1"
        style={{ color: 'var(--accent)' }}
      />
    </div>
  );
}
