import { useRef, useEffect, useId } from 'react';
import * as d3 from 'd3';
import { appendPattern } from '../../viz/d3-shared';
import { labelInk, type PatternKind } from '../../viz/encodings';

// Small swatch that renders the same texture as a Pulse band, so the legend
// key matches the chart.
export function PatternSwatch({ kind, color, size = 12 }: { kind: PatternKind; color: string; size?: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const rawId = useId();
  const id = `swatch-${rawId.replace(/:/g, '')}`;
  useEffect(() => {
    if (!ref.current) return;
    const svg = d3.select(ref.current);
    svg.selectAll('*').remove();
    const defs = svg.append('defs');
    appendPattern(defs, { id, kind, color, ink: labelInk(color) });
    svg.append('rect').attr('width', size).attr('height', size).attr('rx', 2).attr('fill', `url(#${id})`);
  }, [kind, color, size, id]);
  return <svg ref={ref} width={size} height={size} style={{ flexShrink: 0 }} />;
}
