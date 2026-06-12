import * as d3 from 'd3';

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
