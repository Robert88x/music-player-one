import { useCallback, useEffect, useRef, useState } from 'react';
import { Audio, AVPlaybackStatus } from 'expo-av';
import { Platform } from 'react-native';
import type { Track } from '../types';
import { getTrackKey } from '../trackKey';

export type RepeatMode = 'off' | 'all' | 'one';

export function useMusicPlayer(
  tracks: Track[],
  resolvePlaybackUri: (track: Track) => Promise<string>
) {
  const soundRef = useRef<Audio.Sound | null>(null);
  const loadCountRef = useRef(0);
  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionMillis, setPositionMillis] = useState(0);
  const [durationMillis, setDurationMillis] = useState(0);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [isShuffle, setIsShuffle] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  const currentTrack =
    currentIndex !== null && tracks[currentIndex] ? tracks[currentIndex] : null;

  // Use a state ref to avoid stale closures in the playback callback
  const stateRef = useRef({
    currentIndex,
    tracks,
    repeatMode,
    isShuffle,
  });

  useEffect(() => {
    stateRef.current = {
      currentIndex,
      tracks,
      repeatMode,
      isShuffle,
    };
  }, [currentIndex, tracks, repeatMode, isShuffle]);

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

  const onPlaybackStatusUpdateRef = useRef<(status: AVPlaybackStatus) => void>(() => {});

  const onPlaybackStatusUpdate = useCallback((status: AVPlaybackStatus) => {
    onPlaybackStatusUpdateRef.current(status);
  }, []);

  const playIndex = useCallback(
    async (index: number) => {
      const track = tracks[index];
      if (!track) return;

      loadCountRef.current++;
      const currentLoadId = loadCountRef.current;

      setPlaybackError(null);
      try {
        const uri = await resolvePlaybackUri(track);

        if (currentLoadId !== loadCountRef.current) return;

        await unload();

        if (currentLoadId !== loadCountRef.current) return;

        let sound: Audio.Sound;
        let isPlayStarting = true;

        try {
          const result = await Audio.Sound.createAsync(
            { uri },
            { shouldPlay: true, progressUpdateIntervalMillis: 500 },
            onPlaybackStatusUpdate
          );
          sound = result.sound;
        } catch (err: any) {
          console.warn("Autoplay block or playback issue, attempting to load paused:", err);

          if (currentLoadId !== loadCountRef.current) return;

          const result = await Audio.Sound.createAsync(
            { uri },
            { shouldPlay: false, progressUpdateIntervalMillis: 500 },
            onPlaybackStatusUpdate
          );
          sound = result.sound;
          isPlayStarting = false;

          if (Platform.OS === 'web') {
            setPlaybackError("Playback paused by browser autoplay policy. Tap Play to start.");
          }
        }

        if (currentLoadId !== loadCountRef.current) {
          try {
            await sound.unloadAsync();
          } catch {}
          return;
        }

        soundRef.current = sound;
        setCurrentIndex(index);
        setIsPlaying(isPlayStarting);
      } catch (err: any) {
        console.error("Failed to load audio:", err);
        if (currentLoadId === loadCountRef.current) {
          setPlaybackError(err instanceof Error ? err.message : String(err));
          setCurrentIndex(null);
        }
      }
    },
    [tracks, resolvePlaybackUri, onPlaybackStatusUpdate, unload]
  );

  const togglePlayPause = useCallback(async () => {
    if (!soundRef.current) return;
    const status = await soundRef.current.getStatusAsync();
    if (!status.isLoaded) return;
    if (status.isPlaying) {
      await soundRef.current.pauseAsync();
    } else {
      setPlaybackError(null);
      await soundRef.current.playAsync();
    }
  }, []);

  const playTrack = useCallback(
    async (track: Track) => {
      const index = tracks.findIndex((t) => getTrackKey(t) === getTrackKey(track));
      if (index < 0) return;

      const currentIdx = stateRef.current.currentIndex;
      if (index === currentIdx) {
        await togglePlayPause();
        return;
      }

      await playIndex(index);
    },
    [tracks, playIndex, togglePlayPause]
  );

  const handleTrackFinished = useCallback(async () => {
    const { currentIndex: curr, tracks: list, repeatMode: repeat, isShuffle: shuffle } = stateRef.current;
    if (curr === null || list.length === 0) return;

    if (repeat === 'one') {
      if (soundRef.current) {
        try {
          await soundRef.current.setPositionAsync(0);
          await soundRef.current.playAsync();
        } catch (err) {
          console.error("Failed to repeat track:", err);
        }
      }
    } else {
      let nextIndex = curr;
      if (shuffle) {
        if (list.length > 1) {
          do {
            nextIndex = Math.floor(Math.random() * list.length);
          } while (nextIndex === curr);
        } else {
          nextIndex = 0;
        }
      } else {
        nextIndex = curr + 1;
      }

      if (nextIndex >= list.length) {
        if (repeat === 'all') {
          await playIndex(0);
        } else {
          await unload();
        }
      } else {
        await playIndex(nextIndex);
      }
    }
  }, [playIndex, unload]);

  useEffect(() => {
    onPlaybackStatusUpdateRef.current = (status: AVPlaybackStatus) => {
      if (!status.isLoaded) return;
      setPositionMillis(status.positionMillis ?? 0);
      setDurationMillis(status.durationMillis ?? 0);
      setIsPlaying(status.isPlaying);
      if (status.didJustFinish) {
        handleTrackFinished();
      }
    };
  }, [handleTrackFinished]);

  const seekTo = useCallback(async (ratio: number) => {
    if (!soundRef.current || durationMillis <= 0) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    await soundRef.current.setPositionAsync(clamped * durationMillis);
  }, [durationMillis]);

  const skipNext = useCallback(async () => {
    const { currentIndex: curr, tracks: list, isShuffle: shuffle } = stateRef.current;
    if (curr === null || list.length === 0) return;

    let nextIndex;
    if (shuffle) {
      if (list.length > 1) {
        do {
          nextIndex = Math.floor(Math.random() * list.length);
        } while (nextIndex === curr);
      } else {
        nextIndex = 0;
      }
    } else {
      nextIndex = (curr + 1) % list.length;
    }
    await playIndex(nextIndex);
  }, [playIndex]);

  const skipPrev = useCallback(async () => {
    const { currentIndex: curr, tracks: list, isShuffle: shuffle } = stateRef.current;
    if (curr === null || list.length === 0) return;

    const status = await soundRef.current?.getStatusAsync();
    if (status && status.isLoaded && (status.positionMillis ?? 0) > 3000) {
      await soundRef.current?.setPositionAsync(0);
      return;
    }

    let prevIndex;
    if (shuffle) {
      if (list.length > 1) {
        do {
          prevIndex = Math.floor(Math.random() * list.length);
        } while (prevIndex === curr);
      } else {
        prevIndex = 0;
      }
    } else {
      prevIndex = (curr - 1 + list.length) % list.length;
    }
    await playIndex(prevIndex);
  }, [playIndex]);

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
    repeatMode,
    isShuffle,
    playbackError,
    setRepeatMode,
    setIsShuffle,
    setPlaybackError,
    playIndex,
    playTrack,
    togglePlayPause,
    seekTo,
    skipNext,
    skipPrev,
    unload,
  };
}
