import { useRef, useEffect, useState } from 'react';
import * as d3 from 'd3';
import { useMeetingStore } from '../../store/meetingStore';
import { renderRiverDelta } from '../../viz/d3-river';
import { riverPalette } from '../../viz/palettes';

export function RiverDeltaViz() {
  const svgRef = useRef<SVGSVGElement>(null);
  const riverTokens = useMeetingStore(s => s.riverTokens);
  const participants = useMeetingStore(s => s.participants);
  const participation = useMeetingStore(s => s.participation);
  const sessionDurationSec = useMeetingStore(s => s.sessionDurationSec);
  const [tooltipText, setTooltipText] = useState('');

  useEffect(() => {
    if (!svgRef.current || participants.length === 0) return;
    const svg = d3.select(svgRef.current);
    renderRiverDelta(
      svg,
      riverTokens,
      participants,
      participation,
      sessionDurationSec,
      riverPalette,
      {
        onHover: (text: string) => setTooltipText(text),
        onLeave: () => setTooltipText(''),
      },
    );
  }, [riverTokens, participants, participation, sessionDurationSec]);

  return (
    <div className="w-full">
      <svg ref={svgRef} className="w-full" style={{ minHeight: 200 }} />
      <div
        className="h-[18px] text-[11px] font-medium px-1"
        style={{ color: riverPalette.highlight }}
      >
        {tooltipText}
      </div>
    </div>
  );
}
