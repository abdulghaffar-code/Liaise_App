/**
 * Data freshness signal (spec §31/§36).
 *
 * SQLite stays the source of truth. This tiny store only holds a version
 * counter that bumps after any mutation; screens subscribe via
 * useFocusEffect + version to refetch. This avoids mirroring the DB into
 * global state while guaranteeing fresh totals everywhere.
 */

import { create } from 'zustand';

interface DataState {
  version: number;
  bump: () => void;
}

export const useDataStore = create<DataState>((set) => ({
  version: 0,
  bump: () => set((s) => ({ version: s.version + 1 })),
}));

/** Call after any create/edit/delete to refresh all subscribed screens. */
export function notifyDataChanged() {
  useDataStore.getState().bump();
}
