import * as d3 from 'd3';
import type { PulseToken } from '../sources/types';
import { appendPattern } from './d3-shared';
import { seriesPattern, labelInk } from './encodings';

const DIMS = {
  width: 700,
  height: 400,
  margin: { top: 30, right: 20, bottom: 40, left: 50 },
};

const MINUTE_SEC = 60;

export interface PulseTooltipHandler {
  onHover: (text: string) => void;
  onLeave: () => void;
}

interface StreamRow {
  t: number;
  [topic: string]: number;
}

function buildStreamSeries(
  tokens: PulseToken[],
  topicKeys: string[],
  maxMinutes: number,
): StreamRow[] {
  const spread = 2.5;
  const minutes = d3.range(0, maxMinutes + 2);
  const series: StreamRow[] = minutes.map(m => {
    const row: StreamRow = { t: m };
    topicKeys.forEach(tp => { row[tp] = 0; });
    return row;
  });

  tokens.forEach(tok => {
    const evMin = tok.startSec / MINUTE_SEC;
    minutes.forEach(m => {
      const dist = Math.abs(m - evMin);
      if (dist <= spread * 2) {
        const w = tok.weight * Math.exp(-0.5 * (dist / spread) ** 2);
        series[m][tok.topic] = (series[m][tok.topic] || 0) + w;
      }
    });
  });

  return series;
}

export function renderPulseStream(
  svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
  tokens: PulseToken[],
  topicKeys: string[],
  topicColors: Record<string, string>,
  sessionDurationSec: number,
  palette: { bg: string; highlight: string; muted: string; grid: string },
  tooltip?: PulseTooltipHandler,
) {
  const iw = DIMS.width - DIMS.margin.left - DIMS.margin.right;
  const ih = DIMS.height - DIMS.margin.top - DIMS.margin.bottom;

  svg
    .attr('viewBox', `0 0 ${DIMS.width} ${DIMS.height}`)
    .attr('preserveAspectRatio', 'xMidYMid meet')
    .style('width', '100%');

  svg.selectAll('*').remove();

  const defs = svg.append('defs');
  topicKeys.forEach((key, i) => {
    const color = topicColors[key] || palette.muted;
    appendPattern(defs, { id: `pulse-pattern-${i}`, kind: seriesPattern(i), color, ink: labelInk(color) });
  });

  const g = svg.append('g').attr('transform', `translate(${DIMS.margin.left},${DIMS.margin.top})`);
  const streamLayer = g.append('g');
  const markerLayer = g.append('g');
  const axisGroup = g.append('g');

  if (tokens.length === 0) return;

  const maxMinutes = Math.max(
    Math.ceil(sessionDurationSec / MINUTE_SEC),
    Math.ceil((d3.max(tokens, t => t.startSec) ?? 0) / MINUTE_SEC),
    1,
  );
  const series = buildStreamSeries(tokens, topicKeys, maxMinutes);

  const xScale = d3.scaleLinear().domain([0, maxMinutes + 1]).range([0, iw]);

  const stack = d3.stack<StreamRow>()
    .keys(topicKeys)
    .offset(d3.stackOffsetWiggle)
    .order(d3.stackOrderInsideOut);

  const stacked = stack(series);

  const yExtent: [number, number] = [
    d3.min(stacked, layer => d3.min(layer, d => d[0])) || 0,
    d3.max(stacked, layer => d3.max(layer, d => d[1])) || 1,
  ];
  const yScale = d3.scaleLinear().domain(yExtent).range([ih, 0]);

  const area = d3.area<d3.SeriesPoint<StreamRow>>()
    .x(d => xScale(d.data.t))
    .y0(d => yScale(d[0]))
    .y1(d => yScale(d[1]))
    .curve(d3.curveBasis);

  streamLayer.selectAll('.stream')
    .data(stacked)
    .join('path')
    .attr('class', 'stream')
    .attr('d', area)
    .attr('fill', d => `url(#pulse-pattern-${topicKeys.indexOf(d.key)})`)
    .attr('opacity', 0.75)
    .style('cursor', 'pointer')
    .on('mouseover', function (_event, d) {
      d3.select(this).attr('opacity', 0.95);
      tooltip?.onHover(d.key);
    })
    .on('mouseout', function () {
      d3.select(this).attr('opacity', 0.75);
      tooltip?.onLeave();
    });

  stacked.forEach(layer => {
    const color = topicColors[layer.key] || palette.muted;
    let best = layer[0];
    let bestThick = -1;
    layer.forEach(pt => {
      const thick = pt[1] - pt[0];
      if (thick > bestThick) { bestThick = thick; best = pt; }
    });
    const thickPx = yScale(best[0]) - yScale(best[1]); // band height at the thickest x
    if (thickPx < 14) return; // too thin — rely on the legend
    const ink = labelInk(color);
    streamLayer.append('text')
      .attr('x', xScale(best.data.t))
      .attr('y', (yScale(best[0]) + yScale(best[1])) / 2)
      .attr('text-anchor', 'middle')
      .attr('dominant-baseline', 'middle')
      .attr('fill', ink)
      .attr('stroke', ink === '#000000' ? '#ffffff' : '#000000')
      .attr('stroke-width', 2)
      .attr('paint-order', 'stroke')
      .attr('font-size', '11px')
      .attr('font-weight', '600')
      .attr('font-family', "'DM Sans', sans-serif")
      .attr('pointer-events', 'none')
      .text(layer.key);
  });

  axisGroup.append('line')
    .attr('x1', 0).attr('x2', iw)
    .attr('y1', ih + 8).attr('y2', ih + 8)
    .attr('stroke', palette.grid).attr('stroke-width', 1);

  const tickStep = Math.max(1, Math.floor(maxMinutes / 8));
  const tickVals = d3.range(0, maxMinutes + tickStep, tickStep).filter(v => v > 0);
  tickVals.forEach(t => {
    axisGroup.append('text')
      .attr('x', xScale(t))
      .attr('y', ih + 22)
      .attr('text-anchor', 'middle')
      .attr('fill', palette.muted)
      .attr('font-size', '10px')
      .attr('font-family', "'DM Sans', sans-serif")
      .text(t + 'm');
  });

  axisGroup.append('text')
    .attr('x', iw / 2).attr('y', ih + 35)
    .attr('text-anchor', 'middle')
    .attr('fill', palette.muted)
    .attr('font-size', '10px')
    .attr('font-family', "'DM Sans', sans-serif")
    .text('Meeting time \u2192');

  tokens.forEach(tok => {
    if (tok.marker) {
      const mx = xScale(tok.startSec / MINUTE_SEC);
      markerLayer.append('line')
        .attr('x1', mx).attr('x2', mx)
        .attr('y1', -10).attr('y2', ih + 5)
        .attr('stroke', palette.highlight)
        .attr('stroke-width', 1.5)
        .attr('stroke-dasharray', '4,3')
        .attr('opacity', 0.7);

      markerLayer.append('text')
        .attr('x', mx)
        .attr('y', -14)
        .attr('text-anchor', 'middle')
        .attr('fill', palette.highlight)
        .attr('font-size', '9px')
        .attr('font-weight', '600')
        .attr('font-family', "'DM Sans', sans-serif")
        .text(tok.marker);
    }
  });
}
