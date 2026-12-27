'use client';

import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from './Button';

interface DialogProps {
  title: string;
  action: string;
  cancel?: boolean;
  /** Return a message to keep the dialog open and show it. */
  onSubmit?: (data: FormData) => string | void;
  onClose: () => void;
  children?: ReactNode;
}

/** The browser's own dialog: it traps the focus, closes on Escape and gives the focus back. */
export function Dialog({ title, action, cancel = true, onSubmit, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [error, setError] = useState('');

  // Not useEffect: by its cleanup the dialog has left the page, and closing it can't give the focus back.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // The browser fires this a moment after close(), when the dialog may already be open again.
      onClose={(e) => !e.currentTarget.open && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      // On a phone, a dialog with a text field stays at the top, clear of the keyboard.
      className="m-auto w-[min(400px,calc(100vw-32px))] rounded-[18px] bg-pop text-ink shadow-[0_24px_70px_#0003] backdrop:bg-[#1a1b1966] max-sm:has-[input[type=text]]:mt-4"
    >
      <form
        className="p-7"
        onSubmit={(e) => {
          e.preventDefault();
          const problem = onSubmit?.(new FormData(e.currentTarget));
          if (problem) setError(problem);
          else onClose();
        }}
      >
        <h2 id={titleId} className="mb-4 text-heading font-medium leading-[1.3] tracking-[-.01em] wrap-anywhere">
          {title}
        </h2>
        {children}
        <p role="alert" className="min-h-6 text-small">
          {error}
        </p>
        <div className="mt-2 flex items-center justify-end gap-5">
          {cancel && (
            <Button variant="text" onClick={onClose}>
              Cancel
            </Button>
          )}
          <Button variant="main" type="submit">
            {action}
          </Button>
        </div>
      </form>
    </dialog>
  );
}

interface NameFieldProps {
  maxLength: number;
  placeholder?: string;
  defaultValue?: string;
}

/** The dialog's first field, so it gets the focus. Renaming starts with the old name selected. */
export function NameField({ defaultValue = '', ...props }: NameFieldProps) {
  return (
    <label className="block">
      <span className="block text-small text-quiet">Name</span>
      <input
        type="text"
        name="name"
        autoComplete="off"
        defaultValue={defaultValue}
        onFocus={(e) => e.currentTarget.select()}
        className="min-h-11 w-full rounded-none text-body shadow-[0_1px_0_var(--quiet)] outline-0 placeholder:text-quiet placeholder:opacity-100 focus:shadow-[0_2px_0_var(--ink)]"
        {...props}
      />
    </label>
  );
}
