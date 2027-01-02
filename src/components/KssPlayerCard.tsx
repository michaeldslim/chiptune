import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import { kssSongsFromPlaylist, type KssSongInfo } from '../audio/kssEngine';
import type { KssMixMode } from '../audio/kssFormat';
import { useI18n } from '../i18n/I18nProvider';
import type { KssTrack } from '../kss/kssLibrary';
import type { ThemeColors } from '../theme/themes';
import { useTheme } from '../theme/ThemeProvider';
import { useThemedStyles } from '../theme/useThemedStyles';
import { PreviewVolumeBar } from './PreviewVolumeBar';

type PlayingKss = {
  id: string;
  mode: KssMixMode;
  song: number;
};

type SongState = KssSongInfo[] | 'loading' | 'error';

type Props = {
  tracks: KssTrack[];
  playing: PlayingKss | null;
  busy: boolean;
  status?: string | null;
  volume: number;
  loop: boolean;
  songsById: Record<string, SongState>;
  onAdd: () => void;
  onPlay: (id: string, mode: KssMixMode, song: number) => void;
  onRemove: (id: string) => void;
  onVolumeChange: (value: number) => void;
  onLoopChange: (loop: boolean) => void;
  onNeedSongs: (id: string) => void | Promise<void>;
};

const MIX_MODES: KssMixMode[] = ['all', 'psg', 'scc'];

