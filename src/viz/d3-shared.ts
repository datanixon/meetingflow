import * as d3 from 'd3';
import type { PatternKind } from './encodings';

export interface Dimensions {
  width: number;
  height: number;
  margin: { top: number; right: number; bottom: number; left: number };
}

export function innerWidth(d: Dimensions) {
  return d.width - d.margin.left - d.margin.right;
}

export function innerHeight(d: Dimensions) {
  return d.height - d.margin.top - d.margin.bottom;
}

export function setupSvg(
  svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
  dims: Dimensions,
) {
  svg
    .attr('viewBox', `0 0 ${dims.width} ${dims.height}`)
    .attr('preserveAspectRatio', 'xMidYMid meet')
    .style('width', '100%');

  // Clear existing content
  svg.selectAll('*').remove();

  return svg;
}

export function addGlowFilter(
  defs: d3.Selection<SVGDefsElement, unknown, null, undefined>,
  id: string,
  stdDeviation = 2,
) {
  const filter = defs.append('filter').attr('id', id);
  filter.append('feGaussianBlur').attr('stdDeviation', stdDeviation).attr('result', 'blur');
  const merge = filter.append('feMerge');
  merge.append('feMergeNode').attr('in', 'blur');
  merge.append('feMergeNode').attr('in', 'SourceGraphic');
}

// Appends an 8×8 SVG <pattern> (color background + a texture stroked in `ink`)
// to a <defs> selection, so a shape can fill with url(#id). Used by the Pulse
// stream and the legend swatch so the band and its key always match.
export function appendPattern(
  defs: d3.Selection<SVGDefsElement, unknown, null, undefined>,
  opts: { id: string; kind: PatternKind; color: string; ink: string },
) {
  const { id, kind, color, ink } = opts;
  const s = 8;
  const p = defs.append('pattern')
    .attr('id', id)
    .attr('patternUnits', 'userSpaceOnUse')
    .attr('width', s).attr('height', s);
  p.append('rect').attr('width', s).attr('height', s).attr('fill', color);
  const line = (x1: number, y1: number, x2: number, y2: number) =>
    p.append('line').attr('x1', x1).attr('y1', y1).attr('x2', x2).attr('y2', y2)
      .attr('stroke', ink).attr('stroke-width', 1).attr('opacity', 0.55);
  const dot = (cx: number, cy: number) =>
    p.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 1.1).attr('fill', ink).attr('opacity', 0.6);
  switch (kind) {
    case 'diagonal': line(0, s, s, 0); break;
    case 'diagonal-back': line(0, 0, s, s); break;
    case 'vertical': line(s / 2, 0, s / 2, s); break;
    case 'horizontal': line(0, s / 2, s, s / 2); break;
    case 'grid': line(s / 2, 0, s / 2, s); line(0, s / 2, s, s / 2); break;
    case 'dots': dot(2, 2); dot(6, 6); break;
  }
}
