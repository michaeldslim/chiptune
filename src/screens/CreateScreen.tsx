import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { MelodyEditor } from '../components/MelodyEditor';
import { MsxDemoCard } from '../components/MsxDemoCard';
import { PresetPicker } from '../components/PresetPicker';
import { ProgressionAccordion } from '../components/ProgressionAccordion';
import type { ChiptunePresetId, ChordEvent, NoteEvent } from '../audio/types';
import { playUriLoop, stopPlayback } from '../audio/playback';
import { useHumCapture } from '../hooks/useHumCapture';
import {
  LOOP_DURATION_SEC,
  renderChordLoopWav,
  renderLoopWav,
  renderMsxDemoWav,
  saveWavToLibrary,
  shareWav,
} from '../export/exportLoop';
import { CHIP_PRESETS } from '../presets/chiptunePresets';
import { colors } from '../theme/colors';

type InputMode = 'hum' | 'chords';

const MIN_OCTAVE = -2;
const MAX_OCTAVE = 2;

export function CreateScreen() {
  const [mode, setMode] = useState<InputMode>('hum');
  const [preset, setPreset] = useState<ChiptunePresetId>('scc');
  const [bpm, setBpm] = useState(120);
  const [octave, setOctave] = useState(0);
  const [melody, setMelody] = useState<NoteEvent[]>([]);
  const [chords, setChords] = useState<ChordEvent[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [chordsVisible, setChordsVisible] = useState(true);
  const [playingDemo, setPlayingDemo] = useState<'psg' | 'scc' | null>(null);
  const renderCacheRef = useRef(new Map<string, string>());

  const { startHum, stopHum, liveMidi, isCapturing, error } = useHumCapture();

  const player = useAudioPlayer(null);
  const playerStatus = useAudioPlayerStatus(player);
  const isPlaying = playerStatus.playing;

  const noteCount = melody.length;
  const hasChords = chords.length > 0;
  const canPreview = mode === 'chords' ? hasChords : melody.length > 0;

  const bumpBpm = (delta: number) => setBpm((b) => Math.min(180, Math.max(80, b + delta)));

  const stopPreview = useCallback(() => {
    stopPlayback(player);
    setPlayingDemo(null);
    setStatus('프리뷰 정지');
  }, [player]);

  const cacheKey = (
    notes: NoteEvent[],
    nextBpm: number,
    presetId: ChiptunePresetId,
    nextOctave: number,
  ) =>
    `v7|${presetId}|${nextBpm}|${nextOctave}|${notes.map((n) => `${n.midi}:${n.startSec}:${n.durationSec}`).join(',')}`;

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
        setStatus('먼저 흥얼거리거나 코드를 입력해 주세요');
        return;
      }
      setBusy(true);
      setStatus(null);
      try {
        const uri = await renderCached(targetMelody, bpm, presetId, targetOctave);
        await playUriLoop(player, uri);
        setPlayingDemo(null);
        setStatus(`${CHIP_PRESETS[presetId].label} 버전 · ${LOOP_DURATION_SEC}초 루프 재생 중`);
      } catch (e) {
        setStatus(e instanceof Error ? e.message : '렌더 실패');
      } finally {
        setBusy(false);
      }
    },
    [bpm, octave, player, renderCached],
  );

  const playChords = useCallback(
    async (
      targetChords: ChordEvent[],
      presetId: ChiptunePresetId,
      targetOctave: number = octave,
    ) => {
      if (targetChords.length === 0) {
        setStatus('코드를 하나 이상 눌러 주세요');
        return;
      }
      setBusy(true);
      setStatus(null);
      try {
        const key = `chords|${presetId}|${bpm}|${targetOctave}|${targetChords.map((c) => c.id).join(',')}`;
        let uri = renderCacheRef.current.get(key);
        if (!uri) {
          uri = (await renderChordLoopWav(targetChords, bpm, presetId, targetOctave)).uri;
          renderCacheRef.current.set(key, uri);
        }
        await playUriLoop(player, uri);
        setPlayingDemo(null);
        setStatus(`${CHIP_PRESETS[presetId].label} · 코드 진행 · ${LOOP_DURATION_SEC}초 루프 재생 중`);
      } catch (e) {
        setStatus(e instanceof Error ? e.message : '렌더 실패');
      } finally {
        setBusy(false);
      }
    },
    [bpm, octave, player],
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

  const playMsxDemo = useCallback(
    async (demoId: 'psg' | 'scc') => {
      if (isPlaying && playingDemo === demoId) {
        stopPreview();
        return;
      }
      setBusy(true);
      setStatus(null);
      try {
        const key = `msx-demo|${demoId}`;
        let uri = renderCacheRef.current.get(key);
        if (!uri) {
          uri = (await renderMsxDemoWav(demoId)).uri;
          renderCacheRef.current.set(key, uri);
        }
        await playUriLoop(player, uri);
        setPlayingDemo(demoId);
        setPreset(demoId === 'scc' ? 'scc' : 'msx');
        setStatus(`${demoId === 'scc' ? 'MSX SCC' : 'MSX PSG'} · 오리지널 데모 재생 중`);
      } catch (e) {
        setPlayingDemo(null);
        setStatus(e instanceof Error ? e.message : '데모 렌더 실패');
      } finally {
        setBusy(false);
      }
    },
    [isPlaying, playingDemo, stopPreview, player],
  );

  const onPresetPress = useCallback(
    (id: ChiptunePresetId) => {
      setPreset(id);
      if (mode === 'chords') {
        if (chords.length === 0) {
          setStatus(`${CHIP_PRESETS[id].label} 선택됨 — 먼저 코드를 눌러 주세요`);
          return;
        }
        void playChords(chords, id);
        return;
      }
      if (melody.length === 0) {
        setStatus(`${CHIP_PRESETS[id].label} 선택됨 — 먼저 멜로디를 만들어 주세요`);
        return;
      }
      void playMelody(melody, id);
    },
    [melody, chords, mode, playMelody, playChords],
  );

  const onHumFinished = useCallback(
    async (notes: NoteEvent[]) => {
      setMelody(notes);
      renderCacheRef.current.clear();
      if (notes.length > 0) {
        await playMelody(notes, preset);
      } else {
        setStatus('음정을 잡지 못했어요. 조금 더 크게 단음으로 흥얼해 보세요.');
      }
    },
    [playMelody, preset],
  );

  const runExport = useCallback(
    async (action: 'share' | 'save') => {
      if (mode === 'chords' ? chords.length === 0 : melody.length === 0) {
        setStatus(mode === 'chords' ? '내보낼 코드가 없습니다' : '내보낼 멜로디가 없습니다');
        return;
      }
      setBusy(true);
      setStatus(null);
      try {
        const uri =
          mode === 'chords'
            ? (await renderChordLoopWav(chords, bpm, preset, octave)).uri
            : await renderCached(melody, bpm, preset, octave);
        if (action === 'share') await shareWav(uri);
        else await saveWavToLibrary(uri);
        setStatus(
          action === 'share'
            ? '공유 시트를 열었습니다'
            : '앨범에 저장했습니다',
        );
      } catch (e) {
        setStatus(e instanceof Error ? e.message : '내보내기 실패');
      } finally {
        setBusy(false);
      }
    },
    [melody, chords, mode, bpm, preset, octave, renderCached],
  );

  const updateMelody = useCallback(
    (next: NoteEvent[]) => {
      if (isPlaying) stopPreview();
      renderCacheRef.current.clear();
      setMelody(next);
      if (next.length === 0) {
        setStatus('멜로디를 지웠습니다');
      }
    },
    [isPlaying, stopPreview],
  );

  const updateChords = useCallback(
    (next: ChordEvent[]) => {
      if (isPlaying) stopPreview();
      renderCacheRef.current.clear();
      setChords(next);
      if (next.length === 0) setStatus(null);
      else setStatus(`코드 ${next.length}개 — ▶ 프리뷰로 칩튠 확인`);
    },
    [isPlaying, stopPreview],
  );

  const modeTabs = useMemo(
    () => (
      <View style={styles.tabs}>
        <Pressable
          style={[styles.tab, mode === 'hum' && styles.tabActive]}
          onPress={() => setMode('hum')}
        >
          <Text style={[styles.tabText, mode === 'hum' && styles.tabTextActive]}>흥얼 ★</Text>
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
          <Text style={[styles.tabText, mode === 'chords' && styles.tabTextActive]}>코드</Text>
        </Pressable>
      </View>
    ),
    [mode],
  );

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <Text style={styles.brand}>Chiptune Hum</Text>
      <Text style={styles.tagline}>흥얼 또는 코드 → 8비트 10초 BGM (숏폼용)</Text>

      {modeTabs}
      <PresetPicker value={preset} onChange={onPresetPress} disabled={busy || isCapturing} />
      <MsxDemoCard
        playingId={isPlaying ? playingDemo : null}
        busy={busy || isCapturing}
        onPlay={(id) => void playMsxDemo(id)}
      />

      <View style={styles.ctrlRow}>
        <Text style={styles.ctrlLabel}>BPM {bpm}</Text>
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
            옥타브 {octave > 0 ? `+${octave}` : octave}
          </Text>
          <Text style={styles.ctrlHint}>리드 음역을 옥타브 단위로 올리고 내립니다</Text>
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
            if (isPlaying) stopPreview();
            void startHum();
          }}
          onPressOut={() => {
            void (async () => {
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
          <Text style={styles.hiddenPadText}>코드 패드가 숨겨져 있습니다 · 탭해서 다시 보기</Text>
        </Pressable>
      )}

      {mode === 'hum' ? (
        <MelodyEditor melody={melody} onChange={updateMelody} />
      ) : (
        <ChordEditor chords={chords} onChange={updateChords} />
      )}

      {(error || status) && (
        <Text style={[styles.status, error && styles.statusError]}>
          {error ?? status}
        </Text>
      )}

      <View style={styles.actions}>
        <Pressable
          style={[styles.btn, isPlaying && styles.btnStop]}
          onPress={() => void runPreview()}
          disabled={busy || (!isPlaying && !canPreview)}
        >
          {busy ? (
            <ActivityIndicator color={colors.bg} />
          ) : (
            <Text style={styles.btnText}>{isPlaying ? '■ 정지' : '▶ 프리뷰'}</Text>
          )}
        </Pressable>
        <Pressable style={styles.btnOutline} onPress={() => void runExport('share')} disabled={busy}>
          <Text style={styles.btnOutlineText}>공유 (WAV)</Text>
        </Pressable>
        <Pressable style={styles.btnOutline} onPress={() => void runExport('save')} disabled={busy}>
          <Text style={styles.btnOutlineText}>앨범 저장</Text>
        </Pressable>
      </View>

      <Text style={styles.legal}>
        앱에서 생성한 루프는 사용자 오리지널 BGM으로 편집 앱·숏폼에 사용할 수 있습니다.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 48, gap: 14 },
  brand: { color: colors.accent, fontSize: 26, fontWeight: '900', letterSpacing: 0.5 },
  tagline: { color: colors.textDim, marginBottom: 4 },
  tabs: { flexDirection: 'row', gap: 8, marginTop: 4 },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.card,
    alignItems: 'center',
  },
  tabActive: { backgroundColor: '#142338', borderWidth: 1, borderColor: colors.accent },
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
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  btn: {
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 20,
    minWidth: 100,
    alignItems: 'center',
  },
  btnText: { color: colors.bg, fontWeight: '800' },
  btnStop: { backgroundColor: colors.danger },
  btnOutline: {
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.accentMuted,
  },
  btnOutlineText: { color: colors.accent, fontWeight: '700' },
  legal: { color: colors.textDim, fontSize: 11, lineHeight: 16, marginTop: 8 },
});