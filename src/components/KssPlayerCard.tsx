import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { KssMixMode } from '../audio/kssFormat';
import { useI18n } from '../i18n/I18nProvider';
import type { KssTrack } from '../kss/kssLibrary';
import type { ThemeColors } from '../theme/themes';
import { useThemedStyles } from '../theme/useThemedStyles';
import { hapticTap } from '../utils/haptics';
import { PreviewVolumeBar } from './PreviewVolumeBar';

type PlayingKss = {
  id: string;
  mode: KssMixMode;
};

type Props = {
  tracks: KssTrack[];
  playing: PlayingKss | null;
  paused: boolean;
  busy: boolean;
  status?: string | null;
  volume: number;
  onAdd: () => void;
  onPlay: (id: string, mode: KssMixMode) => void;
  onRemove: (id: string) => void;
  onVolumeChange: (value: number) => void;
};

const MIX_MODES: KssMixMode[] = ['all', 'psg', 'scc'];

export function KssPlayerCard({
  tracks,
  playing,
  paused,
  busy,
  status,
  volume,
  onAdd,
  onPlay,
  onRemove,
  onVolumeChange,
}: Props) {
  const { t } = useI18n();
  const styles = useThemedStyles(createStyles);
  const [cardOpen, setCardOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [modeById, setModeById] = useState<Record<string, KssMixMode>>({});

  const orderedTracks = useMemo(() => {
    if (!playing) return tracks;
    const current = tracks.find((track) => track.id === playing.id);
    if (!current) return tracks;
    return [current, ...tracks.filter((track) => track.id !== playing.id)];
  }, [playing, tracks]);

  const toggleCard = () => {
    setCardOpen((v) => !v);
    setOpenId(null);
  };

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
            onPress={() => {
              hapticTap();
              onAdd();
            }}
            disabled={busy}
          >
            <Text style={styles.addBtnText}>{t('kss.add')}</Text>
          </Pressable>

          {status ? <Text style={styles.status}>{status}</Text> : null}

          <PreviewVolumeBar value={volume} onChange={onVolumeChange} label={t('kss.volume')} />

          {orderedTracks.length === 0 ? (
            <Text style={styles.empty}>{t('kss.empty')}</Text>
          ) : (
            orderedTracks.map((track) => {
              const isActive = playing?.id === track.id;
              const open = openId === track.id || isActive;
              const mode = modeById[track.id] ?? playing?.mode ?? 'all';
              const sameMode = isActive && playing?.mode === mode;
              const actionLabel = sameMode
                ? paused
                  ? t('common.resume')
                  : t('common.pause')
                : t('common.listen');
              return (
                <View key={track.id} style={styles.item}>
                  <Pressable
                    style={styles.header}
                    onPress={() => setOpenId(open ? null : track.id)}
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
                                hapticTap();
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
                      <View style={styles.actions}>
                        <Pressable
                          style={[styles.apply, sameMode && !paused && styles.applyStop]}
                          onPress={() => {
                            hapticTap();
                            onPlay(track.id, mode);
                          }}
                          disabled={busy}
                        >
                          <Text style={styles.applyText}>{actionLabel}</Text>
                        </Pressable>
                        <Pressable
                          style={styles.remove}
                          onPress={() => {
                            hapticTap();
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
    apply: {
      backgroundColor: colors.accent,
      borderRadius: 8,
      paddingVertical: 8,
      paddingHorizontal: 12,
    },
    applyStop: { backgroundColor: colors.danger },
    applyText: { color: colors.onAccent, fontWeight: '800', fontSize: 12 },
    remove: {
      paddingVertical: 8,
      paddingHorizontal: 8,
    },
    removeText: { color: colors.danger, fontWeight: '700', fontSize: 12 },
  });
}
