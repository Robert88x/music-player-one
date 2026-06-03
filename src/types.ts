export type TrackSource = 'library' | 'file';

export type Track = {
  id: string;
  title: string;
  artist: string;
  /** Direct file URI or library asset URI; use `libraryAssetId` when a resolved local URI is required. */
  uri: string;
  durationSec?: number;
  source: TrackSource;
  /** When set, resolve via `MediaLibrary.getAssetInfoAsync` before playback. */
  libraryAssetId?: string;
};
