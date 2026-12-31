const YIN_THRESHOLD = 0.12;
const MIN_HZ = 80;
const MAX_HZ = 800;

function hzToMidiFloat(hz: number): number {
  return 12 * Math.log2(hz / 440) + 69;
}

function hzToMidi(hz: number): number {
  return Math.round(hzToMidiFloat(hz));
}

/** YIN pitch on a mono float32 buffer. Returns Hz or null if unvoiced. */
export function detectPitchHz(samples: Float32Array, sampleRate: number): number | null {
  const size = samples.length;
  if (size < 256) return null;

  const half = Math.floor(size / 2);
  const tauMin = Math.max(2, Math.floor(sampleRate / MAX_HZ));
  const tauMax = Math.min(half - 1, Math.ceil(sampleRate / MIN_HZ) + 1);
  const yin = new Float32Array(tauMax + 1);
  yin[0] = 1;

  let runningSum = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    let diff = 0;
    for (let i = 0; i < half; i++) {
      const d = samples[i] - samples[i + tau];
      diff += d * d;
    }
    yin[tau] = diff;
  }

  for (let tau = 1; tau <= tauMax; tau++) {
    runningSum += yin[tau];
    yin[tau] = runningSum > 0 ? (yin[tau] * tau) / runningSum : 1;
  }

  let tauEstimate = -1;
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (yin[tau] < YIN_THRESHOLD) {
      while (tau + 1 <= tauMax && yin[tau + 1] < yin[tau]) tau++;
      tauEstimate = tau;
      break;
    }
  }

  if (tauEstimate === -1) return null;

  const x0 = tauEstimate > 0 ? tauEstimate - 1 : tauEstimate;
  const x2 = tauEstimate + 1 <= tauMax ? tauEstimate + 1 : tauEstimate;
  const s0 = yin[x0];
  const s1 = yin[tauEstimate];
  const s2 = yin[x2];
  const refined =
    tauEstimate + (s2 - s0) / (2 * (2 * s1 - s2 - s0) || 1);

  const hz = sampleRate / refined;
  if (hz < MIN_HZ || hz > MAX_HZ) return null;
  return hz;
}

export function detectPitchMidi(samples: Float32Array, sampleRate: number): number | null {
  const hz = detectPitchHz(samples, sampleRate);
  if (hz == null) return null;
  return hzToMidi(hz);
}

export function detectPitchMidiFloat(samples: Float32Array, sampleRate: number): number | null {
  const hz = detectPitchHz(samples, sampleRate);
  if (hz == null) return null;
  return hzToMidiFloat(hz);
}

export type PitchFrame = { timeSec: number; midi: number | null };

const ANALYSIS_WINDOW = 2048;

/** YIN often jumps an octave for a single hop; snap those frames back. */
export function stabilizePitchFrames(frames: PitchFrame[]): PitchFrame[] {
  const out = frames.map((f) => ({ ...f }));
  for (let i = 1; i < out.length - 1; i++) {
    const prev = out[i - 1].midi;
    const cur = out[i].midi;
    const next = out[i + 1].midi;
    if (prev == null || cur == null || next == null) continue;
    const jump = cur - prev;
    if (Math.abs(Math.abs(jump) - 12) <= 1.2 && Math.abs(next - prev) <= 2) {
      out[i].midi = cur - Math.sign(jump) * 12;
    }
  }

  for (let i = 1; i < out.length - 1; i++) {
    const a = out[i - 1].midi;
    const b = out[i].midi;
    const c = out[i + 1].midi;
    if (a == null || b == null || c == null) continue;
    const mid = [a, b, c].sort((x, y) => x - y)[1];
    out[i].midi = mid;
  }
  return out;
}

export function pitchFramesFromPcm(
  pcm: Float32Array,
  sampleRate: number,
  hopSize = 2048,
): PitchFrame[] {
  const frames: PitchFrame[] = [];
  const window = Math.max(ANALYSIS_WINDOW, hopSize);
  for (let offset = 0; offset + window <= pcm.length; offset += hopSize) {
    const slice = pcm.subarray(offset, offset + window);
    const timeSec = offset / sampleRate;
    const midi = detectPitchMidiFloat(slice, sampleRate);
    frames.push({ timeSec, midi });
  }
  return stabilizePitchFrames(frames);
}