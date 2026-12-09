import { create } from "zustand";

/**
 * The toolbar's "random collage" button lives OUTSIDE the grid (top bar/rail),
 * while the candidate rows live INSIDE it (the current query). A token keeps
 * the two decoupled: the button bumps it, the grid reacts by picking a set.
 */
interface RandomCollageState {
  token: number;
  openRandom: () => void;
}

export const useRandomCollage = create<RandomCollageState>((set) => ({
  token: 0,
  openRandom: () => set((s) => ({ token: s.token + 1 })),
}));
