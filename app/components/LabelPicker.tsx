'use client';

import { useEffect, useRef } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { useColorMode } from '../hooks/useColorMode';
import { cn } from '../lib/cn';
import type { Label } from '../types/range';
import { soften } from '../utils/colors';
import { Menu } from './ui/Menu';

export interface LabelActions {
  onSelect: (labelId: string) => void;
  onEdit: (label: Label) => void;
  onDelete: (label: Label) => void;
  onMove: (labelId: string, direction: 'up' | 'down') => void;
}

interface LabelPickerProps extends LabelActions {
  labels: Label[];
  activeLabelId: string | null;
  comboCounts: { [labelId: string]: number };
  /** The same short texts the grid shows on the hands. */
  marks?: { [labelId: string]: string };
  /** A row to pick from, under the grid on a phone. The menus are in the "Labels" dialog there. */
  isRow?: boolean;
}

export default function LabelPicker({
  labels,
  activeLabelId,
  comboCounts,
  marks,
  isRow = false,
  onSelect,
  onEdit,
  onDelete,
  onMove,
}: LabelPickerProps) {
  const mode = useColorMode();
  const activeRef = useRef<HTMLButtonElement>(null);
  const total = Object.values(comboCounts).reduce((sum, combos) => sum + combos, 0);

  useEffect(() => {
    const button = activeRef.current;
    const row = button?.closest<HTMLElement>('[role=radiogroup]');
    if (!button || !row) return;
    // Not scrollIntoView, which would also scroll the page past the grid.
    const { left, right } = button.getBoundingClientRect();
    const visible = row.getBoundingClientRect();
    if (left < visible.left) row.scrollLeft += left - visible.left;
    else if (right > visible.right) row.scrollLeft += right - visible.right;
  }, [activeLabelId]);

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    const radios = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=radio]')];
    const index = radios.indexOf(e.target as HTMLElement);
    if (!step || index === -1) return;
    e.preventDefault();
    const next = (index + step + labels.length) % labels.length;
    onSelect(labels[next].id);
    radios[next].focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label="Paint with"
      onKeyDown={handleKeyDown}
      className={isRow ? 'flex min-w-0 flex-1 overflow-x-auto scrollbar-hide' : 'grid'}
    >
      {labels.map((label, index) => {
        const isActive = label.id === activeLabelId;
        const share = `${total ? Math.round(((comboCounts[label.id] ?? 0) / total) * 100) : 0}%`;
        return (
          <div key={label.id} role="presentation" className={cn('group/label flex items-center', isRow ? 'shrink-0' : 'min-w-0')}>
            <button
              ref={isActive ? activeRef : undefined}
              type="button"
              role="radio"
              aria-checked={isActive}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onSelect(label.id)}
              className={cn(
                'flex min-h-10 max-sm:min-h-11 min-w-0 flex-1 items-center gap-3 rounded-[10px] px-2.5 text-left hover:text-ink focus-visible:-outline-offset-2',
                isActive ? 'font-medium text-ink' : 'text-quiet'
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'shrink-0 rounded-md bg-(--fill) transition-transform motion-reduce:transition-none',
                  marks ? 'grid size-5.5 place-items-center text-[11px] font-medium text-[#22261f]' : 'size-4',
                  !marks && !isActive && 'scale-[.62]'
                )}
                style={{ '--fill': soften(label.color, mode) } as CSSProperties}
              >
                {marks?.[label.id]}
              </span>
              <span className={isRow ? 'whitespace-nowrap' : 'flex-1 truncate'}>{label.name}</span>
              {!isRow && labels.length > 1 && (
                <span className="text-small font-normal text-quiet">
                  <span aria-hidden="true">{share}</span>
                  <span className="sr-only">{share} of the painted hands</span>
                </span>
              )}
            </button>
            {!isRow && (
              <Menu
                label={`Options for ${label.name}`}
                className="h-10 w-10 sm:w-8 sm:opacity-0 sm:group-hover/label:opacity-100 sm:group-focus-within/label:opacity-100 sm:aria-expanded:opacity-100 pointer-coarse:opacity-100"
                items={[
                  { text: 'Edit', onSelect: () => onEdit(label) },
                  { text: 'Move up', disabled: index === 0, onSelect: () => onMove(label.id, 'up') },
                  { text: 'Move down', disabled: index === labels.length - 1, onSelect: () => onMove(label.id, 'down') },
                  { text: 'Delete', disabled: labels.length === 1, onSelect: () => onDelete(label) },
                ]}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
