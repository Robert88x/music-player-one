import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Track } from '../types';
import { getTrackKey } from '../trackKey';

const STORAGE_KEY = '@music_player_favorites';

export function useFavorites() {
  const [favoriteKeys, setFavoriteKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        try {
          const arr = JSON.parse(raw) as string[];
          if (Array.isArray(arr)) {
            setFavoriteKeys(new Set(arr));
          }
        } catch {
          /* ignore */
        }
      })
      .catch(() => undefined);
  }, []);

  const persist = useCallback((next: Set<string>) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([...next])).catch(() => undefined);
  }, []);

  const toggleFavorite = useCallback(
    (track: Track) => {
      const k = getTrackKey(track);
      setFavoriteKeys((prev) => {
        const next = new Set(prev);
        if (next.has(k)) next.delete(k);
        else next.add(k);
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const isFavorite = useCallback(
    (track: Track) => favoriteKeys.has(getTrackKey(track)),
    [favoriteKeys]
  );

  return { favoriteKeys, isFavorite, toggleFavorite };
}
