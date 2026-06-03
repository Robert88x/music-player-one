import type { Track } from './types';

/** Stable identity for favorites and queue lookups (survives list reorder / id string changes). */
export function getTrackKey(t: Track): string {
  if (t.libraryAssetId) return `lib:${t.libraryAssetId}`;
  return `file:${t.uri}`;
}
