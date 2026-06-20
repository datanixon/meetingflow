import * as d3 from 'd3';
import type { Participant } from '../store/types';
import type { RiverToken, ParticipationState } from '../sources/types';
import { addGlowFilter } from './d3-shared';
import { riverNodeTooltip } from './riverTooltip';
import { symbolPath } from './encodings';

const DIMS = {
  width: 720,
  height: 420,
  margin: { top: 40, right: 20, bottom: 40, left: 80 },
};

const MINUTE_SEC = 60;

export interface RiverTooltipHandler {
  onHover: (text: string) => void;
  onLeave: () => void;
}

interface RiverPalette {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  highlight: string;
  grid: string;
  dark: boolean;
}

interface RiverStats {
  referenceCount: Record<string, number>;
  orphaned: Set<string>;
}

function computeStats(tokens: RiverToken[]): RiverStats {
  const referenceCount: Record<string, number> = {};
  const hasReference = new Set<string>();
  tokens.forEach(t => {
    if ((t.type === 'build' || t.type === 'redirect') && t.target) {
      referenceCount[t.target] = (referenceCount[t.target] || 0) + 1;
      hasReference.add(t.target);
    }
  });
  const orphaned = new Set<string>();
  tokens.forEach(t => {
    if (t.type !== 'new' || !t.id) return;
    if (!hasReference.has(t.id)) orphaned.add(t.id);
  });
  return { referenceCount, orphaned };
}

