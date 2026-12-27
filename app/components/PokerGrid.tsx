'use client';

import { memo, useEffect, useRef, useState } from 'react';
import type { CSSProperties, FocusEvent, KeyboardEvent, MouseEvent, PointerEvent } from 'react';
import { useColorMode } from '../hooks/useColorMode';
import { cn } from '../lib/cn';
import type { Label } from '../types/range';
import { CORNERS, cornersOf } from '../utils/chartShape';
import { soften } from '../utils/colors';
import { RANKS, cellsBetween, getHandAtPosition, getHandKind } from '../utils/pokerHands';
import type { Cell } from '../utils/pokerHands';

interface PokerGridProps {
  name: string;
  labels: Label[];
  hands: { [hand: string]: string };
  activeLabelId: string | null;
  /** A short text per label, shown on its hands. */
  marks?: { [labelId: string]: string };
  /** On a page that scrolls, a swipe up or down that starts on the grid has to scroll it. */
  isPageScrollable?: boolean;
  /** Hands the stroke just went over. The first call starts the stroke. */
  onPaint: (path: string[]) => void;
  onPaintEnd: (cancelled?: boolean) => void;
  /** The hand under the mouse or the keyboard focus. */
  onPoint: (hand: string | null) => void;
}

// A click this soon after a press belongs to that press, which has painted already.
const CLICK_AFTER_PRESS_MS = 500;
// On a page that scrolls, a finger paints after this long, or as soon as it goes sideways.
const HOLD_MS = 260;
const MOVE_PX = 5;

const cellOf = (target: EventTarget): HTMLElement | null => (target as Element).closest<HTMLElement>('[role=gridcell]');

