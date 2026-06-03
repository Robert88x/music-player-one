import * as MediaLibrary from 'expo-media-library';
import { PermissionStatus } from 'expo-media-library';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import type { Track } from './types';

function stripExtension(name: string) {
  return name.replace(/\.[^/.]+$/, '') || name;
}

export type ScanLibraryResult = {
  tracks: Track[];
  permissionDenied: boolean;
  errorMessage: string | null;
};

/** Expo Go hosts the JS bundle; media APIs use the Expo Go app permissions (audio-only on Android). */
export function isRunningInExpoGo(): boolean {
  return Constants.appOwnership === 'expo';
}

function humanizePermissionError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('androidmanifest') || lower.includes('not declared')) {
    return 'Media permissions are not available in this build. Use Expo Go’s latest version, or create a development build.';
  }
  if (lower.includes('expo go')) {
    return raw;
  }
  if (lower.includes('getpermission') || lower.includes('has been rejected')) {
    if (isRunningInExpoGo()) {
      return 'Scan could not access the media permission dialog. Tap Scan again, allow access when prompted, or use Add files to pick music (works reliably in Expo Go).';
    }
    return `Could not request media access: ${raw}`;
  }
  return raw;
}

/**
 * Expo Go: avoid `getPermissionsAsync` — it often rejects with "call has been rejected"
 * because permission state is resolved differently than in a standalone build.
 * Requesting directly matches Expo Go’s audio-only media access on Android.
 */
async function ensureMediaPermission(): Promise<{
  granted: boolean;
  permissionDenied: boolean;
  error: string | null;
}> {
  const applyResult = (r: MediaLibrary.PermissionResponse) => {
    if (r.status === PermissionStatus.GRANTED) {
      return { granted: true, permissionDenied: false, error: null as string | null };
    }
    return { granted: false, permissionDenied: true, error: null as string | null };
  };

  try {
    const requested = await MediaLibrary.requestPermissionsAsync(false);
    return applyResult(requested);
  } catch (first) {
    if (Platform.OS === 'android') {
      try {
        const retry = await MediaLibrary.requestPermissionsAsync(false, ['audio']);
        return applyResult(retry);
      } catch (second) {
        return {
          granted: false,
          permissionDenied: false,
          error: humanizePermissionError(second),
        };
      }
    }
    return {
      granted: false,
      permissionDenied: false,
      error: humanizePermissionError(first),
    };
  }
}

/**
 * Loads audio assets exposed through the OS media index (MediaStore / Photos).
 * Does not include arbitrary files in Downloads until the user imports them or the indexer picks them up.
 */
export async function scanIndexedAudioTracks(): Promise<ScanLibraryResult> {
  try {
    if (!(await MediaLibrary.isAvailableAsync())) {
      return {
        tracks: [],
        permissionDenied: false,
        errorMessage: 'Media library is not available on this device.',
      };
    }

    const { granted, permissionDenied, error } = await ensureMediaPermission();
    if (error) {
      return { tracks: [], permissionDenied: false, errorMessage: error };
    }
    if (!granted) {
      return { tracks: [], permissionDenied, errorMessage: null };
    }

    const out: Track[] = [];
    let after: string | undefined;
    let hasNext = true;

    while (hasNext) {
      const page = await MediaLibrary.getAssetsAsync({
        first: 100,
        after,
        mediaType: [MediaLibrary.MediaType.audio],
      });
      for (const a of page.assets) {
        out.push({
          id: `lib-${a.id}`,
          libraryAssetId: a.id,
          title: stripExtension(a.filename) || 'Track',
          artist: 'On this device',
          uri: a.uri,
          durationSec: a.duration,
          source: 'library',
        });
      }
      hasNext = page.hasNextPage;
      after = page.endCursor;
    }

    return { tracks: out, permissionDenied: false, errorMessage: null };
  } catch (e) {
    return {
      tracks: [],
      permissionDenied: false,
      errorMessage: humanizePermissionError(e),
    };
  }
}
