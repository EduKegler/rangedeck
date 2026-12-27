import { create } from 'zustand';

type HandsState = { [hand: string]: string };

interface FirstChartStore {
  /** What the person painted, one entry per stroke. Empty until the first one. */
  steps: HandsState[];
  add: (hands: HandsState) => void;
  undo: () => void;
  reset: () => void;
}

/**
 * The grid on the first screen. It lives in memory, so it survives a look at another chart,
 * and only "Keep this chart" saves it.
 */
export const useFirstChartStore = create<FirstChartStore>()((set) => ({
  steps: [],
  add: (hands) => set(({ steps }) => ({ steps: [...(steps.length > 0 ? steps : [{}]), hands].slice(-50) })),
  undo: () => set(({ steps }) => ({ steps: steps.length > 1 ? steps.slice(0, -1) : steps })),
  reset: () => set({ steps: [] }),
}));
