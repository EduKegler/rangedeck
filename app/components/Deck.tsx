'use client';

import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import dynamic from 'next/dynamic';
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { CollisionDetection, DragEndEvent, DragOverEvent } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { isExportFile } from '../lib/exportFile';
import { takeLastChart } from '../lib/lastChart';
import { cn } from '../lib/cn';
import { isUntouched } from '../lib/untouched';
import { useRangesStore } from '../stores/rangesStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useToastStore } from '../stores/toastStore';
import { DEFAULT_CATEGORIES, DEFAULT_RANGE_DEFINITIONS } from '../types/range';
import type { Category, RangeData, RangeDefinition } from '../types/range';
import {
  trackCategoryCreated,
  trackCategoryDeleted,
  trackCategoryRenamed,
  trackCategoryReordered,
  trackImportFailed,
  trackRangeCreated,
  trackRangeDeleted,
  trackRangeExported,
  trackRangeImported,
  trackRangeMoved,
  trackRangeReordered,
} from '@/lib/analytics';
import { ChartTile, DraggedTile } from './ChartTile';
import { DeckCategory } from './DeckCategory';
import { Button } from './ui/Button';
import { Dialog, NameField } from './ui/Dialog';
import { Menu } from './ui/Menu';
import type { MenuItem } from './ui/Menu';

const SettingsDialog = dynamic(() => import('./SettingsDialog'), { ssr: false });

const STARTER = { categories: DEFAULT_CATEGORIES, rangeDefinitions: DEFAULT_RANGE_DEFINITIONS };
const NO_DATA: RangeData = { labels: [], hands: {} };
const NAME_LIMIT = 40;

const CATEGORY_PREFIX = 'sortable-category-';
const DROP_PREFIX = 'category-drop-';

const MOUSE_SENSOR_OPTIONS = { activationConstraint: { distance: 8 } };
// On touch, a swipe has to scroll the page, so a drag only starts after a long press.
const TOUCH_SENSOR_OPTIONS = { activationConstraint: { delay: 250, tolerance: 5 } };

/** A category lands on a category. A chart lands on the chart under the pointer, or else on the category. */
const findTarget: CollisionDetection = (args) => {
  const only = (isWanted: (id: string) => boolean) => ({
    ...args,
    droppableContainers: args.droppableContainers.filter(({ id }) => isWanted(String(id))),
  });
  if (String(args.active.id).startsWith(CATEGORY_PREFIX)) {
    return closestCenter(only(id => id.startsWith(CATEGORY_PREFIX)));
  }
  const charts = pointerWithin(only(id => !id.startsWith(CATEGORY_PREFIX) && !id.startsWith(DROP_PREFIX)));
  return charts.length > 0 ? charts : pointerWithin(only(id => id.startsWith(DROP_PREFIX)));
};

type OpenDialog =
  | { kind: 'new-chart'; categoryId: string }
  | { kind: 'rename-chart' | 'delete-chart'; chart: RangeDefinition }
  | { kind: 'new-category' }
  | { kind: 'rename-category' | 'delete-category'; category: Category }
  | { kind: 'settings' };

/** Charts and menus are made again when they move, so the focus goes to them once they're back. */
function focusSoon(selector: string) {
  requestAnimationFrame(() => {
    const element = document.querySelector<HTMLElement>(selector);
    element?.focus({ preventScroll: true });
    element?.scrollIntoView({ block: 'nearest' });
  });
}

const chartLink = (id: string) => `[data-chart="${CSS.escape(id)}"] > a`;
const chartMenu = (id: string) => `[data-chart="${CSS.escape(id)}"] .tile-menu > button`;

