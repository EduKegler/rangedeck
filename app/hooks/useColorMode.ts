'use client';

import { useSyncExternalStore } from 'react';
import type { ColorMode } from '../utils/colors';

const DARK = '(prefers-color-scheme: dark)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(DARK);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** For colors that have to be calculated. Everything else follows the system in CSS. */
export function useColorMode(): ColorMode {
  return useSyncExternalStore(
    subscribe,
    () => (window.matchMedia(DARK).matches ? 'dark' : 'light'),
    () => 'light'
  );
}
