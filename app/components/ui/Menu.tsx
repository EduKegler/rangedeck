'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, RefObject } from 'react';
import { Ellipsis } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Button } from './Button';

export interface MenuItem {
  text: string;
  onSelect: () => void;
  disabled?: boolean;
  /** Only on screens without a mouse. */
  isTouchOnly?: boolean;
}

interface MenuProps {
  label: string;
  items: MenuItem[];
  className?: string;
}

/** The "..." button and the list it opens. */
export function Menu({ label, items, className = 'size-10' }: MenuProps) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  const close = (giveFocusBack: boolean) => {
    setOpen(false);
    if (giveFocusBack) button.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <Button
        ref={button}
        variant="icon"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={className}
      >
        <Ellipsis aria-hidden="true" size={20} strokeWidth={0.8} fill="currentColor" />
      </Button>
      {open && <MenuList label={label} items={items} anchor={button} onClose={close} />}
    </>
  );
}

interface MenuListProps {
  label: string;
  items: MenuItem[];
  anchor: RefObject<HTMLButtonElement | null>;
  onClose: (giveFocusBack: boolean) => void;
}

function MenuList({ label, items, anchor, onClose }: MenuListProps) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const list = ref.current;
    const box = anchor.current?.getBoundingClientRect();
    if (!list || !box) return;
    const left = Math.min(window.innerWidth - list.offsetWidth - 8, box.right - list.offsetWidth);
    const top = Math.min(window.innerHeight - list.offsetHeight - 8, box.bottom + 4);
    list.style.left = `${Math.max(8, left)}px`;
    list.style.top = `${Math.max(8, top)}px`;
    list.querySelector<HTMLElement>('button:enabled')?.focus({ preventScroll: true });
  }, [anchor]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose(false);
    };
    const onResize = () => onClose(false);
    // The event of a scroll that ended before the menu opened still arrives here.
    const openedAt = window.scrollY;
    const onScroll = () => {
      if (window.scrollY !== openedAt) onClose(false);
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('scroll', onScroll);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [onClose]);

  const onKeyDown = (e: KeyboardEvent) => {
    // Without this, a key press here would also reach whatever the menu sits in.
    e.stopPropagation();
    if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      onClose(true);
      return;
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const enabled = [...ref.current!.querySelectorAll<HTMLElement>('button:enabled')].filter(
      button => button.offsetParent
    );
    const next = enabled.indexOf(document.activeElement as HTMLElement) + step;
    enabled[(next + enabled.length) % enabled.length].focus();
  };

  return (
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="fixed left-0 top-0 z-50 grid w-max max-h-[calc(100dvh-16px)] min-w-45 max-w-[calc(100vw-16px)] overflow-y-auto rounded-xl bg-pop p-1.5 text-body text-ink shadow-[0_0_0_1px_var(--faint),0_12px_32px_#0002]"
    >
      {items.map(({ text, onSelect, disabled, isTouchOnly }, i) => (
        <button
          key={i}
          type="button"
          role="menuitem"
          disabled={disabled}
          onClick={() => {
            onClose(true);
            onSelect();
          }}
          className={cn(
            'min-h-9.5 truncate rounded-lg px-3 text-left font-normal',
            isTouchOnly && '[@media(hover:hover)]:hidden',
            disabled ? 'cursor-default opacity-35' : 'hover:bg-faint focus-visible:bg-faint focus-visible:outline-0'
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
