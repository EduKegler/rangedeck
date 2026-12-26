'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useToastStore } from '../stores/toastStore';
import type { Label } from '../types/range';
import Button from './button';
import ConfirmModal from './ConfirmModal';

interface PhoneLabelsProps {
  labels: Label[];
  activeLabelId: string | null;
  onSelectLabel: (labelId: string) => void;
  onCreateLabel: () => void;
  onEditLabel: (label: Label) => void;
  onDeleteLabel: (labelId: string) => void;
  onMoveLabel: (labelId: string, direction: 'up' | 'down') => void;
  comboCounts: { [labelId: string]: number };
}

/** Labels on narrow screens, where LabelSidebar is hidden: a row to pick from and a list to change them. */
export default function PhoneLabels(props: PhoneLabelsProps) {
  const { labels, activeLabelId, onSelectLabel, comboCounts } = props;
  const [isListOpen, setIsListOpen] = useState(false);
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const button = activeRef.current;
    const row = button?.parentElement;
    if (!button || !row) return;
    // Not scrollIntoView, which would also scroll the page past the grid.
    const { left, right } = button.getBoundingClientRect();
    const visible = row.getBoundingClientRect();
    if (left < visible.left) row.scrollLeft += left - visible.left;
    else if (right > visible.right) row.scrollLeft += right - visible.right;
  }, [activeLabelId]);

  return (
    <>
      <div className="md:hidden w-full flex items-center gap-2">
        <div role="group" aria-label="Paint with" className="flex-1 min-w-0 flex gap-2 overflow-x-auto scrollbar-hide">
          {labels.map(label => {
            const isActive = label.id === activeLabelId;
            return (
              <button
                key={label.id}
                ref={isActive ? activeRef : undefined}
                aria-pressed={isActive}
                onClick={() => onSelectLabel(label.id)}
                className={`h-11 shrink-0 flex items-center gap-2 px-3 rounded-lg border text-sm transition-colors focus-visible:-outline-offset-2 ${
                  isActive ? 'bg-blue-500/15 border-blue-500/60' : 'bg-[#111827]/50 border-white/8'
                }`}
              >
                <span className="size-3 rounded-full shrink-0" style={{ backgroundColor: label.color }} />
                <span className="text-white font-medium whitespace-nowrap">{label.name}</span>
                <span className="text-[#90a7cb] text-xs font-mono-nums">({comboCounts[label.id] ?? 0})</span>
              </button>
            );
          })}
        </div>
        <Button variant="secondary" size="lg" className="shrink-0" aria-haspopup="dialog" onClick={() => setIsListOpen(true)}>
          Labels
        </Button>
      </div>

      {isListOpen && <LabelList {...props} onClose={() => setIsListOpen(false)} />}
    </>
  );
}

function LabelList({
  labels,
  activeLabelId,
  onSelectLabel,
  onCreateLabel,
  onEditLabel,
  onDeleteLabel,
  onMoveLabel,
  onClose,
}: PhoneLabelsProps & { onClose: () => void }) {
  const [deletingLabel, setDeletingLabel] = useState<Label | null>(null);
  const showToast = useToastStore((state) => state.showToast);
  const modalRef = useFocusTrap(true);

  const handleConfirmDelete = () => {
    if (!deletingLabel) return;
    onDeleteLabel(deletingLabel.id);
    showToast(`Label "${deletingLabel.name}" deleted`, 'success');
    setDeletingLabel(null);
    // The button that opened the question is gone with its label.
    modalRef.current?.querySelector('button')?.focus();
  };

  return (
    <>
      <div className="fixed inset-0 z-50 overflow-y-auto" onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
        <div className="fixed inset-0 bg-[#0b1019]/60 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
        <div className="relative z-10 p-4 pointer-events-none">
          <div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="labels-modal-title"
            className="pointer-events-auto w-full max-w-[480px] mx-auto bg-[#111827] border border-white/8 rounded-2xl shadow-[0_8px_40px_rgba(0,0,0,0.5),0_0_20px_rgba(59,130,246,0.05)] overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/6">
              <h2 id="labels-modal-title" className="text-xl font-bold text-white tracking-tight">Labels</h2>
              <Button variant="ghost" size="lg" iconOnly className="rounded-full" onClick={onClose} aria-label="Close dialog">
                <X size={24} aria-hidden="true" />
              </Button>
            </div>

            <ul className="p-2 flex flex-col gap-1">
              {labels.map((label, index) => (
                <li
                  key={label.id}
                  className={`flex items-center rounded-lg border ${
                    label.id === activeLabelId ? 'bg-blue-500/15 border-blue-500/60' : 'border-transparent'
                  }`}
                >
                  <button
                    aria-pressed={label.id === activeLabelId}
                    onClick={() => onSelectLabel(label.id)}
                    className="flex-1 min-w-0 h-12 flex items-center gap-3 pl-3 text-left"
                  >
                    <span className="size-4 rounded-full shrink-0" style={{ backgroundColor: label.color }} />
                    <span className="text-white text-sm font-medium truncate">{label.name}</span>
                  </button>
                  <Button iconOnly size="lg" className="max-w-9" disabled={index === 0} onClick={() => onMoveLabel(label.id, 'up')} aria-label={`Move ${label.name} up`}>
                    <ChevronUp size={18} aria-hidden="true" />
                  </Button>
                  <Button iconOnly size="lg" className="max-w-9" disabled={index === labels.length - 1} onClick={() => onMoveLabel(label.id, 'down')} aria-label={`Move ${label.name} down`}>
                    <ChevronDown size={18} aria-hidden="true" />
                  </Button>
                  <Button iconOnly size="lg" className="max-w-9" onClick={() => onEditLabel(label)} aria-label={`Edit ${label.name} label`}>
                    <Pencil size={16} aria-hidden="true" />
                  </Button>
                  <Button iconOnly size="lg" className="max-w-9" disabled={labels.length === 1} onClick={() => setDeletingLabel(label)} aria-label={labels.length === 1 ? 'Cannot delete last label' : `Delete ${label.name} label`}>
                    <Trash2 size={16} aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>

            <div className="px-4 py-3 bg-[#0c1220] border-t border-white/6 flex justify-between gap-3">
              <Button variant="secondary" size="lg" disabled={labels.length >= 6} onClick={() => { onClose(); onCreateLabel(); }}>
                <Plus size={18} aria-hidden="true" />
                {labels.length >= 6 ? 'Max 6 Labels' : 'New Label'}
              </Button>
              <Button variant="primary" size="lg" onClick={onClose}>Done</Button>
            </div>
          </div>
        </div>
      </div>

      {deletingLabel && (
        <ConfirmModal
          title="Delete Label"
          message={`Delete the ${deletingLabel.name} label? Hands painted with it go back to blank.`}
          confirmLabel="Delete"
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeletingLabel(null)}
        />
      )}
    </>
  );
}
