'use client';

import { useState } from 'react';
import type { PointerEvent } from 'react';
import Link from 'next/link';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useColorMode } from '../hooks/useColorMode';
import { cn } from '../lib/cn';
import type { RangeData } from '../types/range';
import { UNIT, chartPaths } from '../utils/chartShape';
import { soften } from '../utils/colors';
import { ALL_COMBOS, calculateTotalCombos, generatePokerGrid, getHandAtPosition } from '../utils/pokerHands';
import { Menu } from './ui/Menu';
import type { MenuItem } from './ui/Menu';

const GRID = generatePokerGrid();
const SIDE = UNIT * 13;
const DAB = UNIT * 3;

interface ChartTileProps {
  id: string;
  name: string;
  data: RangeData;
  hasHandNames: boolean;
  menu: MenuItem[];
}

export function ChartTile({ id, name, data, hasHandNames, menu }: ChartTileProps) {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({ id });

  return (
    <div
      ref={setNodeRef}
      data-chart={id}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('tile', isBlankTile(data, hasHandNames) && 'blank', isDragging && 'opacity-35')}
      {...listeners}
    >
      {/* No prefetch: it would ask the server for every chart on the page. */}
      <Link href={`/edit/${id}`} prefetch={false} draggable={false}>
        <ChartFace name={name} data={data} hasHandNames={hasHandNames} />
      </Link>
      <div className="tile-menu">
        <Menu label={`Options for ${name}`} items={menu} className="size-8" />
      </div>
    </div>
  );
}

/** What follows the mouse during a drag. */
export function DraggedTile(props: Pick<ChartTileProps, 'name' | 'data' | 'hasHandNames'>) {
  return (
    <div className={cn('tile cursor-grabbing rounded-xl bg-paper', isBlankTile(props.data, props.hasHandNames) && 'blank')}>
      <ChartFace {...props} />
    </div>
  );
}

const isBlank = ({ hands }: RangeData) => Object.keys(hands).length === 0;
const isBlankTile = (data: RangeData, hasHandNames: boolean) => isBlank(data) && !hasHandNames;

function ChartFace({ name, data, hasHandNames }: Pick<ChartTileProps, 'name' | 'data' | 'hasHandNames'>) {
  const percent = ((calculateTotalCombos(data.hands) / ALL_COMBOS) * 100).toFixed(1);
  return (
    <>
      <MiniChart data={data} hasHandNames={hasHandNames} />
      <span className="tile-caption">
        <span data-name>{name}</span>
        {isBlank(data) ? <span className="sr-only">blank</span> : <span className="tile-share">{percent}%</span>}
      </span>
    </>
  );
}

function MiniChart({ data: { labels, hands }, hasHandNames }: Pick<ChartTileProps, 'data' | 'hasHandNames'>) {
  const mode = useColorMode();
  const [dab, setDab] = useState<{ x: number; y: number } | null>(null);
  const isBlankCard = Object.keys(hands).length === 0 && !hasHandNames;
  const paths = chartPaths(
    (row, col) => hands[getHandAtPosition(row, col)],
    labels.map(({ id }) => id)
  );

  // Pointing at a blank chart shows where a first stroke would go.
  const handlePointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const box = e.currentTarget.getBoundingClientRect();
    const place = (part: number) => Math.min(10, Math.max(0, Math.floor(part * 13) - 1)) * UNIT;
    const next = {
      x: place((e.clientX - box.left) / box.width),
      y: place((e.clientY - box.top) / box.height),
    };
    if (next.x !== dab?.x || next.y !== dab?.y) setDab(next);
  };

  return (
    <span
      aria-hidden="true"
      className="mini"
      onPointerMove={isBlankCard ? handlePointerMove : undefined}
      onPointerLeave={() => setDab(null)}
    >
      <svg viewBox={`0 0 ${SIDE} ${SIDE}`}>
        {isBlankCard && <rect className={cn('dab', dab && 'near')} width={DAB} height={DAB} rx={8} {...dab} />}
        {labels.map(({ id, color }) => paths[id] && <path key={id} d={paths[id]} fill={soften(color, mode)} />)}
      </svg>
      {hasHandNames && (
        <span className="mini-names">
          {GRID.map(({ hand }) => (
            <span key={hand} className={hands[hand] ? 'on' : undefined}>
              {hand}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

