'use client';

import { useState, useEffect, useEffectEvent, useRef, useCallback } from 'react';
import Link from 'next/link';
import { Undo2, Redo2 } from 'lucide-react';
import PokerGrid from './PokerGrid';
import LabelDialog from './LabelDialog';
import LabelPicker from './LabelPicker';
import { Button, buttonLook } from './ui/Button';
import { Dialog } from './ui/Dialog';
import { cn } from '../lib/cn';
import { setLastChart } from '../lib/lastChart';
import { useRangesStore } from '../stores/rangesStore';
import { useSettingsStore } from '../stores/settingsStore';
import type { Label } from '../types/range';
import { initialsOf } from '../utils/initials';
import { ALL_COMBOS, applyStroke, calculateTotalCombos, combosByLabel, startStroke } from '../utils/pokerHands';
import type { Stroke } from '../utils/pokerHands';
import {
  trackRangeEdited,
  trackHandsPainted,
  trackHandsErased,
  trackUndoUsed,
  trackRedoUsed,
  trackRangeRenamed,
  trackEditorSessionStart,
  trackEditorSessionEnd,
  trackLabelCreated,
  trackLabelEdited,
  trackLabelSelected,
  trackLabelDeleted,
  trackLabelReordered,
  trackKeyboardShortcutUsed,
} from '@/lib/analytics';

interface RangeEditorProps {
  rangeId: string;
}

type HandsState = { [hand: string]: string };

type LabelDialogState = { kind: 'label'; label?: Label } | { kind: 'delete'; label: Label };

const NO_HANDS: HandsState = {};
const MAX_LABELS = 6;

// Undo can reach a step from before a label was deleted. Its hands stay blank.
function withoutDeletedLabels(hands: HandsState, labels: Label[]): HandsState {
  return Object.fromEntries(Object.entries(hands).filter(([, labelId]) => labels.some(l => l.id === labelId)));
}

