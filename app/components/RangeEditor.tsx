'use client';

import { useState, useEffect, useEffectEvent, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Input } from '@heroui/react';
import { ArrowLeft, Pencil, Check, X, Undo2, Redo2 } from 'lucide-react';
import Button from './button';
import PokerGrid from './PokerGrid';
import LabelSidebar from './LabelSidebar';
import LabelModal from './LabelModal';
import PhoneLabels from './PhoneLabels';
import Footer from './Footer';
import { useRangesStore } from '../stores/rangesStore';
import type { Label } from '../types/range';
import { applyStroke, calculateTotalCombos, startStroke } from '../utils/pokerHands';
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

// Undo can reach a step from before a label was deleted. Its hands stay blank.
function withoutDeletedLabels(hands: HandsState, labels: Label[]): HandsState {
  return Object.fromEntries(Object.entries(hands).filter(([, labelId]) => labels.some(l => l.id === labelId)));
}

export default function RangeEditor({ rangeId }: RangeEditorProps) {
  const router = useRouter();
  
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

  const rangeData = ranges[rangeId] || { labels: [], hands: {}, customName: undefined };
  const rangeDef = (rangeDefinitions || []).find(r => r.id === rangeId);
  const defaultName = rangeDef?.name || rangeId;
  const rangeName = rangeData.customName || defaultName;

  const [activeLabelId, setActiveLabelId] = useState<string | null>(null);
  // The stroke under the finger. It's on screen while it lasts and goes to the store when it ends.
  const [stroke, setStroke] = useState<Stroke | null>(null);
  const strokeRef = useRef<Stroke | null>(null);
  const hands = stroke ? applyStroke(rangeData.hands, stroke) : rangeData.hands;
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLabel, setEditingLabel] = useState<Label | undefined>(undefined);
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState(rangeName);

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

      trackRedoUsed({
        range_name: rangeName,
        history_depth: newIndex,
      });
    }
  }, [historyIndex, history, rangeData.hands, rangeData.labels, rangeId, setHandLabel, rangeName]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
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

  const handCounts: { [labelId: string]: number } = {};
  const comboCounts: { [labelId: string]: number } = {};
  
  Object.entries(hands).forEach(([hand, labelId]) => {
    handCounts[labelId] = (handCounts[labelId] || 0) + 1;
    const combos = (hand.endsWith('s') ? 4 : hand.endsWith('o') ? 12 : 6);
    comboCounts[labelId] = (comboCounts[labelId] || 0) + combos;
  });

  const totalCombos = calculateTotalCombos(hands);
  const frequency = ((totalCombos / 1326) * 100).toFixed(1);

  const handleCreateLabel = () => {
    setEditingLabel(undefined);
    setIsModalOpen(true);
  };

  const handleEditLabel = (label: Label) => {
    setEditingLabel(label);
    setIsModalOpen(true);
  };

  const handleSaveLabel = (name: string, color: string) => {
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
    setIsModalOpen(false);
    setEditingLabel(undefined);
  };

  const handleDeleteLabel = (labelId: string) => {
    const label = rangeData.labels.find(l => l.id === labelId);
    const affectedHandsCount = Object.values(rangeData.hands).filter(id => id === labelId).length;

    deleteLabel(rangeId, labelId);
    if (activeLabelId === labelId) {
      setActiveLabelId(null);
    }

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

  const handleBack = () => {
    router.push('/');
  };

  const handleEditName = () => {
    setIsEditingName(true);
    setEditedName(rangeName);
  };

  const handleSaveName = () => {
    if (editedName.trim()) {
      const newName = editedName.trim();
      const oldName = rangeName;

      setRangeName(rangeId, newName);
      setIsEditingName(false);

      if (oldName !== newName) {
        const category = rangeDefinitions?.find(r => r.id === rangeId);
        trackRangeRenamed({
          old_name: oldName,
          new_name: newName,
          category: category?.name || 'Unknown',
        });
      }
    }
  };

  const handleCancelEditName = () => {
    setIsEditingName(false);
    setEditedName(rangeName);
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

  const handleSelectLabel = (labelId: string | null) => {
    setActiveLabelId(labelId);

    if (labelId) {
      const label = rangeData.labels.find(l => l.id === labelId);
      if (label) {
        trackLabelSelected({
          label_name: label.name,
          label_color: label.color,
          range_name: rangeName,
        });
      }
    }
  };

  if (!hasHydrated) {
    return (
      <div className="h-screen flex flex-col overflow-hidden bg-[#0c1220]">
        <header className="mx-3 mt-3 rounded-[14px] border border-blue-500/12 bg-[#111827]/80 backdrop-blur-xl shadow-[0_4px_20px_rgba(0,0,0,0.3),0_0_15px_rgba(59,130,246,0.04)] h-16 shrink-0 flex items-center justify-between px-6 z-10">
          <div className="flex items-center gap-6">
            <div className="w-24 h-9 bg-white/5 rounded-lg animate-pulse"></div>
            <div className="border-l border-white/8 pl-6">
              <div className="w-40 h-6 bg-white/5 rounded animate-pulse"></div>
            </div>
          </div>
        </header>
        <div className="flex flex-1 overflow-hidden">
          <aside className="max-md:hidden w-72 border-r border-blue-500/8 bg-[#0e1525] p-4 flex flex-col gap-4">
            <div className="h-10 bg-white/5 rounded-lg animate-pulse"></div>
            <div className="flex-1 flex flex-col gap-2">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-14 bg-white/5 rounded-lg animate-pulse"></div>
              ))}
            </div>
          </aside>
          <main className="flex-1 bg-[#080d18] flex flex-col items-center justify-center p-6">
            <div className="w-full max-w-[560px]">
              <div className="aspect-square w-full bg-white/3 rounded-lg animate-pulse"></div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen max-md:h-dvh flex flex-col overflow-hidden bg-[#0c1220]">
      <header className="mx-3 mt-3 rounded-[14px] border border-blue-500/12 bg-[#111827]/80 backdrop-blur-xl shadow-[0_4px_20px_rgba(0,0,0,0.3),0_0_15px_rgba(59,130,246,0.04)] h-16 shrink-0 flex items-center justify-between px-6 z-10">
        <div className="flex items-center gap-6">
          <Button variant="secondary" onClick={handleBack} className="font-bold">
            <ArrowLeft size={18} />
            <span className="hidden sm:inline">Dashboard</span>
          </Button>
          
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 border-l border-white/8 pl-6">
            {isEditingName ? (
              <div className="flex items-center gap-2">
                <Input
                  value={editedName}
                  onValueChange={setEditedName}
                  variant="underlined"
                  size="sm"
                  classNames={{
                    input: "text-lg font-bold",
                    inputWrapper: "max-w-[200px]"
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveName();
                    if (e.key === 'Escape') handleCancelEditName();
                  }}
                  autoFocus
                />
                <Button variant="primary" size="sm" iconOnly onClick={handleSaveName} aria-label="Save range name">
                  <Check size={16} aria-hidden="true" />
                </Button>
                <Button variant="ghost" size="sm" iconOnly onClick={handleCancelEditName} aria-label="Cancel editing">
                  <X size={16} aria-hidden="true" />
                </Button>
              </div>
            ) : (
              <button
                onClick={handleEditName}
                className="flex items-center gap-2 group cursor-pointer"
                aria-label="Edit range name"
              >
                <h1 className="text-white text-lg font-bold leading-tight tracking-tight hover:underline decoration-blue-500 underline-offset-4 decoration-2">
                  {rangeName}
                </h1>
                <Pencil size={14} className="text-[#90a7cb]" aria-hidden="true" />
              </button>
            )}
            
            <div className="flex items-center gap-1.5">
              <div className="size-2 rounded-full bg-emerald-500 animate-pulse"></div>
              <p className="text-[#90a7cb] text-xs font-medium">Auto-saved</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-2 text-[#90a7cb] text-sm">
            <span>Total Combos: <strong className="text-white font-mono-nums">{totalCombos}</strong></span>
            <span className="w-1 h-1 rounded-full bg-white/10"></span>
            <span>Freq: <strong className="text-white font-mono-nums">{frequency}%</strong></span>
          </div>
          
          <div className="h-6 w-px bg-white/8 hidden md:block" />
          
          <div className="flex items-center gap-1">
            <Button variant="secondary" size="sm" iconOnly disabled={!canUndo} onClick={handleUndo} aria-label="Undo (Ctrl+Z)">
              <Undo2 size={16} aria-hidden="true" />
            </Button>
            <Button variant="secondary" size="sm" iconOnly disabled={!canRedo} onClick={handleRedo} aria-label="Redo (Ctrl+Shift+Z)">
              <Redo2 size={16} aria-hidden="true" />
            </Button>
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <LabelSidebar
          labels={rangeData.labels}
          activeLabelId={activeLabelId}
          onSelectLabel={handleSelectLabel}
          onCreateLabel={handleCreateLabel}
          onEditLabel={handleEditLabel}
          onDeleteLabel={handleDeleteLabel}
          onMoveLabel={handleMoveLabel}
          handCounts={handCounts}
          comboCounts={comboCounts}
        />

        <main id="main-content" className="flex-1 min-w-0 overflow-y-auto bg-[#080d18] flex flex-col items-center p-4 md:px-6 md:py-0" tabIndex={-1}>
          {/* Where the grid would be cut, it shrinks instead. On a phone on its side that leaves room to scroll next to it. */}
          <div className="w-full max-w-[min(560px,max(320px,100dvh-16rem))] sm:max-w-[min(560px,max(420px,100dvh-16rem))] md:max-w-[min(560px,max(420px,100dvh-13rem))] my-auto flex flex-col gap-3">
            <PokerGrid
              labels={rangeData.labels}
              hands={hands}
              activeLabelId={activeLabelId}
              onPaint={handlePaint}
              onPaintEnd={handlePaintEnd}
            />

            <PhoneLabels
              labels={rangeData.labels}
              activeLabelId={activeLabelId}
              onSelectLabel={handleSelectLabel}
              onCreateLabel={handleCreateLabel}
              onEditLabel={handleEditLabel}
              onDeleteLabel={handleDeleteLabel}
              onMoveLabel={handleMoveLabel}
              comboCounts={comboCounts}
            />

              <div className="max-md:hidden w-full flex flex-wrap items-center justify-center gap-4 text-sm bg-[#111827]/50 p-3 rounded-lg border border-blue-500/8">
                {rangeData.labels.map(label => (
                  <div key={label.id} className="flex items-center gap-2">
                    <span 
                      className="w-3 h-3 rounded-full" 
                      style={{ backgroundColor: label.color }}
                    />
                    <span className="text-white font-medium">{label.name}</span>
                    <span className="text-[#90a7cb] text-xs font-mono-nums">({comboCounts[label.id] ?? 0})</span>
                  </div>
                ))}
              </div>
     

            <p className="w-full text-center text-xs text-[#90a7cb]">
              Click to paint, click same label to erase, drag for multiple cells
            </p>
          </div>
        </main>
      </div>

      {isModalOpen && (
        <LabelModal
          label={editingLabel}
          onSave={handleSaveLabel}
          onClose={() => {
            setIsModalOpen(false);
            setEditingLabel(undefined);
          }}
        />
      )}

      <Footer />
    </div>
  );
}
