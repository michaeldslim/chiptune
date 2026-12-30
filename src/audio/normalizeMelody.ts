import type { NoteEvent } from './types';

const MIN_RENDER_SEC = 0.08;

/** Shift melody to t=0, stretch to fill loop, and drop unusable notes. */
export function normalizeMelodyForLoop(
  melody: NoteEvent[],
  loopDurationSec: number,
): NoteEvent[] {
  if (melody.length === 0) return [];

  const sorted = [...melody].sort((a, b) => a.startSec - b.startSec);
  const t0 = sorted[0].startSec;
  const span = Math.max(
    sorted.reduce((m, n) => Math.max(m, n.startSec + n.durationSec), 0) - t0,
    0.25,
  );

  const scaled: NoteEvent[] = sorted.map((n) => {
    const relStart = (n.startSec - t0) / span;
    const relDur = n.durationSec / span;
    return {
      midi: n.midi,
      startSec: relStart * loopDurationSec,
      durationSec: Math.max(MIN_RENDER_SEC, relDur * loopDurationSec),
    };
  });

  return scaled
    .map((n) => ({
      ...n,
      durationSec: Math.min(n.durationSec, loopDurationSec - n.startSec),
    }))
    .filter((n) => n.durationSec >= MIN_RENDER_SEC && n.startSec < loopDurationSec);
}