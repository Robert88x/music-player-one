import { useCallback, useEffect, useRef, useState } from 'react';
import { Audio, AVPlaybackStatus } from 'expo-av';
import type { Track } from '../types';
import { getTrackKey } from '../trackKey';

export function useMusicPlayer(
  tracks: Track[],
  resolvePlaybackUri: (track: Track) => Promise<string>
) {
  const soundRef = useRef<Audio.Sound | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionMillis, setPositionMillis] = useState(0);
  const [durationMillis, setDurationMillis] = useState(0);

  const currentTrack =
    currentIndex !== null && tracks[currentIndex] ? tracks[currentIndex] : null;

  useEffect(() => {
    Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      staysActiveInBackground: true,
      shouldDuckAndroid: true,
    }).catch(() => undefined);
  }, []);

  const unload = useCallback(async () => {
    if (soundRef.current) {
      try {
        await soundRef.current.unloadAsync();
      } catch {
        /* ignore */
      }
      soundRef.current = null;
    }
    setPositionMillis(0);
    setDurationMillis(0);
    setIsPlaying(false);
  }, []);

  const onPlaybackStatusUpdate = useCallback((status: AVPlaybackStatus) => {
    if (!status.isLoaded) return;
    setPositionMillis(status.positionMillis ?? 0);
    setDurationMillis(status.durationMillis ?? 0);
    setIsPlaying(status.isPlaying);
    if (status.didJustFinish) {
      setIsPlaying(false);
      setPositionMillis(0);
    }
  }, []);

  const playIndex = useCallback(
    async (index: number) => {
      const track = tracks[index];
      if (!track) return;
      const uri = await resolvePlaybackUri(track);
      await unload();
      const { sound } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: true, progressUpdateIntervalMillis: 500 },
        onPlaybackStatusUpdate
      );
      soundRef.current = sound;
      setCurrentIndex(index);
    },
    [tracks, resolvePlaybackUri, onPlaybackStatusUpdate, unload]
  );

  const playTrack = useCallback(
    async (track: Track) => {
      const index = tracks.findIndex((t) => getTrackKey(t) === getTrackKey(track));
      if (index < 0) return;
      await playIndex(index);
    },
    [tracks, playIndex]
  );

  const togglePlayPause = useCallback(async () => {
    if (!soundRef.current) return;
    const status = await soundRef.current.getStatusAsync();
    if (!status.isLoaded) return;
    if (status.isPlaying) {
      await soundRef.current.pauseAsync();
    } else {
      await soundRef.current.playAsync();
    }
  }, []);

  const seekTo = useCallback(async (ratio: number) => {
    if (!soundRef.current || durationMillis <= 0) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    await soundRef.current.setPositionAsync(clamped * durationMillis);
  }, [durationMillis]);

  const skipNext = useCallback(async () => {
    if (currentIndex === null || tracks.length === 0) return;
    const next = (currentIndex + 1) % tracks.length;
    await playIndex(next);
  }, [currentIndex, tracks.length, playIndex]);

  const skipPrev = useCallback(async () => {
    if (currentIndex === null || tracks.length === 0) return;
    const status = await soundRef.current?.getStatusAsync();
    if (status && status.isLoaded && (status.positionMillis ?? 0) > 3000) {
      await soundRef.current?.setPositionAsync(0);
      return;
    }
    const prev = (currentIndex - 1 + tracks.length) % tracks.length;
    await playIndex(prev);
  }, [currentIndex, tracks.length, playIndex]);

  useEffect(() => {
    return () => {
      unload();
    };
  }, [unload]);

  return {
    currentTrack,
    currentIndex,
    isPlaying,
    positionMillis,
    durationMillis,
    playIndex,
    playTrack,
    togglePlayPause,
    seekTo,
    skipNext,
    skipPrev,
    unload,
  };
}
