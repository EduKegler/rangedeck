'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import { DEFAULT_SETTINGS, applySettings } from '../lib/settings';
import { useSettingsStore } from '../stores/settingsStore';
import { trackSettingsChanged } from '@/lib/analytics';
import { Button } from './ui/Button';
import { Dialog } from './ui/Dialog';

const CHART_SIZES = [
  { value: 280, text: 'Small' },
  { value: 340, text: 'Medium' },
  { value: 400, text: 'Large' },
  { value: 480, text: 'Extra large' },
];

const NAME_SIZES = [
  { value: 0, text: 'Off' },
  ...[10, 11, 12, 13, 14, 15, 16].map(value => ({ value, text: `${value}px` })),
];

export default function SettingsDialog({ onClose }: { onClose: () => void }) {
  const saved = useSettingsStore();
  const [cardSize, setCardSize] = useState(saved.cardSize);
  const [gridFontSize, setGridFontSize] = useState(saved.gridFontSize);
  const [labelInitials, setLabelInitials] = useState(saved.labelInitials);

  const handleSave = () => {
    if (saved.gridFontSize !== gridFontSize) {
      trackSettingsChanged({
        setting_name: 'grid_font_size',
        old_value: saved.gridFontSize,
        new_value: gridFontSize,
      });
    }
    if (saved.cardSize !== cardSize) {
      trackSettingsChanged({
        setting_name: 'card_size',
        old_value: saved.cardSize,
        new_value: cardSize,
      });
    }
    if (saved.labelInitials !== labelInitials) {
      trackSettingsChanged({
        setting_name: 'label_initials',
        old_value: Number(saved.labelInitials),
        new_value: Number(labelInitials),
      });
    }
    saved.setGridFontSize(gridFontSize);
    saved.setCardSize(cardSize);
    saved.setLabelInitials(labelInitials);
    applySettings({ gridFontSize, cardSize });
  };

  return (
    <Dialog title="Settings" action="Save" onSubmit={handleSave} onClose={onClose}>
      <Setting text="Chart size">
        <Select value={cardSize} options={CHART_SIZES} onChange={setCardSize} />
      </Setting>
      <Setting text="Hand names on charts">
        <Select value={gridFontSize} options={NAME_SIZES} onChange={setGridFontSize} />
      </Setting>
      <Setting text="Label initials on painted hands">
        <input
          type="checkbox"
          role="switch"
          checked={labelInitials}
          onChange={(e) => setLabelInitials(e.target.checked)}
          className="relative h-6.5 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-quiet after:absolute after:left-[3px] after:top-[3px] after:size-5 after:rounded-full after:bg-pop after:transition-transform checked:bg-accent checked:after:translate-x-4.5 motion-reduce:after:transition-none"
        />
      </Setting>
      <Button
        variant="text"
        onClick={() => {
          setCardSize(DEFAULT_SETTINGS.cardSize);
          setGridFontSize(DEFAULT_SETTINGS.gridFontSize);
          setLabelInitials(DEFAULT_SETTINGS.labelInitials);
        }}
      >
        Reset to default
      </Button>
    </Dialog>
  );
}

function Setting({ text, children }: { text: string; children: ReactNode }) {
  return (
    <label className="flex min-h-12 items-center justify-between gap-4">
      <span>{text}</span>
      {children}
    </label>
  );
}

interface SelectProps {
  value: number;
  options: { value: number; text: string }[];
  onChange: (value: number) => void;
}

function Select({ value, options, onChange }: SelectProps) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="min-h-9 min-w-32 rounded-lg bg-faint px-2.5"
    >
      {options.map(option => (
        <option key={option.value} value={option.value} className="bg-white text-[#22261f]">
          {option.text}
        </option>
      ))}
    </select>
  );
}
