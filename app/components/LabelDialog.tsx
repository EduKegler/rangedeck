'use client';

import type { CSSProperties } from 'react';
import { useColorMode } from '../hooks/useColorMode';
import type { Label } from '../types/range';
import { MORE_COLORS, PALETTE, freshColor, soften } from '../utils/colors';
import { Dialog, NameField } from './ui/Dialog';

interface LabelDialogProps {
  /** The label to edit. Without one, the dialog makes a new label. */
  label?: Label;
  labels: Label[];
  onSave: (name: string, color: string) => void;
  onClose: () => void;
}

const isIn = (colors: typeof PALETTE, value: string) => colors.some(color => color.value === value);

export default function LabelDialog({ label, labels, onSave, onClose }: LabelDialogProps) {
  const mode = useColorMode();
  const current = label?.color ?? freshColor(labels.map(({ color }) => color), mode);
  // A color from an imported file may not be in either list.
  const isKnown = isIn(PALETTE, current) || isIn(MORE_COLORS, current);
  const main = isKnown ? PALETTE : [{ name: 'Current', value: current }, ...PALETTE];

  const swatches = (colors: typeof PALETTE) => (
    <div className="mt-2.5 grid grid-cols-6 gap-2.5">
      {colors.map(({ name, value }) => (
        <label key={value} title={name} className="cursor-pointer">
          <input type="radio" name="color" value={value} defaultChecked={value === current} aria-label={name} className="peer sr-only" />
          <span
            className="block h-9 rounded-xl bg-(--fill) peer-checked:shadow-[0_0_0_2px_var(--pop),0_0_0_3.5px_var(--ink)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-5 peer-focus-visible:outline-ink"
            style={{ '--fill': soften(value, mode) } as CSSProperties}
          />
        </label>
      ))}
    </div>
  );

  return (
    <Dialog
      title={label ? 'Edit label' : 'New label'}
      action={label ? 'Save' : 'Add label'}
      onClose={onClose}
      onSubmit={(data) => {
        const name = String(data.get('name')).trim();
        if (!name) return 'Give the label a name.';
        onSave(name, String(data.get('color')));
      }}
    >
      <NameField maxLength={20} placeholder="For example, Raise" defaultValue={label?.name} />
      <fieldset className="relative mt-5.5 min-w-0">
        <legend className="text-small text-quiet">Color</legend>
        {swatches(main)}
        <details open={isIn(MORE_COLORS, current)} className="mt-3.5">
          <summary className="min-h-7 cursor-pointer rounded-md text-small text-quiet">More colors</summary>
          {swatches(MORE_COLORS)}
        </details>
      </fieldset>
    </Dialog>
  );
}
