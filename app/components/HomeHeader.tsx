'use client';

import type { MouseEvent } from 'react';
import { prefersReducedMotion } from '../lib/reducedMotion';
import { buttonLook } from './ui/Button';

function handleOpenDeck(e: MouseEvent) {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  document.getElementById('deck-title')?.focus({ preventScroll: true });
  document.getElementById('deck')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

export default function HomeHeader() {
  return (
    <header className="first-bar">
      <span className="font-medium">RangeDeck</span>
      <span className="first-only">
        <a href="#deck" onClick={handleOpenDeck} className={buttonLook('main')}>
          Open your charts
        </a>
      </span>
    </header>
  );
}
