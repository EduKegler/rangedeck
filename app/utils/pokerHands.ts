export const RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'] as const;

export type Rank = (typeof RANKS)[number];

export interface HandPosition {
  hand: string;
  row: number;
  col: number;
}

export function generatePokerGrid(): HandPosition[] {
  const grid: HandPosition[] = [];

  for (let row = 0; row < 13; row++) {
    for (let col = 0; col < 13; col++) {
      const rank1 = RANKS[row];
      const rank2 = RANKS[col];

      let hand: string;

      if (row === col) {
        hand = `${rank1}${rank2}`;
      } else if (col > row) {
        hand = `${rank1}${rank2}s`;
      } else {
        hand = `${rank2}${rank1}o`;
      }

      grid.push({ hand, row, col });
    }
  }

  return grid;
}

export function getHandAtPosition(row: number, col: number): string {
  const rank1 = RANKS[row];
  const rank2 = RANKS[col];

  if (row === col) {
    return `${rank1}${rank2}`;
  } else if (col > row) {
    return `${rank1}${rank2}s`;
  } else {
    return `${rank2}${rank1}o`;
  }
}

export function getHandCombos(hand: string): number {
  if (hand.endsWith('s')) {
    return 4;
  } else if (hand.endsWith('o')) {
    return 12;
  } else {
    return 6;
  }
}

export function getHandKind(hand: string): 'pair' | 'suited' | 'offsuit' {
  return hand.length === 2 ? 'pair' : hand.endsWith('s') ? 'suited' : 'offsuit';
}

export function calculateTotalCombos(hands: { [hand: string]: string }): number {
  return Object.keys(hands).reduce((total, hand) => {
    return total + getHandCombos(hand);
  }, 0);
}

/** All the starting hands there are, counting suits. */
export const ALL_COMBOS = 1326;

export function combosByLabel(hands: { [hand: string]: string }): { [labelId: string]: number } {
  const combos: { [labelId: string]: number } = {};
  for (const [hand, labelId] of Object.entries(hands)) {
    combos[labelId] = (combos[labelId] ?? 0) + getHandCombos(hand);
  }
  return combos;
}

export type Cell = readonly [row: number, col: number];

/** Cells in a straight line from one cell to another, without the first. A fast drag skips cells between two events. */
export function cellsBetween([fromRow, fromCol]: Cell, [toRow, toCol]: Cell): Cell[] {
  const steps = Math.max(Math.abs(toRow - fromRow), Math.abs(toCol - fromCol));
  return Array.from({ length: steps }, (_, i): Cell => {
    const progress = (i + 1) / steps;
    return [
      Math.round(fromRow + (toRow - fromRow) * progress),
      Math.round(fromCol + (toCol - fromCol) * progress),
    ];
  });
}

/** From the first press to the release. It becomes one write and one undo step. */
export interface Stroke {
  labelId: string;
  erase: boolean;
  path: string[];
}

/** A stroke that starts on hands that already have the label clears them. */
export function startStroke(hands: { [hand: string]: string }, labelId: string, path: string[]): Stroke {
  return { labelId, erase: path.every(hand => hands[hand] === labelId), path };
}

export function applyStroke(hands: { [hand: string]: string }, { labelId, erase, path }: Stroke): { [hand: string]: string } {
  const result = { ...hands };
  for (const hand of path) {
    if (erase) {
      delete result[hand];
    } else {
      result[hand] = labelId;
    }
  }
  return result;
}
