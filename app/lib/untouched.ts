import type { Category, RangeDefinition, RangesState } from '../types/range';

export const RANGES_STORAGE_KEY = 'rangedeck-ranges';

export interface StarterDeck {
  categories: Category[];
  rangeDefinitions: RangeDefinition[];
}

/**
 * Is this still the deck the app starts with? The app saves that deck on the first visit, so
 * having saved data doesn't mean having work. Same question as isUntouched in public/move/data.js,
 * and tests/untouched.test.mjs keeps the two in agreement.
 *
 * It takes everything it needs as arguments because it also runs as text, in returningScript below.
 */
export function isUntouched(state: RangesState, starter: StarterDeck): boolean {
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  return (
    same(state.categories || starter.categories, starter.categories) &&
    same(state.rangeDefinitions || starter.rangeDefinitions, starter.rangeDefinitions) &&
    Object.values(state.ranges).every(range => {
      const label = range.labels[0];
      return (
        !range.customName &&
        Object.keys(range.hands).length === 0 &&
        range.labels.length < 2 &&
        (!label || (label.name === 'Example' && label.color === '#ef4444'))
      );
    })
  );
}

// Runs in the browser as text, so it can't use anything from outside.
function markReturning(isUntouchedDeck: typeof isUntouched, key: string, starter: StarterDeck) {
  try {
    const { state } = JSON.parse(localStorage.getItem(key) || '');
    if (!isUntouchedDeck(state, starter)) document.documentElement.setAttribute('data-returning', '');
  } catch {
    // Nothing saved, or nothing that can be read: it's a first visit.
  }
}

/**
 * A script for the top of the home page. It runs before the first paint and marks <html> when the
 * person has charts of their own, so the first screen never flashes. The HTML is the same for everyone.
 */
export function returningScript(starter: StarterDeck): string {
  return `(${markReturning})(${isUntouched},${JSON.stringify(RANGES_STORAGE_KEY)},${JSON.stringify(starter)})`;
}