export default function Deck() {
  const hasHydrated = useRangesStore((state) => state._hasHydrated);
  const ranges = useRangesStore((state) => state.ranges);
  const savedCategories = useRangesStore((state) => state.categories);
  const savedDefinitions = useRangesStore((state) => state.rangeDefinitions);
  const store = useRangesStore.getState();
  const hasHandNames = useSettingsStore((state) => state.gridFontSize > 0);
  const showToast = useToastStore((state) => state.showToast);

  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [isArranging, setIsArranging] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [targetCategoryId, setTargetCategoryId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, MOUSE_SENSOR_OPTIONS),
    useSensor(TouchSensor, TOUCH_SENSOR_OPTIONS)
  );

  const categories = savedCategories ?? [];
  const definitions = savedDefinitions ?? [];
  const isStarter = isUntouched({ ranges, categories, rangeDefinitions: definitions }, STARTER);
  const chartsIn = (categoryId: string) => definitions.filter(chart => chart.categoryId === categoryId);
  const categoryName = (id?: string) => categories.find(category => category.id === id)?.name ?? 'Unknown';
  const shownName = (chart: RangeDefinition) => ranges[chart.id]?.customName || chart.name;

  // Coming back from the editor lands on the chart that was open.
  useEffect(() => {
    const id = hasHydrated && takeLastChart();
    if (id) focusSoon(chartLink(id));
  }, [hasHydrated]);

  const handleExport = () => {
    store.exportToJSON();
    showToast('Exported rangedeck-ranges.json');
    trackRangeExported({
      total_ranges: definitions.length,
      total_categories: categories.length,
      custom_ranges_count: definitions.filter(
        ({ id }) => ranges[id]?.customName || Object.keys(ranges[id]?.hands ?? {}).length > 0
      ).length,
    });
  };

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;

    const handleFailure = (reason: string) => {
      showToast("That file didn't work. Check that it came from Export JSON.", 'error');
      trackImportFailed({ error_reason: reason });
    };
    const isValid = isExportFile(await file.text().catch(() => ''));
    // Cleared so that picking the same file again still counts as a change.
    input.value = '';
    if (!isValid) {
      handleFailure('Failed to import file. Please check the format.');
      return;
    }
    store.importFromJSON(
      file,
      () => {
        showToast('Imported. It replaced all the charts and categories that were here.');
        trackRangeImported({
          ranges_count: definitions.length,
          categories_count: categories.length,
        });
      },
      handleFailure
    );
  };

  const handleCreateChart = (name: string, categoryId: string) => {
    const id = store.createRange(name, categoryId);
    showToast(`${name} added`);
    trackRangeCreated({
      range_name: name,
      category: categoryName(categoryId),
      method: 'from_scratch',
    });
    focusSoon(chartLink(id));
  };

  const handleDeleteChart = (chart: RangeDefinition) => {
    const name = shownName(chart);
    const hadHands = Object.keys(ranges[chart.id]?.hands ?? {}).length > 0;
    store.deleteRange(chart.id);
    showToast(`${name} deleted`);
    trackRangeDeleted({
      range_name: chart.name,
      category: categoryName(chart.categoryId),
      had_custom_hands: hadHands,
    });
  };

  const handleMoveToCategory = (chart: RangeDefinition, categoryId: string) => {
    store.moveRangeToCategory(chart.id, categoryId);
    showToast(`Moved ${shownName(chart)} to ${categoryName(categoryId)}`);
    trackRangeMoved({
      from_category: categoryName(chart.categoryId),
      to_category: categoryName(categoryId),
      range_name: chart.name,
    });
  };

  /** Takes the place of another chart, which can be in another category. */
  const handleMoveTo = (chart: RangeDefinition, target: RangeDefinition) => {
    if (chart.categoryId !== target.categoryId) {
      handleMoveToCategory(chart, target.categoryId);
    } else {
      trackRangeReordered({
        category: categoryName(chart.categoryId),
        range_name: chart.name,
      });
    }
    // The store counts positions in the whole list, not inside the category.
    store.reorderRange(chart.id, definitions.indexOf(target));
  };

  const handleMoveCategory = (fromIndex: number, toIndex: number) => {
    store.reorderCategoryByIndex(fromIndex, toIndex);
    trackCategoryReordered({
      category_name: categories[fromIndex].name,
      direction: toIndex > fromIndex ? 'down' : 'up',
    });
  };

  const handleDragOver = ({ active, over }: DragOverEvent) => {
    const overId = String(over?.id ?? '');
    const isChart = !String(active.id).startsWith(CATEGORY_PREFIX);
    setTargetCategoryId(
      !isChart
        ? null
        : overId.startsWith(DROP_PREFIX)
          ? overId.slice(DROP_PREFIX.length)
          : (definitions.find(({ id }) => id === overId)?.categoryId ?? null)
    );
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setDraggedId(null);
    setTargetCategoryId(null);
    const activeId = String(active.id);
    const overId = String(over?.id ?? activeId);
    if (activeId === overId) return;

    if (activeId.startsWith(CATEGORY_PREFIX)) {
      const indexOf = (id: string) => categories.findIndex(category => category.id === id.slice(CATEGORY_PREFIX.length));
      handleMoveCategory(indexOf(activeId), indexOf(overId));
      return;
    }

    const chart = definitions.find(({ id }) => id === activeId);
    if (!chart) return;
    if (overId.startsWith(DROP_PREFIX)) {
      const categoryId = overId.slice(DROP_PREFIX.length);
      if (chart.categoryId !== categoryId) handleMoveToCategory(chart, categoryId);
      return;
    }
    const target = definitions.find(({ id }) => id === overId);
    if (target) handleMoveTo(chart, target);
  };

  const chartItems = (chart: RangeDefinition): MenuItem[] => {
    const mates = chartsIn(chart.categoryId);
    const index = mates.indexOf(chart);
    const moveTo = (target: RangeDefinition) => {
      handleMoveTo(chart, target);
      focusSoon(chartMenu(chart.id));
    };
    return [
      { text: 'Rename', onSelect: () => setDialog({ kind: 'rename-chart', chart }) },
      { text: 'Move earlier', disabled: index === 0, onSelect: () => moveTo(mates[index - 1]) },
      { text: 'Move later', disabled: index === mates.length - 1, onSelect: () => moveTo(mates[index + 1]) },
      ...categories
        .filter(({ id }) => id !== chart.categoryId)
        .map(({ id, name }) => ({
          text: `Move to ${name}`,
          onSelect: () => {
            handleMoveToCategory(chart, id);
            focusSoon(chartMenu(chart.id));
          },
        })),
      { text: 'Delete', onSelect: () => setDialog({ kind: 'delete-chart', chart }) },
    ];
  };

  const categoryItems = (category: Category, index: number): MenuItem[] => [
    { text: 'New chart', onSelect: () => setDialog({ kind: 'new-chart', categoryId: category.id }) },
    { text: 'Rename', onSelect: () => setDialog({ kind: 'rename-category', category }) },
    { text: 'Move up', disabled: index === 0, onSelect: () => handleMoveCategory(index, index - 1) },
    { text: 'Move down', disabled: index === categories.length - 1, onSelect: () => handleMoveCategory(index, index + 1) },
    {
      text: 'Delete',
      onSelect: () => {
        if (chartsIn(category.id).length > 0) showToast('Move or delete its charts first', 'error');
        else setDialog({ kind: 'delete-category', category });
      },
    },
  ];

  const renderDialog = () => {
    const onClose = () => setDialog(null);
    const nameIn = (data: FormData) => String(data.get('name')).trim();

    switch (dialog?.kind) {
      case 'new-chart':
        return (
          <Dialog
            title="New chart"
            action="Add chart"
            onClose={onClose}
            onSubmit={(data) => {
              const name = nameIn(data);
              if (!name) return 'Give the chart a name.';
              handleCreateChart(name, String(data.get('category')));
            }}
          >
            <NameField maxLength={NAME_LIMIT} placeholder="UTG, 100 big blinds" />
            <label className="mt-4.5 block">
              <span className="block text-small text-quiet">Category</span>
              <select name="category" defaultValue={dialog.categoryId} className="mt-1 min-h-9 w-full rounded-lg bg-faint px-2.5">
                {categories.map(({ id, name }) => (
                  <option key={id} value={id} className="bg-white text-[#22261f]">
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </Dialog>
        );

      case 'rename-chart':
        return (
          <Dialog
            title="Rename chart"
            action="Save"
            onClose={onClose}
            onSubmit={(data) => {
              const name = nameIn(data);
              if (!name) return 'Give the chart a name.';
              if (name !== shownName(dialog.chart)) store.setRangeName(dialog.chart.id, name);
            }}
          >
            <NameField maxLength={NAME_LIMIT} defaultValue={shownName(dialog.chart)} />
          </Dialog>
        );

      case 'delete-chart':
        return (
          <Dialog
            title={`Delete ${shownName(dialog.chart)}?`}
            action="Delete"
            onClose={onClose}
            onSubmit={() => handleDeleteChart(dialog.chart)}
          >
            <p className="text-quiet">Every hand painted in it goes too. This can&apos;t be undone.</p>
          </Dialog>
        );

      case 'new-category':
        return (
          <Dialog
            title="New category"
            action="Add category"
            onClose={onClose}
            onSubmit={(data) => {
              const name = nameIn(data);
              if (!name) return 'Give the category a name.';
              store.createCategory(name);
              trackCategoryCreated({ category_name: name });
            }}
          >
            <NameField maxLength={NAME_LIMIT} placeholder="Cash games" />
          </Dialog>
        );

      case 'rename-category':
        return (
          <Dialog
            title="Rename category"
            action="Save"
            onClose={onClose}
            onSubmit={(data) => {
              const name = nameIn(data);
              if (!name) return 'Give the category a name.';
              if (name === dialog.category.name) return;
              store.updateCategory(dialog.category.id, name);
              trackCategoryRenamed({ old_name: dialog.category.name, new_name: name });
            }}
          >
            <NameField maxLength={NAME_LIMIT} defaultValue={dialog.category.name} />
          </Dialog>
        );

      case 'delete-category':
        return (
          <Dialog
            title={`Delete ${dialog.category.name}?`}
            action="Delete"
            onClose={onClose}
            onSubmit={() => {
              // The store refuses when the category still has charts.
              if (!store.deleteCategory(dialog.category.id)) return 'Move or delete its charts first';
              trackCategoryDeleted({ category_name: dialog.category.name, ranges_count: 0 });
            }}
          >
            <p className="text-quiet">This can&apos;t be undone.</p>
          </Dialog>
        );

      case 'settings':
        return <SettingsDialog onClose={onClose} />;
    }
  };

  const draggedChart = definitions.find(({ id }) => id === draggedId);
  const draggedCategory = categories.find(({ id }) => `${CATEGORY_PREFIX}${id}` === draggedId);

  return (
    <section
      id="deck"
      aria-labelledby="deck-title"
      className={cn('deck wrap', isStarter && 'untouched', isArranging && 'arranging', !hasHydrated && 'invisible')}
    >
      <div className="mb-14 grid grid-cols-[1fr_auto] items-center max-sm:mb-7">
        <h2 id="deck-title" className="text-heading font-medium leading-[1.3] tracking-[-.01em]">
          Your charts
        </h2>
        <div className="-mr-2.5 flex items-center gap-3">
          {isArranging ? (
            <Button variant="text" onClick={() => setIsArranging(false)}>
              Done
            </Button>
          ) : (
            <Button
              variant="text"
              disabled={categories.length === 0}
              onClick={() => setDialog({ kind: 'new-chart', categoryId: categories[0].id })}
            >
              New chart
            </Button>
          )}
          <Menu
            label="More for your charts"
            items={[
              { text: 'New category', onSelect: () => setDialog({ kind: 'new-category' }) },
              { text: 'Export JSON', onSelect: handleExport },
              { text: 'Import JSON', onSelect: () => fileRef.current?.click() },
              { text: 'Settings', onSelect: () => setDialog({ kind: 'settings' }) },
              { text: 'Rename, move or delete', isTouchOnly: true, onSelect: () => setIsArranging(true) },
            ]}
          />
        </div>
        {isStarter && (
          <p className="col-span-full mt-0.5 text-quiet">You start with 15 blank charts. Pick one and paint it.</p>
        )}
      </div>
      <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={handleImport} />

      <DndContext
        id="deck-drag"
        sensors={sensors}
        collisionDetection={findTarget}
        onDragStart={({ active }) => setDraggedId(String(active.id))}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={() => {
          setDraggedId(null);
          setTargetCategoryId(null);
        }}
      >
        <SortableContext
          items={categories.map(({ id }) => `${CATEGORY_PREFIX}${id}`)}
          strategy={verticalListSortingStrategy}
        >
          {categories.map((category, index) => {
            const charts = chartsIn(category.id);
            return (
              <DeckCategory
                key={category.id}
                name={category.name}
                sortableId={`${CATEGORY_PREFIX}${category.id}`}
                dropId={`${DROP_PREFIX}${category.id}`}
                chartIds={charts.map(({ id }) => id)}
                isDropTarget={targetCategoryId === category.id && draggedChart?.categoryId !== category.id}
                menu={categoryItems(category, index)}
              >
                {charts.map(chart => (
                  <ChartTile
                    key={chart.id}
                    id={chart.id}
                    name={shownName(chart)}
                    data={ranges[chart.id] ?? NO_DATA}
                    hasHandNames={hasHandNames}
                    menu={chartItems(chart)}
                  />
                ))}
              </DeckCategory>
            );
          })}
        </SortableContext>
        {categories.length === 0 && (
          <p data-deck-empty className="pb-14 text-quiet">
            No categories yet. Add one from the menu above.
          </p>
        )}

        <DragOverlay>
          {draggedChart && (
            <DraggedTile
              name={shownName(draggedChart)}
              data={ranges[draggedChart.id] ?? NO_DATA}
              hasHandNames={hasHandNames}
            />
          )}
          {draggedCategory && <p className="cursor-grabbing font-medium">{draggedCategory.name}</p>}
        </DragOverlay>
      </DndContext>

      {renderDialog()}
    </section>
  );
}
