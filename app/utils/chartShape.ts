// Neighbours with the same label join into one shape. The editor and the small charts share this rule.

const SIZE = 13;

/** Clockwise from the top left, the order CSS border-radius uses. */
export const CORNERS = [
  [-1, -1],
  [-1, 1],
  [1, 1],
  [1, -1],
] as const;

/** The label painted at a cell, if any. Never asked about cells outside the grid. */
export type LabelAt = (row: number, col: number) => string | undefined;

export interface Corner {
  round: boolean;
  /** Label whose color fills the notch a round corner leaves inside a shape. */
  fill?: string;
}

/** `order` is the label ids, first one first. It decides which color crosses when two meet on a diagonal. */
export function cornersOf(labelAt: LabelAt, order: string[], row: number, col: number): Corner[] {
  const at = (r: number, c: number) => (r < 0 || c < 0 || r >= SIZE || c >= SIZE ? undefined : labelAt(r, c));
  const own = at(row, col);

  return CORNERS.map(([rowStep, colStep]) => {
    const vertical = at(row + rowStep, col);
    const horizontal = at(row, col + colStep);
    const diagonal = at(row + rowStep, col + colStep);

    const crosses = own && vertical && diagonal === own && order.indexOf(own) < order.indexOf(vertical);
    const outer = vertical !== own && vertical === horizontal && !crosses;
    // Blank cells are always round, so a stroke has a soft tip.
    return {
      round: !own || outer,
      fill: vertical && outer && (own || diagonal === vertical) ? vertical : undefined,
    };
  });
}

/** Side of one hand in the paths below, so a chart is 260 by 260. */
export const UNIT = 20;
const RADIUS = 8;

/** One SVG path per label. A single path has no gaps between hands at any size. */
export function chartPaths(labelAt: LabelAt, order: string[]): Record<string, string> {
  const paths: Record<string, string> = {};
  const draw = (label: string, path: string) => {
    paths[label] = (paths[label] ?? '') + path;
  };
  const arc = (radius: number, x: number, y: number) =>
    radius ? `a${radius} ${radius} 0 0 1 ${x * radius} ${y * radius}` : '';

  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const own = labelAt(row, col);
      const corners = cornersOf(labelAt, order, row, col);
      const x = col * UNIT;
      const y = row * UNIT;

      if (own) {
        const [tl, tr, br, bl] = corners.map(corner => (corner.round ? RADIUS : 0));
        draw(
          own,
          `M${x + tl} ${y}h${UNIT - tl - tr}${arc(tr, 1, 1)}v${UNIT - tr - br}${arc(br, -1, 1)}` +
            `h${br + bl - UNIT}${arc(bl, -1, -1)}v${bl + tl - UNIT}${arc(tl, 1, -1)}z`
        );
      }

      corners.forEach(({ fill }, i) => {
        if (!fill) return;
        const [rowStep, colStep] = CORNERS[i];
        const alongRow = [-colStep * RADIUS, 0];
        const alongCol = [0, -rowStep * RADIUS];
        const [from, to] = colStep * rowStep > 0 ? [alongRow, alongCol] : [alongCol, alongRow];
        draw(
          fill,
          `M${x + (colStep > 0 ? UNIT : 0)} ${y + (rowStep > 0 ? UNIT : 0)}l${from.join(' ')}` +
            `a${RADIUS} ${RADIUS} 0 0 0 ${to[0] - from[0]} ${to[1] - from[1]}z`
        );
      });
    }
  }
  return paths;
}
