import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';

import { ChordEditor } from '../components/ChordEditor';
import { ChordPad } from '../components/ChordPad';
import { HumRecorder } from '../components/HumRecorder';
import { KssPlayerCard } from '../components/KssPlayerCard';
import { MelodyEditor } from '../components/MelodyEditor';
import { PresetPicker } from '../components/PresetPicker';
import { PreviewVolumeBar } from '../components/PreviewVolumeBar';
import { ProgressionAccordion } from '../components/ProgressionAccordion';
import {
  addKssPlaybackFinishedListener,
  kssSongsFromPlaylist,
  pauseKssLive,
  playKssLive,
  resumeKssLive,
  scanKssSongs,
  setKssLiveVolume,
  stopKssLive,
  type KssSongInfo,
} from '../audio/kssEngine';
import type { KssMixMode } from '../audio/kssFormat';
import type { ChiptunePresetId, ChordEvent, NoteEvent } from '../audio/types';
import {
  playUriLoop,
  preparePlaybackMode,
  setPlaybackVolume,
  stopPlayback,
} from '../audio/playback';
import { useHumCapture } from '../hooks/useHumCapture';
import {
  LOOP_DURATION_SEC,
  renderChordLoopWav,
  renderLoopWav,
  saveWavToLibrary,
  shareWav,
} from '../export/exportLoop';
import { AppError } from '../i18n/AppError';
import { useI18n } from '../i18n/I18nProvider';
import type { TranslationKey } from '../i18n/locales/ko';
import {
  loadKssLibrary,
  pickKssFiles,
  removeKssTrack,
  type KssTrack,
} from '../kss/kssLibrary';
import { CHIP_PRESETS } from '../presets/chiptunePresets';
import { useTheme } from '../theme/ThemeProvider';
import type { ThemeColors } from '../theme/themes';
import { useThemedStyles } from '../theme/useThemedStyles';
import { SettingsScreen } from './SettingsScreen';

type InputMode = 'hum' | 'chords';

const MIN_OCTAVE = -2;
const MAX_OCTAVE = 2;
const DEFAULT_PREVIEW_VOLUME = 0.6;

type StatusMessage = {
  key: TranslationKey;
  params?: Record<string, string | number>;
};

