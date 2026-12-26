import type { Category, RangeDefinition, RangesState } from '../types/range';

export interface StarterDeck {
  categories: Category[];
  rangeDefinitions: RangeDefinition[];
}

/**
 * Is this still the deck the app starts with? The app saves that deck on the first visit, so
 * having saved data doesn't mean having work. Same question as isUntouched in public/move/data.js,
 * and tests/untouched.test.mjs keeps the two in agreement.
 *
 * It takes everything it needs as arguments because it also has to run as text in the page's head.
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