export default function RangeEditor({ rangeId }: RangeEditorProps) {
  const hasHydrated = useRangesStore((state) => state._hasHydrated);
  const ranges = useRangesStore((state) => state.ranges);
  const rangeDefinitions = useRangesStore((state) => state.rangeDefinitions);
  const ensureRangeHasLabel = useRangesStore((state) => state.ensureRangeHasLabel);
  const createLabel = useRangesStore((state) => state.createLabel);
  const updateLabel = useRangesStore((state) => state.updateLabel);
  const deleteLabel = useRangesStore((state) => state.deleteLabel);
  const setHandLabel = useRangesStore((state) => state.setHandLabel);
  const setMultipleHandLabels = useRangesStore((state) => state.setMultipleHandLabels);
  const setRangeName = useRangesStore((state) => state.setRangeName);
  const reorderLabel = useRangesStore((state) => state.reorderLabel);

  const labelInitials = useSettingsStore((state) => state.labelInitials);

  const rangeData = ranges[rangeId] || { labels: [], hands: {}, customName: undefined };
  const rangeDef = (rangeDefinitions || []).find(r => r.id === rangeId);
  const defaultName = rangeDef?.name || rangeId;
  const rangeName = rangeData.customName || defaultName;

  const [activeLabelId, setActiveLabelId] = useState<string | null>(null);
  // The stroke under the finger. It's on screen while it lasts and goes to the store when it ends.
  const [stroke, setStroke] = useState<Stroke | null>(null);
  const strokeRef = useRef<Stroke | null>(null);
  const hands = stroke ? applyStroke(rangeData.hands, stroke) : rangeData.hands;
  const [dialog, setDialog] = useState<LabelDialogState | null>(null);
  // On a phone the labels are changed in a dialog of their own.
  const [isListOpen, setIsListOpen] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const isEditingRef = useRef(false);
  const nameRef = useRef<HTMLButtonElement>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const [changeCount, setChangeCount] = useState(0);
  const [isSaved, setIsSaved] = useState(false);

  const [history, setHistory] = useState<HandsState[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const hasInitialized = useRef(false);

  useEffect(() => {
    if (hasHydrated && !hasInitialized.current) {
      hasInitialized.current = true;
      setHistory([{ ...rangeData.hands }]);
      setHistoryIndex(0);
    }
  }, [hasHydrated, rangeData.hands]);

  useEffect(() => setLastChart(rangeId), [rangeId]);

  useEffect(() => {
    if (!hasHydrated) return;

    const sessionStartTime = Date.now();

    trackRangeEdited({
      range_id: rangeId,
      range_name: rangeName,
      hand_count: calculateTotalCombos(rangeData.hands),
    });

    trackEditorSessionStart({
      range_name: rangeName,
      label_count: rangeData.labels.length,
      hands_painted_count: Object.keys(rangeData.hands).length,
    });

    return () => {
      const timeSpentSeconds = Math.floor((Date.now() - sessionStartTime) / 1000);
      trackEditorSessionEnd({
        range_name: rangeName,
        time_spent_seconds: timeSpentSeconds,
        changes_made: historyIndex,
      });
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasHydrated, rangeId]);

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  const handleUndo = useCallback(() => {
    if (historyIndex > 0 && !strokeRef.current) {
      const newIndex = historyIndex - 1;
      const previousState = withoutDeletedLabels(history[newIndex], rangeData.labels);

      const currentHands = rangeData.hands;
      const handsToRemove = Object.keys(currentHands).filter(h => !previousState[h]);
      const handsToAdd = Object.entries(previousState);

      for (const hand of handsToRemove) {
        setHandLabel(rangeId, hand, null);
      }
      
      for (const [hand, labelId] of handsToAdd) {
        if (currentHands[hand] !== labelId) {
          setHandLabel(rangeId, hand, labelId);
        }
      }

      setHistoryIndex(newIndex);
      setChangeCount(count => count + 1);

      trackUndoUsed({
        range_name: rangeName,
        history_depth: newIndex,
      });
    }
  }, [historyIndex, history, rangeData.hands, rangeData.labels, rangeId, setHandLabel, rangeName]);

  const handleRedo = useCallback(() => {
    if (historyIndex < history.length - 1 && !strokeRef.current) {
      const newIndex = historyIndex + 1;
      const nextState = withoutDeletedLabels(history[newIndex], rangeData.labels);

      const currentHands = rangeData.hands;
      const handsToRemove = Object.keys(currentHands).filter(h => !nextState[h]);
      const handsToAdd = Object.entries(nextState);

      for (const hand of handsToRemove) {
        setHandLabel(rangeId, hand, null);
      }

      for (const [hand, labelId] of handsToAdd) {
        if (currentHands[hand] !== labelId) {
          setHandLabel(rangeId, hand, labelId);
        }
      }

      setHistoryIndex(newIndex);
      setChangeCount(count => count + 1);

      trackRedoUsed({
        range_name: rangeName,
        history_depth: newIndex,
      });
    }
  }, [historyIndex, history, rangeData.hands, rangeData.labels, rangeId, setHandLabel, rangeName]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // In a text field these keys belong to the text, and behind a dialog the grid can't be seen.
      if ((e.target as Element).closest?.('input, dialog')) return;
      if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
          trackKeyboardShortcutUsed({
            shortcut_name: 'redo',
            context: 'range_editor',
          });
        } else {
          handleUndo();
          trackKeyboardShortcutUsed({
            shortcut_name: 'undo',
            context: 'range_editor',
          });
        }
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'y') {
        e.preventDefault();
        handleRedo();
        trackKeyboardShortcutUsed({
          shortcut_name: 'redo',
          context: 'range_editor',
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo, handleRedo]);

  useEffect(() => {
    if (hasHydrated) {
      ensureRangeHasLabel(rangeId);
    }
  }, [hasHydrated, rangeId, ensureRangeHasLabel]);

  useEffect(() => {
    if (rangeData.labels.length > 0) {
      const selectedLabelExists = activeLabelId && rangeData.labels.some(l => l.id === activeLabelId);
      if (!activeLabelId || !selectedLabelExists) {
        setActiveLabelId(rangeData.labels[0].id);
      }
    }
  }, [rangeData.labels, activeLabelId]);

  useEffect(() => {
    if (changeCount === 0) return;
    setIsSaved(true);
    const timer = setTimeout(() => setIsSaved(false), 1600);
    return () => clearTimeout(timer);
  }, [changeCount]);

  const shownHands = hasHydrated ? hands : NO_HANDS;
  const totalCombos = calculateTotalCombos(shownHands);
  const frequency = ((totalCombos / ALL_COMBOS) * 100).toFixed(1);
  const pointedLabel = pointed ? rangeData.labels.find(l => l.id === shownHands[pointed]) : undefined;

  const handleSaveLabel = (name: string, color: string, editingLabel?: Label) => {
    if (editingLabel) {
      const nameChanged = editingLabel.name !== name;
      const colorChanged = editingLabel.color !== color;
      const changedField = nameChanged && colorChanged ? 'both' : nameChanged ? 'name' : 'color';

      updateLabel(rangeId, editingLabel.id, name, color);

      trackLabelEdited({
        label_name: name,
        changed_field: changedField,
        range_name: rangeName,
      });
    } else {
      const newLabelId = createLabel(rangeId, name, color);
      setActiveLabelId(newLabelId);

      trackLabelCreated({
        label_name: name,
        label_color: color,
        range_name: rangeName,
      });
    }
  };

  const handleDeleteLabel = (labelId: string) => {
    const label = rangeData.labels.find(l => l.id === labelId);
    const affectedHandsCount = Object.values(rangeData.hands).filter(id => id === labelId).length;

    deleteLabel(rangeId, labelId);
    if (activeLabelId === labelId) {
      setActiveLabelId(null);
    }
    // The menu that opened the question is gone with its label.
    requestAnimationFrame(() => {
      const radios = document.querySelectorAll<HTMLElement>('[role=radio][aria-checked=true]');
      [...radios].findLast(radio => radio.offsetParent)?.focus();
    });

    if (label) {
      trackLabelDeleted({
        label_name: label.name,
        affected_hands_count: affectedHandsCount,
      });
    }
  };

  const handlePaint = (path: string[]) => {
    const current = strokeRef.current;
    if (!current && !activeLabelId) return;
    const next = current
      ? { ...current, path: [...current.path, ...path] }
      // From the store, because a stroke can start in the same event that ended the last one.
      : startStroke(useRangesStore.getState().ranges[rangeId].hands, activeLabelId!, path);
    strokeRef.current = next;
    setStroke(next);
  };

  const handlePaintEnd = (cancelled = false) => {
    const finished = strokeRef.current;
    if (!finished) return;
    strokeRef.current = null;
    setStroke(null);

    // The first touch of a pinch isn't paint.
    if (cancelled && finished.path.length === 1) return;

    const { labelId, erase, path } = finished;
    const label = rangeData.labels.find(l => l.id === labelId);
    const changed = [...new Set(path)].filter(hand => rangeData.hands[hand] !== (erase ? undefined : labelId));
    if (!label || changed.length === 0) return;

    setMultipleHandLabels(rangeId, changed, erase ? null : labelId);
    setHistory([...history.slice(0, historyIndex + 1), applyStroke(rangeData.hands, finished)].slice(-50));
    setHistoryIndex(Math.min(historyIndex + 1, 49));
    setChangeCount(count => count + 1);

    if (erase) {
      trackHandsErased({ hands_count: changed.length });
    } else {
      trackHandsPainted({
        label_name: label.name,
        label_color: label.color,
        hands_count: changed.length,
        action_type: changed.length > 1 ? 'drag' : 'single',
      });
    }
  };

  // Leaving with the stroke still going keeps what's painted so far.
  const saveStroke = useEffectEvent(() => handlePaintEnd());
  useEffect(() => {
    const save = () => saveStroke();
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('pagehide', save);
      save();
    };
  }, []);

  /** An empty name keeps the old one. */
  const handleRename = (value: string, giveFocusBack = false) => {
    const newName = value.trim();
    // Removing the field from the page fires its blur, which would land here again.
    if (!isEditingRef.current) return;
    isEditingRef.current = false;
    setIsEditingName(false);
    if (giveFocusBack) requestAnimationFrame(() => nameRef.current?.focus());
    if (!newName || newName === rangeName) return;

    setRangeName(rangeId, newName);
    trackRangeRenamed({
      old_name: rangeName,
      new_name: newName,
      category: rangeDef?.name || 'Unknown',
    });
  };

  const handleMoveLabel = (labelId: string, direction: 'up' | 'down') => {
    const label = rangeData.labels.find(l => l.id === labelId);
    const currentIndex = rangeData.labels.findIndex(l => l.id === labelId);
    const newPosition = direction === 'up' ? currentIndex - 1 : currentIndex + 1;

    reorderLabel(rangeId, labelId, direction);

    if (label) {
      trackLabelReordered({
        direction,
        new_position: newPosition,
        label_name: label.name,
      });
    }
  };

  const handleSelectLabel = (labelId: string) => {
    setActiveLabelId(labelId);

    const label = rangeData.labels.find(l => l.id === labelId);
    if (label) {
      trackLabelSelected({
        label_name: label.name,
        label_color: label.color,
        range_name: rangeName,
      });
    }
  };

  const marks = labelInitials ? initialsOf(rangeData.labels) : undefined;

  const picker = {
    labels: rangeData.labels,
    marks,
    activeLabelId,
    comboCounts: combosByLabel(shownHands),
    onSelect: handleSelectLabel,
    onEdit: (label: Label) => setDialog({ kind: 'label', label }),
    onDelete: (label: Label) => setDialog({ kind: 'delete', label }),
    onMove: handleMoveLabel,
  };

  return (
    <div className="editor flex min-h-dvh flex-col">
      <header className="flex h-24 shrink-0 items-center justify-between px-12 max-sm:h-15 max-sm:px-5">
        <Link href="/" scroll={false} className={buttonLook('text')}>
          <span aria-hidden="true" className="font-[system-ui]">&larr;&nbsp;</span>Your charts
        </Link>
        <div className="-mr-2.5 flex items-center gap-1">
          <span
            role="status"
            className={cn('mr-3 text-small text-quiet transition-opacity duration-400 max-sm:mr-1', !isSaved && 'opacity-0')}
          >
            {isSaved && 'Saved'}
          </span>
          <Button variant="icon" aria-label="Undo" disabled={!canUndo} onClick={handleUndo} className="size-10 disabled:invisible">
            <Undo2 aria-hidden="true" size={20} strokeWidth={1.6} />
          </Button>
          <Button variant="icon" aria-label="Redo" disabled={!canRedo} onClick={handleRedo} className="size-10 disabled:invisible">
            <Redo2 aria-hidden="true" size={20} strokeWidth={1.6} />
          </Button>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="stage outline-0">
        <div className="stage-head">
          <h1 className="-ml-0.5 text-title font-medium leading-[1.2] tracking-[-.022em]">
            {!hasHydrated ? (
              // The name is saved in the browser, so the server can't know it.
              <>&nbsp;</>
            ) : isEditingName ? (
              <input
                aria-label="Chart name"
                defaultValue={rangeName}
                maxLength={40}
                autoComplete="off"
                autoFocus
                onFocus={(e) => e.currentTarget.select()}
                onBlur={(e) => handleRename(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleRename(e.currentTarget.value, true);
                  if (e.key === 'Escape') handleRename('', true);
                }}
                className="w-full rounded-none font-medium tracking-[inherit] shadow-[0_1px_0_var(--ink)] outline-0"
              />
            ) : (
              <button
                ref={nameRef}
                type="button"
                title="Rename"
                onClick={() => {
                  isEditingRef.current = true;
                  setIsEditingName(true);
                }}
                className="max-w-full rounded-lg text-left font-medium tracking-[inherit] wrap-anywhere hover:text-quiet"
              >
                {rangeName}
              </button>
            )}
          </h1>
        </div>

        <p className="stage-count">
          <span className="text-heading font-medium leading-[1.3] max-sm:leading-[30px]">{frequency}%</span>
          <span className="combos text-small text-quiet">{totalCombos.toLocaleString('en-US')} combos</span>
          <span aria-hidden="true" className="at min-h-[21px] truncate text-small">
            {/* The space keeps the line's height, or the grid moves when a hand shows up here. */}
            {pointed ? `${pointed}, ${pointedLabel?.name ?? 'not painted'}` : '\u00a0'}
          </span>
        </p>

        <div className="stage-board">
          <PokerGrid
            name={hasHydrated ? rangeName : defaultName}
            labels={rangeData.labels}
            hands={shownHands}
            activeLabelId={activeLabelId}
            marks={marks}
            onPaint={handlePaint}
            onPaintEnd={handlePaintEnd}
            onPoint={setPointed}
          />
        </div>

        <div className="stage-side">
          {hasHydrated && (
            <>
              <div className="-ml-2.5 w-full max-w-[250px] max-sm:hidden">
                <LabelPicker {...picker} />
                <NewLabelButton count={rangeData.labels.length} onClick={() => setDialog({ kind: 'label' })} className="ml-2.5 mt-1" />
              </div>
              <div className="-ml-2.5 flex w-[calc(100%+10px)] items-center gap-3 sm:hidden">
                <LabelPicker {...picker} isRow />
                <Button variant="text" aria-haspopup="dialog" onClick={() => setIsListOpen(true)}>
                  Labels
                </Button>
              </div>
            </>
          )}
        </div>
      </main>

      <p role="status" className="sr-only">
        {changeCount > 0 && `${totalCombos.toLocaleString('en-US')} of 1,326 combos, ${frequency} percent`}
      </p>

      {isListOpen && (
        <Dialog title="Labels" action="Done" cancel={false} onClose={() => setIsListOpen(false)}>
          <div className="-mx-2.5">
            <LabelPicker {...picker} />
          </div>
          <NewLabelButton count={rangeData.labels.length} onClick={() => setDialog({ kind: 'label' })} />
        </Dialog>
      )}

      {dialog?.kind === 'label' && (
        <LabelDialog
          label={dialog.label}
          labels={rangeData.labels}
          onSave={(name, color) => handleSaveLabel(name, color, dialog.label)}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.kind === 'delete' && (
        <Dialog
          title={`Delete the ${dialog.label.name} label?`}
          action="Delete"
          onSubmit={() => handleDeleteLabel(dialog.label.id)}
          onClose={() => setDialog(null)}
        >
          <p className="text-quiet">Hands painted with it go back to blank.</p>
        </Dialog>
      )}
    </div>
  );
}

function NewLabelButton({ count, onClick, className }: { count: number; onClick: () => void; className?: string }) {
  const isFull = count >= MAX_LABELS;
  return (
    <Button variant="text" disabled={isFull} onClick={onClick} className={cn('min-h-10', className)}>
      {isFull ? 'Six labels is the limit' : 'New label'}
    </Button>
  );
}
