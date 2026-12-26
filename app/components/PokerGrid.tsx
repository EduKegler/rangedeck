'use client';

import { useState, useRef } from 'react';
import { RANKS, cellsBetween, getHandAtPosition } from '../utils/pokerHands';
import type { Cell } from '../utils/pokerHands';
import type { Label } from '../types/range';

interface PokerGridProps {
  labels: Label[];
  hands: { [hand: string]: string };
  activeLabelId: string | null;
  /** Hands the stroke just went over. The first call starts the stroke. */
  onPaint: (path: string[]) => void;
  onPaintEnd: (cancelled?: boolean) => void;
}

// A click this soon after a press belongs to that press, which has painted already.
const CLICK_AFTER_PRESS_MS = 500;

export default function PokerGrid({ labels, hands, activeLabelId, onPaint, onPaintEnd }: PokerGridProps) {
  const [focusedCell, setFocusedCell] = useState<{ row: number; col: number } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const pointerRef = useRef<{ id: number; cell: Cell | null } | null>(null);
  const lastPressRef = useRef(0);
  const isKeyPaintingRef = useRef(false);

  const getLabelById = (labelId: string): Label | undefined => {
    return labels.find(l => l.id === labelId);
  };

  const cellAt = (x: number, y: number): Cell | null => {
    const first = cellRefs.current.get('0-0')?.getBoundingClientRect();
    const last = cellRefs.current.get('12-12')?.getBoundingClientRect();
    if (!first || !last) return null;
    const col = Math.floor(((x - first.left) / (last.right - first.left)) * 13);
    const row = Math.floor(((y - first.top) / (last.bottom - first.top)) * 13);
    return row >= 0 && row < 13 && col >= 0 && col < 13 ? [row, col] : null;
  };

  const paintCells = (cells: Cell[]) => {
    onPaint(cells.map(([row, col]) => getHandAtPosition(row, col)));
  };

  const endStroke = (cancelled = false) => {
    pointerRef.current = null;
    isKeyPaintingRef.current = false;
    onPaintEnd(cancelled);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    lastPressRef.current = e.timeStamp;
    // A second finger is a pinch, not paint.
    if (pointerRef.current) {
      endStroke(true);
      return;
    }
    if (isKeyPaintingRef.current) endStroke();

    const cell = cellAt(e.clientX, e.clientY);
    if (e.button !== 0 || !activeLabelId || !cell) return;
    gridRef.current?.setPointerCapture(e.pointerId);
    pointerRef.current = { id: e.pointerId, cell };
    paintCells([cell]);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const pointer = pointerRef.current;
    if (pointer?.id !== e.pointerId) return;
    const cell = cellAt(e.clientX, e.clientY);
    if (cell) {
      const path = pointer.cell ? cellsBetween(pointer.cell, cell) : [cell];
      if (path.length > 0) paintCells(path);
    }
    pointer.cell = cell;
  };

  const handlePointerEnd = (e: React.PointerEvent) => {
    lastPressRef.current = e.timeStamp;
    if (pointerRef.current?.id === e.pointerId) endStroke(e.type === 'pointercancel');
  };

  // Screen readers can send a click with no press before it.
  const handleClick = (e: React.MouseEvent, cell: Cell) => {
    if (!activeLabelId || e.timeStamp - lastPressRef.current < CLICK_AFTER_PRESS_MS) return;
    paintCells([cell]);
    endStroke();
  };

  const getCellStyle = (hand: string): React.CSSProperties => {
    const labelId = hands[hand];
    if (labelId) {
      const label = getLabelById(labelId);
      if (label) {
        return {
          backgroundColor: label.color,
          boxShadow: `0 0 10px ${label.color}4D`,
        };
      }
    }
    return {};
  };

  const isColored = (hand: string) => {
    return !!hands[hand];
  };

  const handleKeyDown = (e: React.KeyboardEvent, rowIdx: number, colIdx: number) => {
    let newRow = rowIdx;
    let newCol = colIdx;

    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault();
        newRow = Math.max(0, rowIdx - 1);
        break;
      case 'ArrowDown':
        e.preventDefault();
        newRow = Math.min(12, rowIdx + 1);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        newCol = Math.max(0, colIdx - 1);
        break;
      case 'ArrowRight':
        e.preventDefault();
        newCol = Math.min(12, colIdx + 1);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        // With Shift held, this hand is already part of the stroke.
        if (activeLabelId && !e.repeat) {
          if (!isKeyPaintingRef.current) paintCells([[rowIdx, colIdx]]);
          endStroke();
        }
        return;
      default:
        return;
    }

    if (newRow !== rowIdx || newCol !== colIdx) {
      if (e.shiftKey && activeLabelId && !pointerRef.current) {
        paintCells(isKeyPaintingRef.current ? [[newRow, newCol]] : [[rowIdx, colIdx], [newRow, newCol]]);
        isKeyPaintingRef.current = true;
      }
      setFocusedCell({ row: newRow, col: newCol });
      const cellKey = `${newRow}-${newCol}`;
      const cell = cellRefs.current.get(cellKey);
      if (cell) {
        cell.focus();
      }
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent) => {
    // Firefox would turn Space into a click here, and paint the hand twice.
    if (e.key === ' ') e.preventDefault();
    if (e.key === 'Shift' && isKeyPaintingRef.current) endStroke();
  };

  const handleBlur = (e: React.FocusEvent) => {
    if (isKeyPaintingRef.current && !e.currentTarget.contains(e.relatedTarget)) endStroke();
  };

  const getActiveLabelName = () => {
    if (!activeLabelId) return '';
    const label = labels.find(l => l.id === activeLabelId);
    return label ? label.name : '';
  };

  return (
    <div className={`select-none ${activeLabelId ? 'cursor-pointer' : ''}`}>
      <div
        ref={gridRef}
        role="grid"
        aria-label={`Poker hand range grid. ${activeLabelId ? `Paint with ${getActiveLabelName()}. Use the arrow keys to move. Press Space to paint. Hold Shift and press an arrow key to move and paint.` : 'Select a label to start painting.'}`}
        aria-rowcount={13}
        aria-colcount={13}
        className="touch-pinch-zoom [-webkit-touch-callout:none] [-webkit-tap-highlight-color:transparent] aspect-square w-full grid gap-[3px] bg-[#080d18] p-1.5 rounded-xl border border-blue-500/8 shadow-2xl"
        style={{ gridTemplateColumns: 'repeat(13, minmax(0, 1fr))' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onContextMenu={(e) => { if (pointerRef.current) e.preventDefault(); }}
        onKeyUp={handleKeyUp}
        onBlur={handleBlur}
      >
        {RANKS.map((rank, rowIdx) => (
          <div key={rank} role="row" className="contents">
            {RANKS.map((_, colIdx) => {
              const hand = getHandAtPosition(rowIdx, colIdx);
              const colored = isColored(hand);
              const labelId = hands[hand];
              const label = labelId ? getLabelById(labelId) : null;
              const cellKey = `${rowIdx}-${colIdx}`;

              return (
                <button
                  key={cellKey}
                  ref={(el) => {
                    if (el) {
                      cellRefs.current.set(cellKey, el);
                    } else {
                      cellRefs.current.delete(cellKey);
                    }
                  }}
                  role="gridcell"
                  aria-label={`${hand} poker hand${colored && label ? `, painted with ${label.name}` : ''}`}
                  aria-pressed={colored}
                  aria-rowindex={rowIdx + 1}
                  aria-colindex={colIdx + 1}
                  tabIndex={rowIdx === 0 && colIdx === 0 ? 0 : -1}
                  className={`aspect-square flex items-center justify-center text-[10px] sm:text-xs md:text-sm rounded-[3px] transition-all focus:outline-none focus:ring-2 focus:ring-[#3b82f6] focus:ring-offset-2 focus:ring-offset-[#080d18] focus:z-10 ${
                    colored
                      ? 'text-white grid-text'
                      : 'bg-[#1a2332] text-slate-300 hover:bg-slate-600'
                  } ${activeLabelId ? 'cursor-pointer hover:scale-105 hover:brightness-115' : ''}`}
                  style={getCellStyle(hand)}
                  onClick={(e) => handleClick(e, [rowIdx, colIdx])}
                  onKeyDown={(e) => handleKeyDown(e, rowIdx, colIdx)}
                  onFocus={() => setFocusedCell({ row: rowIdx, col: colIdx })}
                >
                  {hand}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {activeLabelId && (
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {focusedCell && `Currently on ${getHandAtPosition(focusedCell.row, focusedCell.col)}. Press Space or Enter to paint with ${getActiveLabelName()}.`}
        </div>
      )}
    </div>
  );
}
