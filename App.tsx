import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import * as DocumentPicker from 'expo-document-picker';
import * as MediaLibrary from 'expo-media-library';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AppTheme } from './src/theme';
import { ThemeProvider, useTheme } from './src/contexts/ThemeContext';
import type { Track } from './src/types';
import { useMusicPlayer } from './src/hooks/useMusicPlayer';
import { isRunningInExpoGo, scanIndexedAudioTracks } from './src/scanLibrary';
import { useFavorites } from './src/hooks/useFavorites';
import { getTrackKey } from './src/trackKey';

function formatTime(ms: number) {
  if (!ms || ms < 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function stripExtension(name: string) {
  return name.replace(/\.[^/.]+$/, '') || name;
}

function MainScreen() {
  const { theme, isDark, toggleDarkMode } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loadingLib, setLoadingLib] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [fullPlayerVisible, setFullPlayerVisible] = useState(false);
  const [listFilter, setListFilter] = useState<'all' | 'favorites'>('all');
  const seekBarWidth = useRef(1);

  const { favoriteKeys, isFavorite, toggleFavorite } = useFavorites();

  const displayTracks = useMemo(() => {
    if (listFilter !== 'favorites') return tracks;
    return tracks.filter((t) => favoriteKeys.has(getTrackKey(t)));
  }, [tracks, listFilter, favoriteKeys]);

  const resolvePlaybackUri = useCallback(async (track: Track) => {
    if (track.libraryAssetId) {
      const info = await MediaLibrary.getAssetInfoAsync(track.libraryAssetId);
      return info.localUri ?? info.uri;
    }
    return track.uri;
  }, []);

  const player = useMusicPlayer(tracks, resolvePlaybackUri);

  const refreshLibrary = useCallback(async () => {
    setLoadingLib(true);
    setPermissionDenied(false);
    setScanError(null);
    try {
      const { tracks: lib, permissionDenied: denied, errorMessage } =
        await scanIndexedAudioTracks();
      if (denied) {
        setPermissionDenied(true);
        return;
      }
      if (errorMessage) {
        setScanError(errorMessage);
        return;
      }
      setTracks((prev) => {
        const fileOnly = prev.filter((t) => t.source === 'file');
        const seen = new Set(fileOnly.map((t) => t.id));
        const merged = [...fileOnly];
        for (const t of lib) {
          if (!seen.has(t.id)) {
            merged.push(t);
            seen.add(t.id);
          }
        }
        return merged;
      });
    } finally {
      setLoadingLib(false);
    }
  }, []);

  const pickFiles = useCallback(async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: 'audio/*',
      copyToCacheDirectory: true,
      multiple: true,
    });
    if (result.canceled || !result.assets?.length) return;

    const added: Track[] = result.assets.map((asset, i) => ({
      id: `file-${asset.uri}-${i}`,
      title: stripExtension(asset.name),
      artist: 'Imported file',
      uri: asset.uri,
      source: 'file' as const,
    }));

    setTracks((prev) => {
      const seen = new Set(prev.map((t) => t.uri));
      const next = [...prev];
      for (const t of added) {
        if (!seen.has(t.uri)) {
          next.push(t);
          seen.add(t.uri);
        }
      }
      return next;
    });
  }, []);

  const progress =
    player.durationMillis > 0 ? player.positionMillis / player.durationMillis : 0;

  const listHeader = useMemo(
    () => (
      <View style={styles.hero}>
        <View style={styles.appearanceRow}>
          <View style={styles.appearanceLabel}>
            <Ionicons
              name={isDark ? 'moon' : 'sunny'}
              size={20}
              color={theme.textMuted}
            />
            <Text style={styles.appearanceText}>Dark mode</Text>
          </View>
          <Switch
            value={isDark}
            onValueChange={toggleDarkMode}
            trackColor={{ false: theme.border, true: 'rgba(34,211,238,0.45)' }}
            thumbColor={isDark ? theme.accent2 : '#f4f4f5'}
            ios_backgroundColor={theme.border}
          />
        </View>
        <Text style={styles.heroEyebrow}>Local library</Text>
        <Text style={styles.heroTitle}>Your music,{'\n'}beautifully played.</Text>
        <Text style={styles.heroSub}>
          Scan audio indexed on your device or import files from Downloads and folders.
        </Text>
        <View style={styles.actions}>
          <Pressable
            onPress={refreshLibrary}
            disabled={loadingLib}
            style={({ pressed }) => [
              styles.primaryBtn,
              pressed && styles.primaryBtnPressed,
              loadingLib && styles.btnDisabled,
            ]}
          >
            {loadingLib ? (
              <ActivityIndicator color={theme.primaryBtnLabel} />
            ) : (
              <>
                <Ionicons name="refresh" size={18} color={theme.primaryBtnLabel} />
                <Text style={styles.primaryBtnText}>Scan device</Text>
              </>
            )}
          </Pressable>
          <Pressable
            onPress={pickFiles}
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.secondaryBtnPressed]}
          >
            <Ionicons name="folder-open-outline" size={18} color={theme.text} />
            <Text style={styles.secondaryBtnText}>Add files</Text>
          </Pressable>
        </View>
        {permissionDenied ? (
          <View style={styles.warnBox}>
            <Text style={styles.warnText}>
              Media access was denied. Enable it in Settings to list tracks from your library.
            </Text>
            <Pressable onPress={() => Linking.openSettings()} style={styles.linkBtn}>
              <Text style={styles.linkText}>Open settings</Text>
            </Pressable>
          </View>
        ) : null}
        {scanError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{scanError}</Text>
          </View>
        ) : null}
        <Text style={styles.scanHint}>
          Scan finds audio the system has indexed (for example the Music folder on Android). Files only
          in Downloads may need &quot;Add files&quot; until they appear in the index.
        </Text>
        {isRunningInExpoGo() ? (
          <View style={styles.expoGoBox}>
            <Ionicons name="information-circle-outline" size={22} color={theme.accent2} />
            <Text style={styles.expoGoText}>
              {Platform.OS === 'ios'
                ? 'In Expo Go, Scan only lists audio the Photos library knows about. For music in Files or Downloads, use Add files.'
                : 'In Expo Go, tap Scan and allow access when Android asks. If you still see no songs, use Add files — it is the most reliable way in Expo Go.'}
            </Text>
          </View>
        ) : null}
        <View style={styles.filterRow}>
          <Pressable
            onPress={() => setListFilter('all')}
            style={({ pressed }) => [
              styles.filterChip,
              listFilter === 'all' && styles.filterChipActive,
              pressed && styles.filterChipPressed,
            ]}
          >
            <Text style={[styles.filterChipText, listFilter === 'all' && styles.filterChipTextActive]}>
              All music
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setListFilter('favorites')}
            style={({ pressed }) => [
              styles.filterChip,
              listFilter === 'favorites' && styles.filterChipActive,
              pressed && styles.filterChipPressed,
            ]}
          >
            <Ionicons
              name="heart"
              size={16}
              color={listFilter === 'favorites' ? theme.primaryBtnLabel : theme.textMuted}
              style={styles.filterHeartIcon}
            />
            <Text
              style={[
                styles.filterChipText,
                listFilter === 'favorites' && styles.filterChipTextActive,
              ]}
            >
              Liked{favoriteKeys.size > 0 ? ` (${favoriteKeys.size})` : ''}
            </Text>
          </Pressable>
        </View>
      </View>
    ),
    [
      loadingLib,
      permissionDenied,
      scanError,
      refreshLibrary,
      pickFiles,
      styles,
      theme,
      isDark,
      toggleDarkMode,
      listFilter,
      favoriteKeys.size,
    ]
  );

  const listIsEmpty = !loadingLib && displayTracks.length === 0;

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[theme.gradientStart, theme.gradientMid, theme.bg]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe} edges={['top']}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <FlatList
          data={displayTracks}
          extraData={{ favoriteKeys: favoriteKeys.size, listFilter, current: player.currentTrack?.id }}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={listHeader}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: player.currentTrack ? 120 + insets.bottom : 32 + insets.bottom },
          ]}
          ListEmptyComponent={
            listIsEmpty ? (
              <View style={styles.empty}>
                <Ionicons
                  name={listFilter === 'favorites' ? 'heart-outline' : 'musical-notes-outline'}
                  size={48}
                  color={theme.textMuted}
                />
                <Text style={styles.emptyTitle}>
                  {listFilter === 'favorites' ? 'No liked songs yet' : 'No tracks yet'}
                </Text>
                <Text style={styles.emptySub}>
                  {listFilter === 'favorites'
                    ? 'Tap the heart on any track to add it to your Liked playlist.'
                    : 'Tap Scan device or Add files to load music stored on this phone.'}
                </Text>
              </View>
            ) : null
          }
          renderItem={({ item }) => {
            const active =
              player.currentTrack !== null &&
              getTrackKey(player.currentTrack) === getTrackKey(item);
            const liked = isFavorite(item);
            return (
              <View style={styles.row}>
                <LinearGradient
                  colors={active ? theme.rowActiveGradient : theme.rowInactiveGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[
                    styles.rowGradient,
                    active && {
                      borderColor: theme.accent2,
                      borderWidth: 1.5,
                      shadowColor: theme.accent2,
                      shadowOffset: { width: 0, height: 0 },
                      shadowOpacity: 0.35,
                      shadowRadius: 10,
                    }
                  ]}
                >
                  <Pressable
                    onPress={() => player.playTrack(item)}
                    style={({ pressed }) => [styles.rowPlayHit, pressed && styles.rowPressed]}
                  >
                    <View style={styles.rowIcon}>
                      <Ionicons
                        name={active ? 'volume-medium' : 'musical-note'}
                        size={22}
                        color={active ? theme.accent2 : theme.textMuted}
                      />
                    </View>
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={styles.rowMeta} numberOfLines={1}>
                        {item.artist}
                        {item.durationSec != null && item.durationSec > 0
                          ? ` · ${formatTime(item.durationSec * 1000)}`
                          : ''}
                      </Text>
                    </View>
                  </Pressable>
                  <Pressable
                    onPress={() => toggleFavorite(item)}
                    style={({ pressed }) => [styles.favHit, pressed && styles.favHitPressed]}
                    hitSlop={6}
                  >
                    <Ionicons
                      name={liked ? 'heart' : 'heart-outline'}
                      size={26}
                      color={liked ? '#f472b6' : theme.textMuted}
                    />
                  </Pressable>
                </LinearGradient>
              </View>
            );
          }}
        />
      </SafeAreaView>

      {player.currentTrack ? (
        <View style={[styles.miniWrap, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <BlurView intensity={85} tint={isDark ? 'dark' : 'light'} style={styles.miniBlur}>
            <View style={styles.miniRow}>
              <Pressable
                onPress={() => setFullPlayerVisible(true)}
                style={styles.miniTap}
              >
                <LinearGradient colors={theme.miniArtGradient} style={styles.miniArt}>
                  <Ionicons name="musical-notes" size={24} color="rgba(255,255,255,0.9)" />
                </LinearGradient>
                <View style={styles.miniText}>
                  <Text style={styles.miniTitle} numberOfLines={1}>
                    {player.currentTrack.title}
                  </Text>
                  <Text style={styles.miniSub} numberOfLines={1}>
                    {player.currentTrack.artist}
                  </Text>
                </View>
              </Pressable>
              <Pressable onPress={() => player.togglePlayPause()} hitSlop={12} style={styles.miniPlay}>
                <Ionicons
                  name={player.isPlaying ? 'pause' : 'play'}
                  size={28}
                  color={theme.text}
                />
              </Pressable>
            </View>
          </BlurView>
        </View>
      ) : null}

      <Modal
        visible={fullPlayerVisible && !!player.currentTrack}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setFullPlayerVisible(false)}
      >
        <LinearGradient colors={theme.modalGradient} style={styles.modalRoot}>
          <SafeAreaView style={styles.modalSafe}>
            <View style={styles.modalHeader}>
              <Pressable onPress={() => setFullPlayerVisible(false)} hitSlop={12}>
                <Ionicons name="chevron-down" size={28} color={theme.text} />
              </Pressable>
              <Text style={styles.modalHeaderTitle}>Now playing</Text>
              {player.currentTrack ? (
                <Pressable
                  onPress={() => toggleFavorite(player.currentTrack!)}
                  hitSlop={12}
                  style={styles.modalFavBtn}
                >
                  <Ionicons
                    name={isFavorite(player.currentTrack) ? 'heart' : 'heart-outline'}
                    size={26}
                    color={isFavorite(player.currentTrack) ? '#f472b6' : theme.textMuted}
                  />
                </Pressable>
              ) : (
                <View style={{ width: 28 }} />
              )}
            </View>

            <View style={styles.artLarge}>
              <LinearGradient
                colors={theme.artLargeGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.artLargeInner}
              >
                <Ionicons name="musical-notes" size={72} color="rgba(255,255,255,0.85)" />
              </LinearGradient>
            </View>

            <Text style={styles.fullTitle}>{player.currentTrack?.title}</Text>
            <Text style={styles.fullArtist}>{player.currentTrack?.artist}</Text>

            {player.playbackError ? (
              <View style={styles.modalErrorBox}>
                <Ionicons name="warning-outline" size={16} color={theme.warnText} />
                <Text style={styles.modalErrorText}>{player.playbackError}</Text>
              </View>
            ) : null}

            <View style={styles.seekSection}>
              <View
                style={styles.seekBarBg}
                onLayout={(e) => {
                  seekBarWidth.current = Math.max(1, e.nativeEvent.layout.width);
                }}
              >
                <Pressable
                  style={styles.seekBarPress}
                  onPress={(e) => {
                    const ratio = e.nativeEvent.locationX / seekBarWidth.current;
                    player.seekTo(Math.min(1, Math.max(0, ratio)));
                  }}
                />
                <View style={[styles.seekFill, { width: `${progress * 100}%` }]} />
              </View>
              <View style={styles.timeRow}>
                <Text style={styles.timeText}>{formatTime(player.positionMillis)}</Text>
                <Text style={styles.timeText}>{formatTime(player.durationMillis)}</Text>
              </View>
            </View>

            <View style={styles.controls}>
              <Pressable
                onPress={() => player.setIsShuffle(!player.isShuffle)}
                style={styles.ctrlBtnSecondary}
              >
                <Ionicons
                  name={player.isShuffle ? "shuffle" : "shuffle-outline"}
                  size={24}
                  color={player.isShuffle ? theme.accent2 : theme.textMuted}
                />
              </Pressable>

              <Pressable onPress={() => player.skipPrev()} style={styles.ctrlBtn}>
                <Ionicons name="play-skip-back" size={32} color={theme.text} />
              </Pressable>
              <Pressable
                onPress={() => player.togglePlayPause()}
                style={styles.playMain}
              >
                <Ionicons
                  name={player.isPlaying ? 'pause' : 'play'}
                  size={44}
                  color={theme.primaryBtnLabel}
                />
              </Pressable>
              <Pressable onPress={() => player.skipNext()} style={styles.ctrlBtn}>
                <Ionicons name="play-skip-forward" size={32} color={theme.text} />
              </Pressable>

              <Pressable
                onPress={() => {
                  player.setRepeatMode((prev) => {
                    if (prev === 'off') return 'all';
                    if (prev === 'all') return 'one';
                    return 'off';
                  });
                }}
                style={styles.ctrlBtnSecondary}
              >
                {player.repeatMode === 'one' ? (
                  <View style={styles.repeatBadgeContainer}>
                    <Ionicons name="repeat" size={24} color={theme.accent2} />
                    <View style={styles.repeatOneBadge}>
                      <Text style={styles.repeatOneText}>1</Text>
                    </View>
                  </View>
                ) : player.repeatMode === 'all' ? (
                  <Ionicons name="repeat" size={24} color={theme.accent2} />
                ) : (
                  <Ionicons name="repeat-outline" size={24} color={theme.textMuted} />
                )}
              </Pressable>
            </View>
          </SafeAreaView>
        </LinearGradient>
      </Modal>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <MainScreen />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.bg },
    safe: { flex: 1 },
    listContent: { paddingHorizontal: 20 },
    appearanceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 20,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      ...Platform.select({
        web: {
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
        },
        default: {},
      }),
    },
    appearanceLabel: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    appearanceText: { color: theme.text, fontSize: 16, fontWeight: '600' },
    hero: { paddingTop: 8, paddingBottom: 28 },
    heroEyebrow: {
      color: theme.accent2,
      fontSize: 13,
      fontWeight: '600',
      letterSpacing: 1.2,
      textTransform: 'uppercase',
      marginBottom: 8,
    },
    heroTitle: {
      color: theme.text,
      fontSize: 32,
      fontWeight: '700',
      lineHeight: 38,
      marginBottom: 12,
    },
    heroSub: { color: theme.textMuted, fontSize: 16, lineHeight: 22 },
    actions: { flexDirection: 'row', gap: 12, marginTop: 20 },
    primaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: theme.accent2,
      paddingVertical: 12,
      paddingHorizontal: 18,
      borderRadius: 14,
    },
    primaryBtnPressed: { opacity: 0.88 },
    btnDisabled: { opacity: 0.6 },
    primaryBtnText: { color: theme.primaryBtnLabel, fontWeight: '700', fontSize: 15 },
    secondaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 12,
      paddingHorizontal: 18,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    secondaryBtnPressed: { opacity: 0.85 },
    secondaryBtnText: { color: theme.text, fontWeight: '600', fontSize: 15 },
    warnBox: {
      marginTop: 16,
      padding: 14,
      borderRadius: 12,
      backgroundColor: theme.warnBg,
      borderWidth: 1,
      borderColor: theme.warnBorder,
    },
    warnText: { color: theme.warnText, fontSize: 14, lineHeight: 20 },
    linkBtn: { marginTop: 10, alignSelf: 'flex-start' },
  linkText: { color: theme.accent2, fontWeight: '600', fontSize: 14 },
  errorBox: {
    marginTop: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(239,68,68,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.28)',
  },
  errorText: { color: '#fca5a5', fontSize: 14, lineHeight: 20 },
    scanHint: {
      marginTop: 14,
      color: theme.textMuted,
      fontSize: 13,
      lineHeight: 18,
    },
    expoGoBox: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 14,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    expoGoText: {
      flex: 1,
      color: theme.textMuted,
      fontSize: 13,
      lineHeight: 18,
    },
    filterRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 20,
    },
    filterChip: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      ...Platform.select({
        web: {
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
        },
        default: {},
      }),
    },
    filterChipActive: {
      backgroundColor: theme.accent2,
      borderColor: theme.accent2,
    },
    filterChipPressed: { opacity: 0.88 },
    filterChipText: {
      color: theme.textMuted,
      fontSize: 14,
      fontWeight: '600',
    },
    filterChipTextActive: {
      color: theme.primaryBtnLabel,
    },
    filterHeartIcon: { marginRight: 6 },
    empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 },
    emptyTitle: {
      color: theme.text,
      fontSize: 18,
      fontWeight: '600',
      marginTop: 16,
    },
    emptySub: {
      color: theme.textMuted,
      fontSize: 15,
      textAlign: 'center',
      marginTop: 8,
      lineHeight: 22,
    },
    row: { marginBottom: 10, borderRadius: 16, overflow: 'hidden' },
    rowPressed: { opacity: 0.92 },
    rowGradient: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 10,
      paddingLeft: 14,
      paddingRight: 10,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.border,
      ...Platform.select({
        web: {
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
        },
        default: {},
      }),
    },
    rowPlayHit: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      minWidth: 0,
      paddingVertical: 4,
    },
    favHit: {
      padding: 8,
      justifyContent: 'center',
      alignItems: 'center',
    },
    favHitPressed: { opacity: 0.75 },
    rowIcon: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: theme.rowIconBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    rowText: { flex: 1, minWidth: 0 },
    rowTitle: { color: theme.text, fontSize: 16, fontWeight: '600' },
    rowMeta: { color: theme.textMuted, fontSize: 13, marginTop: 2 },
    miniWrap: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: 16,
    },
    miniBlur: {
      borderRadius: 20,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: theme.border,
    },
    miniRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 10,
      paddingHorizontal: 12,
    },
    miniTap: { flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 0 },
    miniArt: {
      width: 52,
      height: 52,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    miniText: { flex: 1, marginLeft: 12, minWidth: 0 },
    miniTitle: { color: theme.text, fontSize: 16, fontWeight: '600' },
    miniSub: { color: theme.textMuted, fontSize: 13, marginTop: 2 },
    miniPlay: { padding: 4 },
    modalRoot: { flex: 1 },
    modalSafe: { flex: 1, paddingHorizontal: 24 },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 24,
    },
    modalHeaderTitle: { color: theme.textMuted, fontSize: 14, fontWeight: '600' },
    modalFavBtn: { width: 28, alignItems: 'flex-end' },
    artLarge: { alignItems: 'center', marginBottom: 28 },
    artLargeInner: {
      width: 260,
      height: 260,
      borderRadius: 32,
      alignItems: 'center',
      justifyContent: 'center',
    },
    fullTitle: {
      color: theme.text,
      fontSize: 24,
      fontWeight: '700',
      textAlign: 'center',
    },
    fullArtist: {
      color: theme.textMuted,
      fontSize: 16,
      textAlign: 'center',
      marginTop: 8,
      marginBottom: 32,
    },
    seekSection: { marginBottom: 8 },
    seekBarBg: {
      height: 6,
      borderRadius: 3,
      backgroundColor: theme.seekTrackBg,
      overflow: 'hidden',
      justifyContent: 'center',
    },
    seekBarPress: {
      ...StyleSheet.absoluteFillObject,
      zIndex: 2,
    },
    seekFill: {
      position: 'absolute',
      left: 0,
      top: 0,
      bottom: 0,
      backgroundColor: theme.accent2,
      borderRadius: 3,
      zIndex: 1,
    },
    timeRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 8,
    },
    timeText: { color: theme.textMuted, fontSize: 12 },
    controls: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 36,
      marginTop: 28,
    },
    ctrlBtn: { padding: 8 },
    playMain: {
      width: 76,
      height: 76,
      borderRadius: 38,
      backgroundColor: theme.accent2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ctrlBtnSecondary: {
      padding: 12,
      justifyContent: 'center',
      alignItems: 'center',
    },
    repeatBadgeContainer: {
      position: 'relative',
    },
    repeatOneBadge: {
      position: 'absolute',
      right: -6,
      top: -6,
      backgroundColor: theme.accent2,
      borderRadius: 6,
      width: 13,
      height: 13,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1.5,
      borderColor: theme.bg,
    },
    repeatOneText: {
      color: theme.primaryBtnLabel,
      fontSize: 8,
      fontWeight: 'bold',
      marginTop: -2,
    },
    modalErrorBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginHorizontal: 16,
      marginTop: -16,
      marginBottom: 20,
      padding: 12,
      borderRadius: 12,
      backgroundColor: theme.warnBg,
      borderWidth: 1,
      borderColor: theme.warnBorder,
      alignSelf: 'center',
    },
    modalErrorText: {
      color: theme.warnText,
      fontSize: 13,
      fontWeight: '500',
    },
  });
}