export function CreateScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [mode, setMode] = useState<InputMode>('hum');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [preset, setPreset] = useState<ChiptunePresetId>('piano');
  const [bpm, setBpm] = useState(120);
  const [octave, setOctave] = useState(0);
  const [melody, setMelody] = useState<NoteEvent[]>([]);
  const [chords, setChords] = useState<ChordEvent[]>([]);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<StatusMessage | null>(null);
  const [chordsVisible, setChordsVisible] = useState(true);
  const [kssTracks, setKssTracks] = useState<KssTrack[]>([]);
  const [playingKss, setPlayingKss] = useState<{
    id: string;
    mode: KssMixMode;
    song: number;
  } | null>(null);
  const [kssSongsById, setKssSongsById] = useState<
    Record<string, KssSongInfo[] | 'loading' | 'error'>
  >({});
  const [kssPaused, setKssPaused] = useState(false);
  const [previewVolume, setPreviewVolume] = useState(DEFAULT_PREVIEW_VOLUME);
  const [kssVolume, setKssVolume] = useState(DEFAULT_PREVIEW_VOLUME);
  const renderCacheRef = useRef(new Map<string, string>());
  const humHoldingRef = useRef(false);
  const kssSongScanRef = useRef(new Set<string>());
  const playingKssRef = useRef(playingKss);
  const kssPausedRef = useRef(kssPaused);
  const kssTracksRef = useRef(kssTracks);

  const { startHum, stopHum, liveMidi, isCapturing, error: captureError } = useHumCapture();
  const captureErrorMessage = captureError
    ? t(`errors.${captureError}` as TranslationKey)
    : null;

  const statusText = statusMsg ? t(statusMsg.key, statusMsg.params) : null;

  const clearStatus = useCallback(() => setStatusMsg(null), []);

  const showStatus = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) => {
      setStatusMsg(params ? { key, params } : { key });
    },
    [],
  );

  const showError = useCallback((e: unknown) => {
    if (e instanceof AppError) {
      setStatusMsg({ key: `errors.${e.code}` as TranslationKey });
    } else {
      setStatusMsg({ key: 'errors.generic' });
    }
  }, []);

  const player = useAudioPlayer(null);
  const playerStatus = useAudioPlayerStatus(player);
  const isPlaying = playerStatus.playing || (!!playingKss && !kssPaused);

  useEffect(() => {
    playingKssRef.current = playingKss;
    kssPausedRef.current = kssPaused;
    kssTracksRef.current = kssTracks;
  }, [playingKss, kssPaused, kssTracks]);

  useEffect(() => {
    const sub = addKssPlaybackFinishedListener(() => {
      if (kssPausedRef.current) return;
      const current = playingKssRef.current;
      if (!current) return;
      const track = kssTracksRef.current.find((item) => item.id === current.id);
      const songLabel =
        track?.playlist?.find((entry) => entry.song === current.song)?.title ?? String(current.song);
      stopKssLive();
      setPlayingKss(null);
      setKssPaused(false);
      if (track) {
        showStatus('kss.finished', { name: track.name, song: songLabel });
      }
    });
    return () => sub.remove();
  }, [showStatus]);

  useEffect(() => {
    let cancelled = false;
    void loadKssLibrary().then((tracks) => {
      if (!cancelled) {
        setKssTracks((current) => {
          if (current.length === 0) return tracks;
          return current.map((track) => {
            const loaded = tracks.find((item) => item.id === track.id);
            return loaded ? { ...track, playlist: loaded.playlist ?? track.playlist } : track;
          });
        });
        setKssSongsById((current) => {
          const next = { ...current };
          for (const track of tracks) {
            if (!track.playlist?.length) continue;
            next[track.id] = kssSongsFromPlaylist(track.playlist);
            kssSongScanRef.current.add(track.id);
          }
          return next;
        });
      }
    });
    return () => {
      cancelled = true;
      stopKssLive();
    };
  }, []);

  const onPreviewVolumeChange = useCallback(
    (value: number) => {
      setPreviewVolume(value);
      if (!playingKss) setPlaybackVolume(player, value);
    },
    [player, playingKss],
  );

  const onKssVolumeChange = useCallback(
    (value: number) => {
      setKssVolume(value);
      if (playingKss) setKssLiveVolume(value);
    },
    [playingKss],
  );

  const noteCount = melody.length;
  const hasChords = chords.length > 0;
  const canPreview = mode === 'chords' ? hasChords : melody.length > 0;

  const bumpBpm = (delta: number) => setBpm((b) => Math.min(180, Math.max(80, b + delta)));

  const stopPreview = useCallback(() => {
    stopKssLive();
    stopPlayback(player);
    setPlayingKss(null);
    setKssPaused(false);
    showStatus('status.previewStopped');
  }, [player, showStatus]);

  const cacheKey = (
    notes: NoteEvent[],
    nextBpm: number,
    presetId: ChiptunePresetId,
    nextOctave: number,
  ) =>
    `v17|${presetId}|${nextBpm}|${nextOctave}|${notes.map((n) => `${n.midi}:${n.startSec}:${n.durationSec}`).join(',')}`;

  const renderCached = useCallback(
    async (
      notes: NoteEvent[],
      nextBpm: number,
      presetId: ChiptunePresetId,
      nextOctave: number,
    ) => {
      const key = cacheKey(notes, nextBpm, presetId, nextOctave);
      const hit = renderCacheRef.current.get(key);
      if (hit) return hit;
      const { uri } = await renderLoopWav(notes, nextBpm, presetId, nextOctave);
      renderCacheRef.current.set(key, uri);
      return uri;
    },
    [],
  );

  const playMelody = useCallback(
    async (
      targetMelody: NoteEvent[],
      presetId: ChiptunePresetId,
      targetOctave: number = octave,
    ) => {
      if (targetMelody.length === 0) {
        showStatus('status.needInput');
        return;
      }
      setBusy(true);
      clearStatus();
      try {
        const uri = await renderCached(targetMelody, bpm, presetId, targetOctave);
        stopKssLive();
        await playUriLoop(player, uri, previewVolume);
        setPlayingKss(null);
        setKssPaused(false);
        showStatus('status.playingLoop', {
          preset: CHIP_PRESETS[presetId].label,
          sec: LOOP_DURATION_SEC,
        });
      } catch (e) {
        showError(e);
      } finally {
        setBusy(false);
      }
    },
    [bpm, octave, player, previewVolume, renderCached, showStatus, clearStatus, showError],
  );

  const playChords = useCallback(
    async (
      targetChords: ChordEvent[],
      presetId: ChiptunePresetId,
      targetOctave: number = octave,
    ) => {
      if (targetChords.length === 0) {
        showStatus('status.needChord');
        return;
      }
      setBusy(true);
      clearStatus();
      try {
        const key = `chords|v17|${presetId}|${bpm}|${targetOctave}|${targetChords.map((c) => c.id).join(',')}`;
        let uri = renderCacheRef.current.get(key);
        if (!uri) {
          uri = (await renderChordLoopWav(targetChords, bpm, presetId, targetOctave)).uri;
          renderCacheRef.current.set(key, uri);
        }
        stopKssLive();
        await playUriLoop(player, uri, previewVolume);
        setPlayingKss(null);
        setKssPaused(false);
        showStatus('status.playingChords', {
          preset: CHIP_PRESETS[presetId].label,
          sec: LOOP_DURATION_SEC,
        });
      } catch (e) {
        showError(e);
      } finally {
        setBusy(false);
      }
    },
    [bpm, octave, player, previewVolume, showStatus, clearStatus, showError],
  );

  const bumpOctave = useCallback(
    (delta: number) => {
      const next = Math.min(MAX_OCTAVE, Math.max(MIN_OCTAVE, octave + delta));
      if (next === octave) return;
      setOctave(next);
      if (mode === 'chords' && chords.length > 0) void playChords(chords, preset, next);
      else if (melody.length > 0) void playMelody(melody, preset, next);
    },
    [octave, melody, chords, mode, preset, playMelody, playChords],
  );

  const runPreview = useCallback(
    async (targetMelody: NoteEvent[] = melody) => {
      if (isPlaying) {
        stopPreview();
        return;
      }
      if (mode === 'chords') await playChords(chords, preset);
      else await playMelody(targetMelody, preset);
    },
    [melody, chords, mode, preset, isPlaying, stopPreview, playMelody, playChords],
  );

  const loadKssSongs = useCallback(
    async (trackId: string) => {
      const track = kssTracks.find((item) => item.id === trackId);
      if (!track) return;
      const playlist = track.playlist;
      if (playlist?.length) {
        kssSongScanRef.current.add(trackId);
        setKssSongsById((current) => ({
          ...current,
          [trackId]: kssSongsFromPlaylist(playlist),
        }));
        return;
      }
      if (kssSongScanRef.current.has(trackId)) return;
      kssSongScanRef.current.add(trackId);
      setKssSongsById((current) => ({ ...current, [trackId]: 'loading' }));
      try {
        const songs = await scanKssSongs(track);
        setKssSongsById((current) => {
          const latest = current[trackId];
          if (
            Array.isArray(latest) &&
            latest.some((item) => item.title) &&
            !songs.some((item) => item.title)
          ) {
            return current;
          }
          return { ...current, [trackId]: songs };
        });
      } catch {
        kssSongScanRef.current.delete(trackId);
        setKssSongsById((current) => {
          const latest = current[trackId];
          if (Array.isArray(latest) && latest.some((item) => item.title)) return current;
          return { ...current, [trackId]: 'error' };
        });
      }
    },
    [kssTracks],
  );

  const playKss = useCallback(
    async (trackId: string, mode: KssMixMode, song: number) => {
      const sameTrack =
        playingKss?.id === trackId && playingKss.mode === mode && playingKss.song === song;
      const track = kssTracks.find((item) => item.id === trackId);
      if (!track) {
        showError(new AppError('kss_missing'));
        return;
      }
      const songLabel =
        track.playlist?.find((entry) => entry.song === song)?.title ?? String(song);

      if (sameTrack && playingKss && !kssPaused) {
        pauseKssLive();
        setKssPaused(true);
        showStatus('kss.paused', {
          name: track.name,
          song: songLabel,
          mode: t(`kss.mix.${mode}`),
        });
        return;
      }

      if (sameTrack && kssPaused) {
        try {
          await preparePlaybackMode();
          resumeKssLive();
          setKssPaused(false);
          showStatus('kss.playing', {
            name: track.name,
            song: songLabel,
            mode: t(`kss.mix.${mode}`),
          });
        } catch (e) {
          showError(e);
        }
        return;
      }

      setBusy(true);
      clearStatus();
      try {
        const durationMs = track.playlist?.find((entry) => entry.song === song)?.durationMs ?? 0;
        stopPlayback(player);
        await preparePlaybackMode();
        await playKssLive(track, mode, song, durationMs, kssVolume);
        setPlayingKss({ id: track.id, mode, song });
        setKssPaused(false);
        showStatus('kss.playing', {
          name: track.name,
          song: songLabel,
          mode: t(`kss.mix.${mode}`),
        });
      } catch (e) {
        stopKssLive();
        setPlayingKss(null);
        setKssPaused(false);
        showError(e);
      } finally {
        setBusy(false);
      }
    },
    [
      kssPaused,
      playingKss,
      kssTracks,
      player,
      kssVolume,
      t,
      showStatus,
      clearStatus,
      showError,
    ],
  );

  const addKssFiles = useCallback(async () => {
    setBusy(true);
    clearStatus();
    try {
      const next = await pickKssFiles(kssTracks);
      setKssTracks(next.tracks);
      for (const track of next.tracks) {
        if (track.playlist?.length) kssSongScanRef.current.add(track.id);
      }
      setKssSongsById((current) => {
        const copy = { ...current };
        for (const track of next.tracks) {
          if (!track.playlist?.length) continue;
          copy[track.id] = kssSongsFromPlaylist(track.playlist);
        }
        return copy;
      });
      if (next.added > 0) showStatus('kss.added', { count: next.added });
      else if (next.playlists > 0) showStatus('kss.playlistAdded', { count: next.playlists });
    } catch (e) {
      showError(e instanceof AppError ? e : new AppError('kss_pick_failed'));
    } finally {
      setBusy(false);
    }
  }, [kssTracks, showStatus, clearStatus, showError]);

  const deleteKssTrack = useCallback(
    async (id: string) => {
      if (playingKss?.id === id) stopPreview();
      try {
        const next = await removeKssTrack(kssTracks, id);
        setKssTracks(next);
        kssSongScanRef.current.delete(id);
        setKssSongsById((current) => {
          const copy = { ...current };
          delete copy[id];
          return copy;
        });
      } catch (e) {
        showError(e);
      }
    },
    [kssTracks, playingKss, stopPreview, showError],
  );

  const onPresetPress = useCallback(
    (id: ChiptunePresetId) => {
      setPreset(id);
      if (mode === 'chords') {
        if (chords.length === 0) {
          showStatus('status.presetNeedChord', { preset: CHIP_PRESETS[id].label });
          return;
        }
        void playChords(chords, id);
        return;
      }
      if (melody.length === 0) {
        showStatus('status.presetNeedMelody', { preset: CHIP_PRESETS[id].label });
        return;
      }
      void playMelody(melody, id);
    },
    [melody, chords, mode, playMelody, playChords, showStatus],
  );

  const onHumFinished = useCallback(
    async (notes: NoteEvent[]) => {
      setMelody(notes);
      renderCacheRef.current.clear();
      if (notes.length > 0) {
        await playMelody(notes, preset);
      } else {
        await preparePlaybackMode();
        setBusy(false);
        showStatus('status.pitchFailed');
      }
    },
    [playMelody, preset, showStatus],
  );

  const runExport = useCallback(
    async (action: 'share' | 'save') => {
      if (mode === 'chords' ? chords.length === 0 : melody.length === 0) {
        showStatus(
          mode === 'chords' ? 'status.nothingToExportChords' : 'status.nothingToExportMelody',
        );
        return;
      }
      setBusy(true);
      clearStatus();
      try {
        const uri =
          mode === 'chords'
            ? (await renderChordLoopWav(chords, bpm, preset, octave)).uri
            : await renderCached(melody, bpm, preset, octave);
        if (action === 'share') await shareWav(uri, t('export.dialogTitle'));
        else await saveWavToLibrary(uri);
        showStatus(action === 'share' ? 'status.shared' : 'status.saved');
      } catch (e) {
        showError(e);
      } finally {
        setBusy(false);
      }
    },
    [melody, chords, mode, bpm, preset, octave, renderCached, t, showStatus, clearStatus, showError],
  );

  const updateMelody = useCallback(
    (next: NoteEvent[]) => {
      if (isPlaying) stopPreview();
      renderCacheRef.current.clear();
      setMelody(next);
      if (next.length === 0) {
        showStatus('status.melodyCleared');
      }
    },
    [isPlaying, stopPreview, showStatus],
  );

  const updateChords = useCallback(
    (next: ChordEvent[]) => {
      if (isPlaying) stopPreview();
      renderCacheRef.current.clear();
      setChords(next);
      if (next.length === 0) clearStatus();
      else showStatus('status.chordsPreview', { count: next.length });
    },
    [isPlaying, stopPreview, showStatus, clearStatus],
  );

  const modeTabs = useMemo(
    () => (
      <View style={styles.tabs}>
        <Pressable
          style={[styles.tab, mode === 'hum' && styles.tabActive]}
          onPress={() => setMode('hum')}
        >
          <Text style={[styles.tabText, mode === 'hum' && styles.tabTextActive]}>
            {t('create.tabHum')}
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tab, mode === 'chords' && styles.tabActive]}
          onPress={() => {
            if (mode === 'chords') setChordsVisible((v) => !v);
            else {
              setMode('chords');
              setChordsVisible(true);
            }
          }}
        >
          <Text style={[styles.tabText, mode === 'chords' && styles.tabTextActive]}>
            {t('create.tabChords')}
          </Text>
        </Pressable>
      </View>
    ),
    [mode, t, styles],
  );

  return (
    <>
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.brandRow}>
        <View style={styles.brandCol}>
          <Text style={styles.brand}>Chiptune Hum</Text>
          <Text style={styles.tagline}>{t('create.tagline')}</Text>
        </View>
        <Pressable
          style={styles.settingsBtn}
          onPress={() => setSettingsOpen(true)}
          accessibilityLabel={t('create.settingsA11y')}
        >
          <Text style={styles.settingsIcon}>⚙</Text>
        </Pressable>
      </View>

      {modeTabs}
      <PresetPicker value={preset} onChange={onPresetPress} disabled={busy || isCapturing} />
      <KssPlayerCard
        tracks={kssTracks}
        playing={playingKss}
        paused={kssPaused}
        busy={busy || isCapturing}
        status={statusText}
        volume={kssVolume}
        songsById={kssSongsById}
        onAdd={() => void addKssFiles()}
        onPlay={(id, mode, song) => void playKss(id, mode, song)}
        onRemove={(id) => void deleteKssTrack(id)}
        onVolumeChange={onKssVolumeChange}
        onNeedSongs={loadKssSongs}
      />

      <View style={styles.ctrlRow}>
        <Text style={styles.ctrlLabel}>
          {t('common.bpm')} {bpm}
        </Text>
        <View style={styles.ctrlBtns}>
          <Pressable style={styles.ctrlBtn} onPress={() => bumpBpm(-5)}>
            <Text style={styles.ctrlBtnText}>−</Text>
          </Pressable>
          <Pressable style={styles.ctrlBtn} onPress={() => bumpBpm(5)}>
            <Text style={styles.ctrlBtnText}>+</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.ctrlRow}>
        <View>
          <Text style={styles.ctrlLabel}>
            {t('common.octave')} {octave > 0 ? `+${octave}` : octave}
          </Text>
          <Text style={styles.ctrlHint}>{t('create.octaveHint')}</Text>
        </View>
        <View style={styles.ctrlBtns}>
          <Pressable
            style={[styles.ctrlBtn, octave === MIN_OCTAVE && styles.ctrlBtnDisabled]}
            onPress={() => bumpOctave(-1)}
            disabled={busy || octave === MIN_OCTAVE}
          >
            <Text style={styles.ctrlBtnText}>−</Text>
          </Pressable>
          <Pressable
            style={[styles.ctrlBtn, octave === MAX_OCTAVE && styles.ctrlBtnDisabled]}
            onPress={() => bumpOctave(1)}
            disabled={busy || octave === MAX_OCTAVE}
          >
            <Text style={styles.ctrlBtnText}>+</Text>
          </Pressable>
        </View>
      </View>

      {mode === 'hum' ? (
        <HumRecorder
          isCapturing={isCapturing}
          liveMidi={liveMidi}
          noteCount={noteCount}
          onPressIn={() => {
            humHoldingRef.current = true;
            void (async () => {
              const started = await startHum();
              if (!started || !humHoldingRef.current) return;
              stopKssLive();
              stopPlayback(player);
              setPlayingKss(null);
              setKssPaused(false);
            })();
          }}
          onPressOut={() => {
            humHoldingRef.current = false;
            void (async () => {
              setBusy(true);
              showStatus('status.analyzingHum');
              const { melody: notes } = await stopHum();
              await onHumFinished(notes);
            })();
          }}
        />
      ) : chordsVisible ? (
        <>
          <ChordPad chords={chords} onChange={updateChords} />
          <ProgressionAccordion
            onPick={(next) => {
              setChordsVisible(true);
              updateChords(next);
            }}
          />
        </>
      ) : (
        <Pressable style={styles.hiddenPad} onPress={() => setChordsVisible(true)}>
          <Text style={styles.hiddenPadText}>{t('create.chordPadHidden')}</Text>
        </Pressable>
      )}

      {mode === 'hum' ? (
        <MelodyEditor melody={melody} onChange={updateMelody} />
      ) : (
        <ChordEditor chords={chords} onChange={updateChords} />
      )}

      {(captureErrorMessage || statusText) && (
        <Text style={[styles.status, captureErrorMessage && styles.statusError]}>
          {captureErrorMessage ?? statusText}
        </Text>
      )}

      <View style={styles.actions}>
        <Pressable
          style={[styles.btn, isPlaying && styles.btnStop]}
          onPress={() => void runPreview()}
          disabled={busy || (!isPlaying && !canPreview)}
        >
          {busy ? (
            <ActivityIndicator color={colors.onAccent} />
          ) : (
            <Text style={styles.btnText} numberOfLines={1}>
              {isPlaying ? t('common.stop') : t('common.preview')}
            </Text>
          )}
        </Pressable>
        <Pressable style={styles.btnOutline} onPress={() => void runExport('share')} disabled={busy}>
          <Text style={styles.btnOutlineText} numberOfLines={1}>
            {t('common.shareWav')}
          </Text>
        </Pressable>
        <Pressable style={styles.btnOutline} onPress={() => void runExport('save')} disabled={busy}>
          <Text style={styles.btnOutlineText} numberOfLines={1}>
            {t('common.saveAlbum')}
          </Text>
        </Pressable>
      </View>

      <PreviewVolumeBar value={previewVolume} onChange={onPreviewVolumeChange} />

      <Text style={styles.legal}>{t('create.legal')}</Text>
    </ScrollView>

    <Modal
      visible={settingsOpen}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => setSettingsOpen(false)}
    >
      <SettingsScreen onClose={() => setSettingsOpen(false)} />
    </Modal>
    </>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 48, gap: 14 },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandCol: { flex: 1 },
  brand: { color: colors.accent, fontSize: 26, fontWeight: '900', letterSpacing: 0.5 },
  tagline: { color: colors.textDim, marginTop: 4 },
  settingsBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  settingsIcon: { color: colors.accent, fontSize: 22 },
  tabs: { flexDirection: 'row', gap: 8, marginTop: 4 },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.card,
    alignItems: 'center',
  },
  tabActive: { backgroundColor: colors.elevated, borderWidth: 1, borderColor: colors.accent },
  tabText: { color: colors.textDim, fontWeight: '600' },
  tabTextActive: { color: colors.accent },
  ctrlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 12,
  },
  ctrlLabel: { color: colors.text, fontWeight: '700' },
  ctrlHint: { color: colors.textDim, fontSize: 11, marginTop: 2 },
  ctrlBtns: { flexDirection: 'row', gap: 8 },
  ctrlBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlBtnDisabled: { opacity: 0.35 },
  ctrlBtnText: { color: colors.text, fontSize: 20, fontWeight: '700' },
  hiddenPad: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  hiddenPadText: { color: colors.textDim, fontSize: 13 },
  status: { color: colors.warn, fontSize: 13 },
  statusError: { color: colors.danger },
  actions: { flexDirection: 'row', gap: 6, marginTop: 8 },
  btn: {
    flex: 1,
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: colors.onAccent, fontWeight: '800', fontSize: 13 },
  btnStop: { backgroundColor: colors.danger },
  btnOutline: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnOutlineText: { color: colors.accent, fontWeight: '700', fontSize: 13 },
  legal: { color: colors.textDim, fontSize: 11, lineHeight: 16, marginTop: 8 },
  });
}