export default function PokerGrid({ name, labels, hands, activeLabelId, marks, isPageScrollable = false, onPaint, onPaintEnd, onPoint }: PokerGridProps) {
  const mode = useColorMode();
  const [tabStop, setTabStop] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<{ id: number; cell: Cell | null } | null>(null);
  /** A finger that's down and may still turn out to be a scroll. */
  const waitingRef = useRef<{ id: number; cell: Cell; x: number; y: number; timer: number } | null>(null);
  const lastPressRef = useRef(0);
  const isKeyPaintingRef = useRef(false);

  const cellAt = (x: number, y: number): Cell | null => {
    const first = gridRef.current?.querySelector('[role=gridcell]')?.getBoundingClientRect();
    if (!first) return null;
    const col = Math.floor((x - first.left) / first.width);
    const row = Math.floor((y - first.top) / first.height);
    return row >= 0 && row < 13 && col >= 0 && col < 13 ? [row, col] : null;
  };

  const positionOf = (cell: HTMLElement): Cell => {
    const index = Number(cell.dataset.index);
    return [Math.floor(index / 13), index % 13];
  };

  const paintCells = (cells: Cell[]) => {
    onPaint(cells.map(([row, col]) => getHandAtPosition(row, col)));
  };

  const stopWaiting = () => {
    const waiting = waitingRef.current;
    window.clearTimeout(waiting?.timer);
    waitingRef.current = null;
    return waiting;
  };

  const startWaitingStroke = () => {
    const waiting = stopWaiting();
    if (!waiting) return;
    pointerRef.current = { id: waiting.id, cell: waiting.cell };
    paintCells([waiting.cell]);
  };

  useEffect(() => {
    if (!isPageScrollable) return;
    const grid = gridRef.current;
    // Once a finger paints, the page stays still. React listens to touchmove passively and can't do this.
    const holdPage = (e: TouchEvent) => {
      if (pointerRef.current && e.cancelable) e.preventDefault();
    };
    grid?.addEventListener('touchmove', holdPage, { passive: false });
    return () => {
      grid?.removeEventListener('touchmove', holdPage);
      window.clearTimeout(waitingRef.current?.timer);
    };
  }, [isPageScrollable]);

  const endStroke = (cancelled = false) => {
    pointerRef.current = null;
    isKeyPaintingRef.current = false;
    onPaintEnd(cancelled);
  };

  const handlePointerDown = (e: PointerEvent) => {
    lastPressRef.current = e.timeStamp;
    // A second finger is a pinch, not paint.
    if (pointerRef.current) {
      endStroke(true);
      return;
    }
    if (stopWaiting()) return;
    if (isKeyPaintingRef.current) endStroke();

    const cell = cellAt(e.clientX, e.clientY);
    if (e.button !== 0 || !activeLabelId || !cell) return;
    if (isPageScrollable && e.pointerType === 'touch') {
      const timer = window.setTimeout(startWaitingStroke, HOLD_MS);
      waitingRef.current = { id: e.pointerId, cell, x: e.clientX, y: e.clientY, timer };
      return;
    }
    gridRef.current?.setPointerCapture(e.pointerId);
    pointerRef.current = { id: e.pointerId, cell };
    paintCells([cell]);
  };

  const handlePointerMove = (e: PointerEvent) => {
    const waiting = waitingRef.current;
    if (waiting?.id === e.pointerId) {
      const x = Math.abs(e.clientX - waiting.x);
      const y = Math.abs(e.clientY - waiting.y);
      if (Math.max(x, y) < MOVE_PX) return;
      if (x > y) startWaitingStroke();
      else stopWaiting();
    }
    const pointer = pointerRef.current;
    const cell = cellAt(e.clientX, e.clientY);
    if (e.pointerType !== 'touch') onPoint(cell && getHandAtPosition(...cell));
    if (pointer?.id !== e.pointerId) return;
    if (cell) {
      const path = pointer.cell ? cellsBetween(pointer.cell, cell) : [cell];
      if (path.length > 0) paintCells(path);
    }
    pointer.cell = cell;
  };

  const handlePointerEnd = (e: PointerEvent) => {
    lastPressRef.current = e.timeStamp;
    if (waitingRef.current?.id === e.pointerId) {
      // A tap paints. A cancel means the page took the finger to scroll.
      if (e.type === 'pointerup') startWaitingStroke();
      else stopWaiting();
    }
    if (pointerRef.current?.id === e.pointerId) endStroke(e.type === 'pointercancel');
  };

  // Screen readers can send a click with no press before it.
  const handleClick = (e: MouseEvent) => {
    const cell = cellOf(e.target);
    if (!cell || !activeLabelId || e.timeStamp - lastPressRef.current < CLICK_AFTER_PRESS_MS) return;
    paintCells([positionOf(cell)]);
    endStroke();
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    const cell = cellOf(e.target);
    if (!cell) return;
    const [row, col] = positionOf(cell);

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      // With Shift held, this hand is already part of the stroke.
      if (activeLabelId && !e.repeat) {
        if (!isKeyPaintingRef.current) paintCells([[row, col]]);
        endStroke();
      }
      return;
    }

    const step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (!step) return;
    e.preventDefault();
    const next: Cell = [
      Math.min(12, Math.max(0, row + step[0])),
      Math.min(12, Math.max(0, col + step[1])),
    ];
    if (next[0] === row && next[1] === col) return;

    if (e.shiftKey && activeLabelId && !pointerRef.current) {
      paintCells(isKeyPaintingRef.current ? [next] : [[row, col], next]);
      isKeyPaintingRef.current = true;
    }
    gridRef.current?.querySelector<HTMLElement>(`[data-index="${next[0] * 13 + next[1]}"]`)?.focus();
  };

  const handleKeyUp = (e: KeyboardEvent) => {
    // Firefox would turn Space into a click here, and paint the hand twice.
    if (e.key === ' ') e.preventDefault();
    if (e.key === 'Shift' && isKeyPaintingRef.current) endStroke();
  };

  const handleFocus = (e: FocusEvent) => {
    const cell = cellOf(e.target);
    if (!cell) return;
    setTabStop(Number(cell.dataset.index));
    if (cell.matches(':focus-visible')) onPoint(getHandAtPosition(...positionOf(cell)));
  };

  const handleBlur = (e: FocusEvent) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    onPoint(null);
    if (isKeyPaintingRef.current) endStroke();
  };

  const labelAt = (row: number, col: number) => hands[getHandAtPosition(row, col)];
  const order = labels.map(({ id }) => id);
  const colors = Object.fromEntries(labels.map(({ id, color }) => [id, soften(color, mode)]));
  const names = Object.fromEntries(labels.map(label => [label.id, label.name]));

  return (
    <div
      ref={gridRef}
      role="grid"
      aria-label={`${name}, poker hand grid. Use the arrow keys to move. Press Space to paint. Hold Shift and press an arrow key to move and paint.`}
      aria-multiselectable="true"
      aria-rowcount={13}
      aria-colcount={13}
      className={cn('hands', isPageScrollable ? 'touch-pan-y touch-pinch-zoom' : 'touch-pinch-zoom')}
      style={{ '--tip': activeLabelId ? colors[activeLabelId] : undefined } as CSSProperties}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onPointerLeave={() => onPoint(null)}
      onContextMenu={(e) => { if (pointerRef.current || waitingRef.current) e.preventDefault(); }}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onFocus={handleFocus}
      onBlur={handleBlur}
    >
      {RANKS.map((rank, row) => (
        <div key={rank} role="row" className="contents">
          {RANKS.map((_, col) => {
            const own = labelAt(row, col);
            const corners = cornersOf(labelAt, order, row, col);
            const joins = (r: number, c: number) => own && r >= 0 && c >= 0 && r < 13 && c < 13 && labelAt(r, c);
            // Painted neighbours overlap by half a pixel, or a hairline shows between them at 125% zoom.
            const overlap = own
              ? [joins(row - 1, col), joins(row, col + 1), joins(row + 1, col), joins(row, col - 1)]
                  .map(joined => (joined ? '-0.5px' : '0px'))
                  .join(' ')
              : undefined;
            return (
              <Hand
                key={col}
                index={row * 13 + col}
                isTabStop={row * 13 + col === tabStop}
                label={own && names[own]}
                mark={own && marks?.[own]}
                fill={own && (colors[own] ?? soften('', mode))}
                corners={corners.map(({ round }) => (round ? 'var(--round)' : '0px')).join(' ')}
                overlap={overlap}
                notches={corners.map(({ fill }) => (fill && colors[fill]) ?? '').join(' ')}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

interface HandProps {
  index: number;
  isTabStop: boolean;
  label?: string;
  mark?: string;
  fill?: string;
  corners: string;
  overlap?: string;
  /** Four colors, one per corner. Empty when the corner has no notch to fill. */
  notches: string;
}

// Only plain values as props, so a stroke renders the hands it changes and not all 169.
const Hand = memo(function Hand({ index, isTabStop, label, mark, fill, corners, overlap, notches }: HandProps) {
  const row = Math.floor(index / 13);
  const col = index % 13;
  const hand = getHandAtPosition(row, col);

  return (
    <button
      type="button"
      role="gridcell"
      data-index={index}
      aria-label={`${hand}, ${getHandKind(hand)}, ${label ?? 'not painted'}`}
      aria-selected={fill !== undefined}
      aria-rowindex={row + 1}
      aria-colindex={col + 1}
      tabIndex={isTabStop ? 0 : -1}
      className="hand"
      style={{ '--fill': fill, '--corners': corners, '--overlap': overlap } as CSSProperties}
    >
      {notches.split(' ').map((color, i) => {
        if (!color) return null;
        const [rowStep, colStep] = CORNERS[i];
        const x = colStep > 0 ? 'right' : 'left';
        const y = rowStep > 0 ? 'bottom' : 'top';
        const center = `${colStep > 0 ? 'left' : 'right'} ${rowStep > 0 ? 'top' : 'bottom'}`;
        return (
          <i
            key={`${i}${color}`}
            style={{
              [x]: 0,
              [y]: 0,
              background: `radial-gradient(circle at ${center}, #0000 calc(var(--round) - 0.5px), ${color} var(--round))`,
            }}
          />
        );
      })}
      <span data-mark={mark}>{hand}</span>
    </button>
  );
});
