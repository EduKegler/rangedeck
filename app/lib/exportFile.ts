import type { RangesState } from '../types/range';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isListOf = (value: unknown, ...fields: string[]) =>
  Array.isArray(value) && value.every(item => isObject(item) && fields.every(field => typeof item[field] === 'string'));

/**
 * Did this text come from Export JSON? Importing replaces everything, so a wrong file has to be
 * refused before it reaches the store. Files from before categories existed have only the ranges.
 */
export function isExportFile(text: string): boolean {
  let data: Partial<RangesState>;
  try {
    data = JSON.parse(text);
  } catch {
    return false;
  }
  return (
    isObject(data) &&
    isObject(data.ranges) &&
    Object.values(data.ranges).every(
      range => isObject(range) && isListOf(range.labels, 'id', 'name', 'color') && isObject(range.hands)
    ) &&
    (!data.categories || isListOf(data.categories, 'id', 'name')) &&
    (!data.rangeDefinitions || isListOf(data.rangeDefinitions, 'id', 'name', 'categoryId'))
  );
}
