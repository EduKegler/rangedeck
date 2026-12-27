import type { Label } from '../types/range';

/** A short mark per label. "Call" and "Call or fold" get C and Cof, and after that a number. */
export function initialsOf(labels: Label[]): Record<string, string> {
  const marks: Record<string, string> = {};
  const taken = new Set<string>();

  for (const { id, name } of labels) {
    const letters = name.trim().split(/\s+/).map(word => [...word][0] ?? '').slice(0, 3);
    const first = (letters[0] || '?').toUpperCase();
    const all = first + letters.slice(1).join('').toLowerCase();

    let mark = taken.has(first) ? all : first;
    for (let n = 2; taken.has(mark); n++) mark = `${first}${n}`;
    taken.add(mark);
    marks[id] = mark;
  }
  return marks;
}
