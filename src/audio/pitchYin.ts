const YIN_THRESHOLD = 0.12;
const MIN_HZ = 80;
const MAX_HZ = 800;

function hzToMidi(hz: number): number {
  return Math.round(12 * (Math.log2(hz / 440)) + 69);
}

/** YIN pitch on a mono float32 buffer. Returns Hz or null if unvoiced. */
export function detectPitchHz(samples: Float32Array, sampleRate: number): number | null {
  const size = samples.length;
  if (size < 256) return null;

  const half = Math.floor(size / 2);
  const yin = new Float32Array(half);
  yin[0] = 1;

  let runningSum = 0;
  for (let tau = 1; tau < half; tau++) {
    let diff = 0;
    for (let i = 0; i < half; i++) {
      const d = samples[i] - samples[i + tau];
      diff += d * d;
    }
    yin[tau] = diff;
  }

  for (let tau = 1; tau < half; tau++) {
    runningSum += yin[tau];
    yin[tau] = runningSum > 0 ? (yin[tau] * tau) / runningSum : 1;
  }

  let tauEstimate = -1;
  for (let tau = 2; tau < half; tau++) {
    if (yin[tau] < YIN_THRESHOLD) {
      while (tau + 1 < half && yin[tau + 1] < yin[tau]) tau++;
      tauEstimate = tau;
      break;
    }
  }

  if (tauEstimate === -1) return null;

  const x0 = tauEstimate > 0 ? tauEstimate - 1 : tauEstimate;
  const x2 = tauEstimate + 1 < half ? tauEstimate + 1 : tauEstimate;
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

export type PitchFrame = { timeSec: number; midi: number | null };

export function pitchFramesFromPcm(
  pcm: Float32Array,
  sampleRate: number,
  hopSize = 2048,
): PitchFrame[] {
  const frames: PitchFrame[] = [];
  for (let offset = 0; offset + hopSize <= pcm.length; offset += hopSize) {
    const slice = pcm.subarray(offset, offset + hopSize);
    const timeSec = offset / sampleRate;
    const midi = detectPitchMidi(slice, sampleRate);
    frames.push({ timeSec, midi });
  }
  return frames;
}