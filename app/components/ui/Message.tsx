'use client';

import { useEffect } from 'react';
import { useToastStore } from '../../stores/toastStore';
import { cn } from '../../lib/cn';

/** One line at the bottom of the page. A new message takes the place of the last one. */
export function Message() {
  const toasts = useToastStore((state) => state.toasts);
  const removeToast = useToastStore((state) => state.removeToast);
  const latest = toasts.at(-1);

  useEffect(() => {
    if (!latest) return;
    const timer = setTimeout(() => toasts.forEach(({ id }) => removeToast(id)), 3200);
    return () => clearTimeout(timer);
  }, [latest, toasts, removeToast]);

  return (
    <p
      role="status"
      className={cn(
        'pointer-events-none fixed bottom-7 left-1/2 z-50 w-max max-w-[90vw] -translate-x-1/2 rounded-[10px] bg-ink px-4 py-[9px] text-small text-paper wrap-anywhere',
        !latest && 'sr-only'
      )}
    >
      {latest?.message}
    </p>
  );
}
