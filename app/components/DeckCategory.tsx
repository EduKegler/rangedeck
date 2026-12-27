'use client';

import type { ReactNode } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { cn } from '../lib/cn';
import { Menu } from './ui/Menu';
import type { MenuItem } from './ui/Menu';

interface DeckCategoryProps {
  name: string;
  sortableId: string;
  dropId: string;
  chartIds: string[];
  isDropTarget: boolean;
  menu: MenuItem[];
  children: ReactNode;
}

export function DeckCategory({ name, sortableId, dropId, chartIds, isDropTarget, menu, children }: DeckCategoryProps) {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({ id: sortableId });
  const { setNodeRef: setDropRef } = useDroppable({ id: dropId });

  return (
    <section
      ref={setNodeRef}
      aria-label={name}
      // Categories have different heights. Moving them without scaling keeps the charts from stretching.
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('category', isDragging && 'opacity-35')}
    >
      <div className="category-name">
        <h3
          {...listeners}
          className={cn(
            'touch-manipulation cursor-grab truncate rounded-md font-medium select-none [-webkit-touch-callout:none]',
            isDropTarget && 'rounded-none shadow-[0_2px_0_var(--ink)]'
          )}
        >
          {name}
        </h3>
        <Menu label={`Options for ${name}`} items={menu} className="size-8" />
      </div>
      <div ref={setDropRef} className="tiles">
        <SortableContext items={chartIds} strategy={rectSortingStrategy}>
          {chartIds.length > 0 ? children : <p className="col-span-full min-h-8 text-quiet">No charts here yet.</p>}
        </SortableContext>
      </div>
    </section>
  );
}