export function renderRiverDelta(
  svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
  tokens: RiverToken[],
  participants: Participant[],
  participation: ParticipationState,
  sessionDurationSec: number,
  palette: RiverPalette,
  tooltip?: RiverTooltipHandler,
) {
  const iw = DIMS.width - DIMS.margin.left - DIMS.margin.right;
  const ih = DIMS.height - DIMS.margin.top - DIMS.margin.bottom;

  svg
    .attr('viewBox', `0 0 ${DIMS.width} ${DIMS.height}`)
    .attr('preserveAspectRatio', 'xMidYMid meet')
    .style('width', '100%');

  svg.selectAll('*').remove();

  const defs = svg.append('defs');
  addGlowFilter(defs, 'glow', 2);

  const g = svg.append('g').attr('transform', `translate(${DIMS.margin.left},${DIMS.margin.top})`);
  const laneLayer = g.append('g');
  const linkLayer = g.append('g');
  const nodeLayer = g.append('g');
  const axisLayer = g.append('g');

  if (tokens.length === 0 || participants.length === 0) return;

  const lastSec = Math.max(sessionDurationSec, d3.max(tokens, t => t.endSec) ?? 0);
  const xScale = d3.scaleLinear().domain([0, Math.max(lastSec, 60)]).range([0, iw]);
  const yScale = d3.scaleBand()
    .domain(participants.map(p => p.id))
    .range([0, ih])
    .padding(0.15);

  const pMap = new Map(participants.map(p => [p.id, p]));
  const speakerIndex = new Map(participants.map((p, i) => [p.id, i]));
  const { referenceCount, orphaned } = computeStats(tokens);
  const tokenById = new Map<string, RiverToken>();
  tokens.forEach(t => { if (t.id) tokenById.set(t.id, t); });

  const hasStructure = tokens.some(t => t.type !== 'new' || t.target);

  // Swim lanes
  participants.forEach(p => {
    const share = participation.totalShare[p.id] || 0;
    laneLayer.append('rect')
      .attr('x', 0)
      .attr('y', yScale(p.id)!)
      .attr('width', iw)
      .attr('height', yScale.bandwidth())
      .attr('fill', p.color)
      .attr('opacity', 0.03)
      .attr('rx', 3);

    laneLayer.append('text')
      .attr('x', -10)
      .attr('y', yScale(p.id)! + yScale.bandwidth() / 2)
      .attr('text-anchor', 'end')
      .attr('dominant-baseline', 'middle')
      .attr('fill', share > 0 ? p.color : palette.muted)
      .attr('font-size', '11px')
      .attr('font-weight', share > 0 ? '600' : '400')
      .attr('font-family', "'DM Sans', sans-serif")
      .text(p.name);
  });

  // Time axis (in minutes)
  const maxMinutes = Math.ceil(lastSec / MINUTE_SEC);
  const tickStep = Math.max(1, Math.floor(maxMinutes / 8));
  const ticks = d3.range(0, maxMinutes + tickStep, tickStep).filter(m => m > 0);
  axisLayer.selectAll('.tick-line')
    .data(ticks)
    .join('line')
    .attr('x1', d => xScale(d * MINUTE_SEC))
    .attr('x2', d => xScale(d * MINUTE_SEC))
    .attr('y1', -5)
    .attr('y2', ih + 5)
    .attr('stroke', palette.grid)
    .attr('stroke-width', 0.5);

  axisLayer.append('text')
    .attr('x', iw / 2)
    .attr('y', ih + 28)
    .attr('text-anchor', 'middle')
    .attr('fill', palette.muted)
    .attr('font-size', '10px')
    .attr('font-family', "'DM Sans', sans-serif")
    .text('Meeting timeline \u2192');

  // Stream thickness per speaker (using window share as intensity proxy)
  participants.forEach(p => {
    const mine = tokens.filter(t => t.speaker === p.id);
    if (mine.length < 2) return;
    const intensity = participation.windowShare[p.id] || 0;
    const streamWidth = Math.min(yScale.bandwidth() * 0.8, 4 + intensity * 30);
    const baseY = yScale(p.id)! + yScale.bandwidth() / 2;
    const points = mine.map(t => [xScale(t.startSec), baseY] as [number, number]);

    const upper = points.map(pt => [pt[0], baseY - streamWidth / 2] as [number, number]);
    const lower = [...points].reverse().map(pt => [pt[0], baseY + streamWidth / 2] as [number, number]);

    const line = d3.line<[number, number]>().curve(d3.curveBasis);
    const upperPath = line(upper);
    const lowerPath = line(lower);
    if (upperPath && lowerPath) {
      const areaPath = upperPath + 'L' + lowerPath.slice(1) + 'Z';
      laneLayer.append('path')
        .attr('d', areaPath)
        .attr('fill', p.color)
        .attr('opacity', intensity > 0 ? 0.08 + intensity * 0.15 : 0.04);
    }
  });

  // Links (only if tokens carry structure — scenarios mode)
  if (hasStructure) {
    tokens.forEach(tok => {
      if ((tok.type === 'build' || tok.type === 'redirect') && tok.target) {
        const src = tokenById.get(tok.target);
        if (!src) return;
        const x1 = xScale(src.startSec);
        const y1 = yScale(src.speaker)! + yScale.bandwidth() / 2;
        const x2 = xScale(tok.startSec);
        const y2 = yScale(tok.speaker)! + yScale.bandwidth() / 2;
        const midX = (x1 + x2) / 2;
        const path = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
        const srcP = pMap.get(src.speaker);

        linkLayer.append('path')
          .attr('d', path)
          .attr('fill', 'none')
          .attr('stroke', tok.type === 'redirect' ? palette.highlight : (srcP?.color || palette.muted))
          .attr('stroke-width', tok.type === 'redirect' ? 2.5 : 1.5)
          .attr('stroke-opacity', tok.type === 'redirect' ? 0.7 : 0.35)
          .attr('stroke-dasharray', tok.type === 'redirect' ? '6,3' : 'none');
      }
    });
  }

  // Nodes
  tokens.forEach(tok => {
    const cx = xScale(tok.startSec);
    const cy = yScale(tok.speaker)! + yScale.bandwidth() / 2;
    const isOrphaned = hasStructure && tok.id ? orphaned.has(tok.id) : false;
    const p = pMap.get(tok.speaker);
    const refCount = tok.id ? (referenceCount[tok.id] || 0) : 0;

    if (refCount >= 2) {
      nodeLayer.append('circle')
        .attr('cx', cx)
        .attr('cy', cy)
        .attr('r', 8 + refCount * 2)
        .attr('fill', 'none')
        .attr('stroke', p?.color || palette.muted)
        .attr('stroke-width', 1)
        .attr('stroke-opacity', 0.3)
        .attr('filter', 'url(#glow)');
    }

    const r = tok.type === 'redirect' ? 7 : (refCount > 0 ? 5 + refCount : 4.5);
    const node = nodeLayer.append('path')
      .attr('d', symbolPath(speakerIndex.get(tok.speaker) ?? 0, Math.PI * r * r))
      .attr('transform', `translate(${cx},${cy})`)
      .attr('fill', isOrphaned ? (palette.dark ? '#5C6A60' : '#C9BEAE') : (p?.color || palette.muted))
      .attr('stroke', isOrphaned ? palette.muted : 'none')
      .attr('stroke-width', isOrphaned ? 1 : 0)
      .attr('opacity', isOrphaned ? 0.4 : 0.9)
      .style('cursor', 'pointer');

    if (tok.type === 'redirect') {
      nodeLayer.append('circle')
        .attr('cx', cx)
        .attr('cy', cy)
        .attr('r', 5)
        .attr('fill', isOrphaned ? (palette.dark ? '#5C6A60' : '#C9BEAE') : (p?.color || palette.muted))
        .attr('pointer-events', 'none');
      nodeLayer.append('text')
        .attr('x', cx)
        .attr('y', cy + 1)
        .attr('text-anchor', 'middle')
        .attr('dominant-baseline', 'middle')
        .attr('fill', palette.bg)
        .attr('font-size', '8px')
        .attr('font-weight', '700')
        .attr('pointer-events', 'none')
        .text('\u21BB');
    }

    node.on('mouseover', function () {
      d3.select(this).attr('transform', `translate(${cx},${cy}) scale(1.25)`);
      if (!tooltip) return;
      let targetName: string | undefined;
      if (tok.type === 'build' && tok.target) {
        const tgt = tokenById.get(tok.target);
        targetName = tgt ? pMap.get(tgt.speaker)?.name : undefined;
      }
      tooltip.onHover(riverNodeTooltip({
        speakerName: p?.name ?? tok.speaker,
        label: tok.label ?? '',
        type: tok.type,
        targetName,
        orphaned: isOrphaned,
        heuristic: !!tok.degraded,
      }));
    }).on('mouseout', function () {
      d3.select(this).attr('transform', `translate(${cx},${cy})`);
      tooltip?.onLeave();
    });
  });
}
