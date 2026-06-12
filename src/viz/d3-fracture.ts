import * as d3 from 'd3';
import type { ConceptSnapshot } from '../sources/types';
import { addGlowFilter } from './d3-shared';

const DIMS = {
  width: 700,
  height: 420,
  margin: { top: 20, right: 20, bottom: 20, left: 20 },
};

export interface FractureTooltipHandler {
  onHover: (text: string) => void;
  onLeave: () => void;
}

const STATE_COLORS: Record<string, { fill: string; stroke: string; label: string }> = {
  unified:   { fill: '#8b735580', stroke: '#8b7355', label: 'Unified' },
  fractured: { fill: '#a9322680', stroke: '#a93226', label: 'Fractured' },
  bridged:   { fill: '#b8860ba0', stroke: '#b8860b', label: 'Bridged' },
  merged:    { fill: '#8b4513a0', stroke: '#8b4513', label: 'Merged' },
  resolved:  { fill: '#e67e22c0', stroke: '#e67e22', label: 'Resolved' },
  absorbed:  { fill: '#8a7968a0', stroke: '#8a7968', label: 'Absorbed' },
};

export function renderFractureMap(
  svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
  conceptStates: ConceptSnapshot[],
  palette: { bg: string; text: string; muted: string },
  tooltip?: FractureTooltipHandler,
) {
  svg
    .attr('viewBox', `0 0 ${DIMS.width} ${DIMS.height}`)
    .attr('preserveAspectRatio', 'xMidYMid meet')
    .style('width', '100%');

  svg.selectAll('*').remove();

  const defs = svg.append('defs');
  addGlowFilter(defs, 'fracture-glow', 3);

  const g = svg.append('g').attr('transform', `translate(${DIMS.margin.left},${DIMS.margin.top})`);
  const bridgeLayer = g.append('g');
  const nodeLayer = g.append('g');

  if (conceptStates.length === 0) return;

  const conceptMap = new Map(conceptStates.map(c => [c.label, c]));

  // Draw bridge connections
  conceptStates.forEach(c => {
    if (c.bridges.length === 0) return;
    c.bridges.forEach(bridgeLabel => {
      const target = conceptMap.get(bridgeLabel);
      if (!target) return;
      const midX = (c.x + target.x) / 2;
      const midY = (c.y + target.y) / 2 - 20;

      bridgeLayer.append('path')
        .attr('d', `M ${c.x} ${c.y} Q ${midX} ${midY}, ${target.x} ${target.y}`)
        .attr('fill', 'none')
        .attr('stroke', '#b8860b')
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', '6,4')
        .attr('opacity', 0.5);

      // Bridge label
      bridgeLayer.append('text')
        .attr('x', midX)
        .attr('y', midY - 5)
        .attr('text-anchor', 'middle')
        .attr('fill', '#b8860b')
        .attr('font-size', '8px')
        .attr('font-family', "'DM Sans', sans-serif")
        .text('bridge');
    });
  });

  // Draw concept nodes
  conceptStates.forEach(c => {
    const colors = STATE_COLORS[c.state] || STATE_COLORS.unified;
    const nodeG = nodeLayer.append('g')
      .attr('transform', `translate(${c.x},${c.y})`)
      .style('cursor', 'pointer');

    // Main circle
    const baseR = 28 + c.mentions * 2;

    if (c.state === 'fractured') {
      // Fractured: draw split circles
      const fragCount = Math.max(c.fragments.length, 2);
      const angleStep = (Math.PI * 2) / fragCount;
      const splitDist = 18;

      c.fragments.forEach((frag, i) => {
        const angle = angleStep * i - Math.PI / 2;
        const fx = Math.cos(angle) * splitDist;
        const fy = Math.sin(angle) * splitDist;
        const fragR = baseR * 0.6;

        nodeG.append('circle')
          .attr('cx', fx)
          .attr('cy', fy)
          .attr('r', fragR)
          .attr('fill', colors.fill)
          .attr('stroke', colors.stroke)
          .attr('stroke-width', 2);

        nodeG.append('text')
          .attr('x', fx)
          .attr('y', fy + 1)
          .attr('text-anchor', 'middle')
          .attr('dominant-baseline', 'middle')
          .attr('fill', palette.text)
          .attr('font-size', '8px')
          .attr('font-family', "'DM Sans', sans-serif")
          .text(frag.length > 10 ? frag.slice(0, 8) + '..' : frag);
      });

      // Crack lines between fragments
      for (let i = 0; i < fragCount; i++) {
        const a1 = angleStep * i - Math.PI / 2;
        const a2 = angleStep * ((i + 1) % fragCount) - Math.PI / 2;
        const x1 = Math.cos(a1) * 5;
        const y1 = Math.sin(a1) * 5;
        const x2 = Math.cos(a2) * 5;
        const y2 = Math.sin(a2) * 5;

        nodeG.append('line')
          .attr('x1', x1).attr('y1', y1)
          .attr('x2', x2).attr('y2', y2)
          .attr('stroke', colors.stroke)
          .attr('stroke-width', 1.5)
          .attr('stroke-dasharray', '2,2')
          .attr('opacity', 0.4);
      }
    } else {
      // Non-fractured: single circle
      nodeG.append('circle')
        .attr('r', baseR)
        .attr('fill', colors.fill)
        .attr('stroke', colors.stroke)
        .attr('stroke-width', c.state === 'resolved' ? 3 : 2);

      if (c.state === 'resolved') {
        nodeG.select('circle').attr('filter', 'url(#fracture-glow)');
      }

      if (c.mergeLabel) {
        nodeG.append('text')
          .attr('y', 14)
          .attr('text-anchor', 'middle')
          .attr('fill', palette.muted)
          .attr('font-size', '8px')
          .attr('font-family', "'DM Sans', sans-serif")
          .text('\u2192 ' + c.mergeLabel);
      }
    }

    // Concept label (always shown)
    nodeG.append('text')
      .attr('y', c.state === 'fractured' ? -splitRadius(c) - 8 : -baseR - 8)
      .attr('text-anchor', 'middle')
      .attr('fill', palette.text)
      .attr('font-size', '11px')
      .attr('font-weight', '600')
      .attr('font-family', "'DM Sans', sans-serif")
      .text(c.label);

    // State badge
    nodeG.append('text')
      .attr('y', c.state === 'fractured' ? splitRadius(c) + 18 : baseR + 16)
      .attr('text-anchor', 'middle')
      .attr('fill', colors.stroke)
      .attr('font-size', '9px')
      .attr('font-family', "'DM Sans', sans-serif")
      .text(colors.label);

    // Tooltip
    nodeG.on('mouseover', () => {
      const fragInfo = c.fragments.length > 0 ? ` [${c.fragments.join(', ')}]` : '';
      tooltip?.onHover(`${c.label}: ${colors.label}${fragInfo} (${c.mentions} mentions)`);
    }).on('mouseout', () => {
      tooltip?.onLeave();
    });
  });
}

function splitRadius(c: ConceptSnapshot): number {
  return 18 + (28 + c.mentions * 2) * 0.6;
}
