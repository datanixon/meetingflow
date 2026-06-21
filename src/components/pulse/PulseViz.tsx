import { useRef, useEffect, useMemo } from 'react';
import * as d3 from 'd3';
import { useMeetingStore } from '../../store/meetingStore';
import { useThemeKey } from '../../store/themeStore';
import { renderPulseStream } from '../../viz/d3-stream';
import { getPalette } from '../../viz/palettes';

export function PulseViz() {
  const svgRef = useRef<SVGSVGElement>(null);
  const pulseTokens = useMeetingStore(s => s.pulseTokens);
  const topics = useMeetingStore(s => s.topics);
  const sessionDurationSec = useMeetingStore(s => s.sessionDurationSec);
  const themeKey = useThemeKey();
  const tooltipRef = useRef<HTMLDivElement>(null);

  const topicKeys = useMemo(() => topics.map(t => t.label), [topics]);

  useEffect(() => {
    if (!svgRef.current || topicKeys.length === 0) return;
    const svg = d3.select(svgRef.current);
    const palette = getPalette(themeKey);
    // Resolve topic colors against the active theme's categorical series.
    const topicColors: Record<string, string> = {};
    topicKeys.forEach((k, i) => { topicColors[k] = palette.series[i % palette.series.length]; });
    renderPulseStream(
      svg,
      pulseTokens,
      topicKeys,
      topicColors,
      sessionDurationSec,
      palette,
      {
        onHover: (text: string) => { if (tooltipRef.current) tooltipRef.current.textContent = text; },
        onLeave: () => { if (tooltipRef.current) tooltipRef.current.textContent = ''; },
      },
    );
  }, [pulseTokens, topicKeys, sessionDurationSec, themeKey]);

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
