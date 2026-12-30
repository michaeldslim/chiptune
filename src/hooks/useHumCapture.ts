import { useCallback, useRef, useState } from 'react';
import {
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioStream,
  type AudioStreamBuffer,
} from 'expo-audio';

import { detectPitchMidi, type PitchFrame } from '../audio/pitchYin';
import { melodyFromPitchFrames } from '../audio/melodyFromPitch';
import type { ErrorCode } from '../i18n/AppError';
import { AppError } from '../i18n/AppError';
import type { NoteEvent } from '../audio/types';

const HOP = 2048;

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

export function useHumCapture() {
  const framesRef = useRef<PitchFrame[]>([]);
  const pcmChunksRef = useRef<Float32Array[]>([]);
  const sampleRateRef = useRef(48_000);
  const phaseRef = useRef<CapturePhase>('idle');
  const startPromiseRef = useRef<Promise<void> | null>(null);
  const [liveMidi, setLiveMidi] = useState<number | null>(null);
  const [lastMelody, setLastMelody] = useState<NoteEvent[]>([]);
  const [error, setError] = useState<ErrorCode | null>(null);

  const onBuffer = useCallback((buffer: AudioStreamBuffer) => {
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

    if (mono.length >= HOP) {
      const tail = mono.subarray(mono.length - HOP);
      const midi = detectPitchMidi(tail, buffer.sampleRate);
      const last = framesRef.current[framesRef.current.length - 1];
      const timeSec = buffer.timestamp;
      if (!last || Math.abs(last.timeSec - timeSec) > 0.02) {
        framesRef.current.push({ timeSec, midi });
      }
      setLiveMidi(midi);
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
      return;
    }

    const run = (async () => {
      phaseRef.current = 'starting';
      setError(null);
      await prepareAudio();
      framesRef.current = [];
      pcmChunksRef.current = [];
      setLiveMidi(null);
      await stream.start();
      await waitUntilStreaming(() => stream.isStreaming);
      phaseRef.current = 'recording';
    })();

    startPromiseRef.current = run;
    try {
      await run;
    } catch (e) {
      phaseRef.current = 'idle';
      try {
        stream.stop();
      } catch {
        /* already stopped */
      }
      setError(e instanceof AppError ? e.code : 'recording_start_failed');
    } finally {
      if (startPromiseRef.current === run) startPromiseRef.current = null;
    }
  }, [prepareAudio, stream]);

  const analyzeCapture = useCallback(async (): Promise<NoteEvent[]> => {
    let melody = melodyFromPitchFrames(framesRef.current);
    if (melody.length === 0 && pcmChunksRef.current.length > 0) {
      const total = pcmChunksRef.current.reduce((n, c) => n + c.length, 0);
      const pcm = new Float32Array(total);
      let off = 0;
      for (const chunk of pcmChunksRef.current) {
        pcm.set(chunk, off);
        off += chunk.length;
      }
      const { pitchFramesFromPcm } = await import('../audio/pitchYin');
      melody = melodyFromPitchFrames(pitchFramesFromPcm(pcm, sampleRateRef.current));
    }
    return melody;
  }, []);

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

      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
        shouldPlayInBackground: false,
        interruptionMode: 'duckOthers',
      });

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
