import { useCallback, useRef, useState } from 'react';
import {
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioStream,
  type AudioStreamBuffer,
} from 'expo-audio';

import {
  detectPitchMidiFloat,
  stabilizePitchFrames,
  type PitchFrame,
} from '../audio/pitchYin';
import { melodyFromPitchFrames } from '../audio/melodyFromPitch';
import type { ErrorCode } from '../i18n/AppError';
import { AppError } from '../i18n/AppError';
import type { NoteEvent } from '../audio/types';

const WINDOW = 2048;
const LIVE_UI_MS = 80;

type CapturePhase = 'idle' | 'starting' | 'recording' | 'stopping';

export type HumCaptureState = {
  isCapturing: boolean;
  liveMidi: number | null;
  lastMelody: NoteEvent[];
  error: ErrorCode | null;
};

async function waitUntilStreaming(
  isStreaming: () => boolean,
  timeoutMs = 1500,
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (isStreaming()) return;
    await new Promise((r) => setTimeout(r, 30));
  }
  throw new AppError('mic_stream_failed');
}

function pushWindow(window: Float32Array, filled: number, mono: Float32Array): number {
  if (mono.length >= WINDOW) {
    window.set(mono.subarray(mono.length - WINDOW));
    return WINDOW;
  }
  window.copyWithin(0, mono.length);
  window.set(mono, WINDOW - mono.length);
  return Math.min(WINDOW, filled + mono.length);
}

export function useHumCapture() {
  const framesRef = useRef<PitchFrame[]>([]);
  const pcmChunksRef = useRef<Float32Array[]>([]);
  const windowRef = useRef(new Float32Array(WINDOW));
  const filledRef = useRef(0);
  const samplesRef = useRef(0);
  const lastAnalyzeSampleRef = useRef(0);
  const lastLiveUiRef = useRef(0);
  const sampleRateRef = useRef(48_000);
  const phaseRef = useRef<CapturePhase>('idle');
  const startPromiseRef = useRef<Promise<void> | null>(null);
  const [liveMidi, setLiveMidi] = useState<number | null>(null);
  const [lastMelody, setLastMelody] = useState<NoteEvent[]>([]);
  const [error, setError] = useState<ErrorCode | null>(null);

  const onBuffer = useCallback((buffer: AudioStreamBuffer) => {
    if (phaseRef.current !== 'recording' && phaseRef.current !== 'starting') return;

    sampleRateRef.current = buffer.sampleRate;
    const raw = new Float32Array(buffer.data);
    const mono =
      buffer.channels === 1
        ? raw
        : (() => {
            const out = new Float32Array(raw.length / 2);
            for (let i = 0, j = 0; j < out.length; j++, i += 2) {
              out[j] = (raw[i] + raw[i + 1]) * 0.5;
            }
            return out;
          })();

    pcmChunksRef.current.push(mono);
    samplesRef.current += mono.length;
    filledRef.current = pushWindow(windowRef.current, filledRef.current, mono);

    if (filledRef.current < WINDOW) return;
    if (samplesRef.current - lastAnalyzeSampleRef.current < WINDOW) return;
    lastAnalyzeSampleRef.current = samplesRef.current;

    const midi = detectPitchMidiFloat(windowRef.current, buffer.sampleRate);
    const timeSec = samplesRef.current / buffer.sampleRate;
    framesRef.current.push({ timeSec, midi });

    const now = Date.now();
    if (now - lastLiveUiRef.current >= LIVE_UI_MS) {
      lastLiveUiRef.current = now;
      setLiveMidi(midi == null ? null : Math.round(midi));
    }
  }, []);

  const { stream, isStreaming } = useAudioStream({
    sampleRate: 48_000,
    channels: 1,
    encoding: 'float32',
    onBuffer,
  });

  const prepareAudio = useCallback(async () => {
    const { granted } = await requestRecordingPermissionsAsync();
    if (!granted) throw new AppError('mic_permission');
    await setAudioModeAsync({
      allowsRecording: true,
      playsInSilentMode: true,
      shouldPlayInBackground: false,
    });
  }, []);

  const startHum = useCallback(async () => {
    if (phaseRef.current === 'starting' || phaseRef.current === 'recording') {
      return phaseRef.current === 'recording';
    }

    const run = (async () => {
      phaseRef.current = 'starting';
      setError(null);
      await prepareAudio();
      framesRef.current = [];
      pcmChunksRef.current = [];
      windowRef.current.fill(0);
      filledRef.current = 0;
      samplesRef.current = 0;
      lastAnalyzeSampleRef.current = 0;
      setLiveMidi(null);
      await stream.start();
      await waitUntilStreaming(() => stream.isStreaming);
      phaseRef.current = 'recording';
    })();

    startPromiseRef.current = run;
    try {
      await run;
      return true;
    } catch (e) {
      phaseRef.current = 'idle';
      try {
        stream.stop();
      } catch {
        /* already stopped */
      }
      setError(e instanceof AppError ? e.code : 'recording_start_failed');
      return false;
    } finally {
      if (startPromiseRef.current === run) startPromiseRef.current = null;
    }
  }, [prepareAudio, stream]);

  const melodyFromLiveFrames = useCallback((): NoteEvent[] => {
    return melodyFromPitchFrames(stabilizePitchFrames(framesRef.current));
  }, []);

  const melodyFromPcm = useCallback(async (): Promise<NoteEvent[]> => {
    if (pcmChunksRef.current.length === 0) return [];
    const total = pcmChunksRef.current.reduce((n, c) => n + c.length, 0);
    const pcm = new Float32Array(total);
    let off = 0;
    for (const chunk of pcmChunksRef.current) {
      pcm.set(chunk, off);
      off += chunk.length;
    }
    const { pitchFramesFromPcm } = await import('../audio/pitchYin');
    return melodyFromPitchFrames(pitchFramesFromPcm(pcm, sampleRateRef.current));
  }, []);

  const analyzeCapture = useCallback(async (): Promise<NoteEvent[]> => {
    const live = melodyFromLiveFrames();
    if (live.length > 0) return live;
    return melodyFromPcm();
  }, [melodyFromLiveFrames, melodyFromPcm]);

  const stopHum = useCallback(async () => {
    try {
      if (startPromiseRef.current) {
        await startPromiseRef.current;
      }
      if (phaseRef.current === 'idle') {
        return { melody: [] as NoteEvent[], humWavUri: undefined };
      }

      phaseRef.current = 'stopping';
      stream.stop();

      const melody = await analyzeCapture();
      setLastMelody(melody);
      setLiveMidi(null);
      phaseRef.current = 'idle';
      return { melody, humWavUri: undefined };
    } catch (e) {
      setError(e instanceof AppError ? e.code : 'analysis_failed');
      try {
        stream.stop();
      } catch {
        /* already stopped */
      }
      phaseRef.current = 'idle';
      return { melody: [] as NoteEvent[], humWavUri: undefined };
    }
  }, [analyzeCapture, stream]);

  return {
    startHum,
    stopHum,
    liveMidi,
    lastMelody,
    isCapturing: isStreaming,
    error,
  };
}
