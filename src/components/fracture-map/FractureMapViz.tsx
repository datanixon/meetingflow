import { useRef, useEffect, useState } from 'react';
import * as d3 from 'd3';
import { useMeetingStore } from '../../store/meetingStore';
import { renderFractureMap } from '../../viz/d3-fracture';
import { fracturePalette } from '../../viz/palettes';

export function FractureMapViz() {
  const svgRef = useRef<SVGSVGElement>(null);
  const conceptsState = useMeetingStore(s => s.conceptsState);
  const [tooltipText, setTooltipText] = useState('');

  useEffect(() => {
    if (!svgRef.current || conceptsState.snapshots.length === 0) return;
    const svg = d3.select(svgRef.current);
    renderFractureMap(
      svg,
      conceptsState.snapshots,
      {
        bg: fracturePalette.bg,
        text: fracturePalette.text,
        muted: fracturePalette.muted,
      },
      {
        onHover: (text: string) => setTooltipText(text),
        onLeave: () => setTooltipText(''),
      },
    );
  }, [conceptsState]);

  return (
    <div className="w-full">
      <svg ref={svgRef} className="w-full" style={{ minHeight: 200 }} />
      <div className="h-[18px] text-[11px] font-medium px-1" style={{ color: fracturePalette.accent }}>
        {tooltipText}
      </div>
    </div>
  );
}