export function KssPlayerCard({
  tracks,
  playing,
  busy,
  status,
  volume,
  loop,
  songsById,
  onAdd,
  onPlay,
  onRemove,
  onVolumeChange,
  onLoopChange,
  onNeedSongs,
}: Props) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [cardOpen, setCardOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [modeById, setModeById] = useState<Record<string, KssMixMode>>({});
  const [showAllById, setShowAllById] = useState<Record<string, boolean>>({});

  const toggleCard = () => {
    setCardOpen((v) => !v);
    setOpenId(null);
  };

  const openTrack = (id: string, currentlyOpen: boolean) => {
    setOpenId(currentlyOpen ? null : id);
  };

  useEffect(() => {
    if (openId) onNeedSongs(openId);
  }, [openId, onNeedSongs]);

  return (
    <View style={styles.wrap}>
      <Pressable style={styles.cardHead} onPress={toggleCard} testID="kss-card">
        <View style={styles.headerCopy}>
          <Text style={styles.title}>{t('kss.title')}</Text>
          <Text style={styles.hint}>
            {cardOpen ? t('kss.cardOpenHint') : t('kss.cardClosedHint')}
          </Text>
        </View>
        <Text style={styles.chevron}>{cardOpen ? '▾' : '▸'}</Text>
      </Pressable>

      {cardOpen && (
        <>
          <Pressable
            style={styles.addBtn}
            testID="kss-add"
            onPress={onAdd}
            disabled={busy}
          >
            <Text style={styles.addBtnText}>{t('kss.add')}</Text>
          </Pressable>
          <Text style={styles.hint}>{t('kss.addHint')}</Text>

          {status ? <Text style={styles.status}>{status}</Text> : null}

          <PreviewVolumeBar
            value={volume}
            onChange={onVolumeChange}
            label={t('kss.volume')}
            trailing={
              <Pressable
                style={[styles.loopToggle, loop && styles.loopToggleActive]}
                onPress={() => onLoopChange(!loop)}
                disabled={busy}
                accessibilityRole="button"
                accessibilityState={{ selected: loop }}
                accessibilityLabel={t('kss.loop')}
                hitSlop={8}
              >
                <RepeatLoopIcon active={loop} color={loop ? colors.accent : colors.textDim} />
              </Pressable>
            }
          />

          {tracks.length === 0 ? (
            <Text style={styles.empty}>{t('kss.empty')}</Text>
          ) : (
            tracks.map((track) => {
              const isActive = playing?.id === track.id;
              const open = openId === track.id;
              const mode = modeById[track.id] ?? playing?.mode ?? 'all';
              const playlistSongs = track.playlist?.length
                ? kssSongsFromPlaylist(track.playlist)
                : null;
              const songs = Array.isArray(songsById[track.id])
                ? songsById[track.id]
                : (playlistSongs ?? songsById[track.id]);
              const songInfos = Array.isArray(songs) ? songs : [];
              const hasPlaylist = !!playlistSongs || songInfos.some((item) => !!item.title);
              const showAll = !!showAllById[track.id];
              const longSongs = songInfos.filter((item) => item.long);
              const visibleSongs =
                hasPlaylist || showAll || longSongs.length === 0 ? songInfos : longSongs;
              return (
                <View key={track.id} style={styles.item}>
                  <Pressable
                    style={styles.header}
                    onPress={() => openTrack(track.id, open)}
                  >
                    <View style={styles.headerCopy}>
                      <Text style={styles.itemTitle}>{track.name}</Text>
                      <Text style={styles.itemSub}>{track.fileName}</Text>
                    </View>
                    <Text style={styles.chevron}>{open ? '▾' : '▸'}</Text>
                  </Pressable>
                  {open && (
                    <View style={styles.body}>
                      <Text style={styles.bodyHint}>{t('kss.mixHint')}</Text>
                      <View style={styles.mixRow}>
                        {MIX_MODES.map((mix) => {
                          const active = mode === mix;
                          return (
                            <Pressable
                              key={mix}
                              style={[styles.mixChip, active && styles.mixChipActive]}
                              onPress={() => {
                                setModeById((prev) => ({ ...prev, [track.id]: mix }));
                              }}
                            >
                              <Text style={[styles.mixChipText, active && styles.mixChipTextActive]}>
                                {t(`kss.mix.${mix}`)}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                      <Text style={styles.bodyHint}>
                        {hasPlaylist ? t('kss.playlistHint') : t('kss.songHint')}
                      </Text>
                      {songs === 'loading' || songs === undefined ? (
                        <Text style={styles.bodyHint}>{t('kss.songScanning')}</Text>
                      ) : songs === 'error' ? (
                        <Text style={styles.bodyHint}>{t('errors.kss_engine_failed')}</Text>
                      ) : songInfos.length === 0 ? (
                        <Text style={styles.bodyHint}>{t('kss.songEmpty')}</Text>
                      ) : (
                        <>
                          {hasPlaylist ? null : (
                            <View style={styles.songFilterRow}>
                              <Text style={styles.bodyHint}>
                                {t('kss.songCount', {
                                  shown: visibleSongs.length,
                                  total: songInfos.length,
                                })}
                              </Text>
                              {longSongs.length > 0 && longSongs.length < songInfos.length ? (
                                <Pressable
                                  onPress={() => {
                                    setShowAllById((prev) => ({
                                      ...prev,
                                      [track.id]: !showAll,
                                    }));
                                  }}
                                >
                                  <Text style={styles.filterToggle}>
                                    {showAll ? t('kss.songShowLong') : t('kss.songShowAll')}
                                  </Text>
                                </Pressable>
                              ) : null}
                            </View>
                          )}
                          {visibleSongs.map((item) => {
                            const rowActive =
                              isActive && playing?.mode === mode && playing?.song === item.song;
                            const playLabel = rowActive ? t('common.stop') : t('common.listen');
                            return (
                              <View
                                key={item.song}
                                style={[styles.playlistRow, rowActive && styles.mixChipActive]}
                              >
                                <Text style={styles.playlistSong}>{item.song}</Text>
                                {item.title ? (
                                  <Text
                                    style={[
                                      styles.playlistTitle,
                                      rowActive && styles.mixChipTextActive,
                                    ]}
                                  >
                                    {item.title}
                                  </Text>
                                ) : (
                                  <View style={styles.playlistTitle} />
                                )}
                                {item.duration ? (
                                  <Text
                                    style={[
                                      styles.playlistDuration,
                                      rowActive && styles.mixChipTextActive,
                                    ]}
                                  >
                                    {item.duration}
                                  </Text>
                                ) : null}
                                <Pressable
                                  style={[styles.rowPlay, rowActive && styles.rowPlayActive]}
                                  onPress={() => {
                                    onPlay(track.id, mode, item.song);
                                  }}
                                  disabled={busy}
                                  accessibilityLabel={playLabel}
                                >
                                  <Text style={styles.rowPlayText}>
                                    {rowActive ? '■' : '▶'}
                                  </Text>
                                </Pressable>
                              </View>
                            );
                          })}
                        </>
                      )}
                      <View style={styles.actions}>
                        <Pressable
                          style={styles.remove}
                          onPress={() => {
                            onRemove(track.id);
                          }}
                          disabled={busy}
                        >
                          <Text style={styles.removeText}>{t('kss.remove')}</Text>
                        </Pressable>
                      </View>
                    </View>
                  )}
                </View>
              );
            })
          )}
        </>
      )}
    </View>
  );
}

function RepeatLoopIcon({ active, color }: { active: boolean; color: string }) {
  const spin = useMemo(() => new Animated.Value(0), []);

  useEffect(() => {
    if (!active) {
      spin.stopAnimation();
      spin.setValue(0);
      return;
    }
    const animation = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 2000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    animation.start();
    return () => animation.stop();
  }, [active, spin]);

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={repeatIcon.wrap}>
      <Animated.View style={[repeatIcon.glyph, active && { transform: [{ rotate }] }]}>
        <View style={[repeatIcon.topArc, { borderColor: color }]} />
        <View style={[repeatIcon.bottomArc, { borderColor: color }]} />
        <View style={[repeatIcon.arrowTop, { borderLeftColor: color }]} />
        <View style={[repeatIcon.arrowBottom, { borderRightColor: color }]} />
      </Animated.View>
    </View>
  );
}

const REPEAT_SIZE = 18;
const REPEAT_RADIUS = REPEAT_SIZE / 2;
const REPEAT_STROKE = 1.6;

const repeatIcon = StyleSheet.create({
  wrap: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  glyph: { width: REPEAT_SIZE, height: REPEAT_SIZE },
  topArc: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: REPEAT_SIZE,
    height: REPEAT_RADIUS,
    borderTopLeftRadius: REPEAT_RADIUS,
    borderTopRightRadius: REPEAT_RADIUS,
    borderTopWidth: REPEAT_STROKE,
    borderLeftWidth: REPEAT_STROKE,
    borderRightWidth: REPEAT_STROKE,
    borderBottomWidth: 0,
  },
  bottomArc: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: REPEAT_SIZE,
    height: REPEAT_RADIUS,
    borderBottomLeftRadius: REPEAT_RADIUS,
    borderBottomRightRadius: REPEAT_RADIUS,
    borderBottomWidth: REPEAT_STROKE,
    borderLeftWidth: REPEAT_STROKE,
    borderRightWidth: REPEAT_STROKE,
    borderTopWidth: 0,
  },
  arrowTop: {
    position: 'absolute',
    top: REPEAT_RADIUS - 3.2,
    right: -1,
    width: 0,
    height: 0,
    borderTopWidth: 3.2,
    borderBottomWidth: 3.2,
    borderLeftWidth: 4.5,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  arrowBottom: {
    position: 'absolute',
    bottom: REPEAT_RADIUS - 3.2,
    left: -1,
    width: 0,
    height: 0,
    borderTopWidth: 3.2,
    borderBottomWidth: 3.2,
    borderRightWidth: 4.5,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
});

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: {
      backgroundColor: colors.card,
      borderRadius: 12,
      padding: 12,
      gap: 8,
    },
    cardHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    title: { color: colors.text, fontWeight: '700' },
    hint: { color: colors.textDim, fontSize: 11, marginTop: 2 },
    addBtn: {
      alignSelf: 'flex-start',
      backgroundColor: colors.accent,
      borderRadius: 8,
      paddingVertical: 8,
      paddingHorizontal: 12,
    },
    addBtnText: { color: colors.onAccent, fontWeight: '800', fontSize: 12 },
    empty: { color: colors.textDim, fontSize: 12 },
    status: { color: colors.accent, fontSize: 12 },
    item: {
      backgroundColor: colors.bg,
      borderRadius: 10,
      overflow: 'hidden',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 10,
      paddingHorizontal: 12,
      gap: 8,
    },
    headerCopy: { flex: 1 },
    itemTitle: { color: colors.text, fontWeight: '700', fontSize: 14 },
    itemSub: { color: colors.textDim, fontSize: 11, marginTop: 2 },
    chevron: { color: colors.accent, fontSize: 16, fontWeight: '700' },
    body: { paddingHorizontal: 12, paddingBottom: 12, gap: 10 },
    bodyHint: { color: colors.textDim, fontSize: 11 },
    songFilterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    filterToggle: { color: colors.accent, fontWeight: '700', fontSize: 12 },
    playlistRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 8,
      paddingHorizontal: 10,
      borderRadius: 8,
      backgroundColor: colors.card,
      marginBottom: 6,
    },
    playlistSong: { color: colors.textDim, fontWeight: '700', fontSize: 12, minWidth: 28 },
    playlistTitle: { color: colors.text, fontWeight: '700', fontSize: 12, flex: 1 },
    playlistDuration: { color: colors.textDim, fontWeight: '700', fontSize: 12 },
    rowPlay: {
      minWidth: 36,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 6,
      paddingHorizontal: 8,
      borderRadius: 8,
      backgroundColor: colors.accent,
    },
    rowPlayActive: { backgroundColor: colors.danger },
    rowPlayText: { color: colors.onAccent, fontWeight: '800', fontSize: 12 },
    loopToggle: {
      minWidth: 32,
      minHeight: 28,
      paddingHorizontal: 6,
      paddingVertical: 4,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: 'transparent',
    },
    loopToggleActive: {
      borderColor: colors.accent,
      backgroundColor: colors.elevated,
    },
    mixRow: { flexDirection: 'row', gap: 6 },
    mixChip: {
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: 8,
      backgroundColor: colors.card,
    },
    mixChipActive: { borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.elevated },
    mixChipText: { color: colors.textDim, fontWeight: '700', fontSize: 12 },
    mixChipTextActive: { color: colors.accent },
    actions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    remove: {
      paddingVertical: 8,
      paddingHorizontal: 8,
    },
    removeText: { color: colors.danger, fontWeight: '700', fontSize: 12 },
  });
}
