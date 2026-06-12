import { useRef, useEffect, useMemo, useState } from 'react';
import * as d3 from 'd3';
import { useMeetingStore } from '../../store/meetingStore';
import { renderPulseStream } from '../../viz/d3-stream';
import { pulsePalette } from '../../viz/palettes';

export function PulseViz() {
  const svgRef = useRef<SVGSVGElement>(null);
  const pulseTokens = useMeetingStore(s => s.pulseTokens);
  const topics = useMeetingStore(s => s.topics);
  const sessionDurationSec = useMeetingStore(s => s.sessionDurationSec);
  const [tooltipText, setTooltipText] = useState('');

  const topicKeys = useMemo(() => topics.map(t => t.label), [topics]);
  const topicColors = useMemo(() => {
    const map: Record<string, string> = {};
    topics.forEach(t => { map[t.label] = t.color; });
    return map;
  }, [topics]);

  useEffect(() => {
    if (!svgRef.current || topicKeys.length === 0) return;
    const svg = d3.select(svgRef.current);
    renderPulseStream(
      svg,
      pulseTokens,
      topicKeys,
      topicColors,
      sessionDurationSec,
      pulsePalette,
      {
        onHover: (text: string) => setTooltipText(text),
        onLeave: () => setTooltipText(''),
      },
    );
  }, [pulseTokens, topicKeys, topicColors, sessionDurationSec]);

  return (
    <div className="w-full">
      <svg ref={svgRef} className="w-full" style={{ minHeight: 200 }} />
      <div className="h-[18px] text-[11px] font-medium px-1" style={{ color: pulsePalette.highlight }}>
        {tooltipText}
      </div>
    </div>
  );
}
