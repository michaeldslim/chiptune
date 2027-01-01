import { setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import { AppError } from '../i18n/AppError';

/** Switch from mic capture to speaker playback (required on many Android devices). */
export async function preparePlaybackMode(): Promise<void> {
  await setAudioModeAsync({
    allowsRecording: false,
    playsInSilentMode: true,
    shouldPlayInBackground: false,
    interruptionMode: 'duckOthers',
  });
}

/** Wait until replace() has loaded the source before calling play(). */
export async function waitForPlayerReady(
  player: AudioPlayer,
  timeoutMs = 5000,
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const { isLoaded, duration } = player.currentStatus;
    if (isLoaded && duration > 0) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new AppError('audio_load_failed');
}

export function setPlaybackVolume(player: AudioPlayer, volume: number): void {
  player.volume = Math.min(1, Math.max(0, volume));
}

async function playUri(
  player: AudioPlayer,
  uri: string,
  volume: number,
  loop: boolean,
): Promise<void> {
  await preparePlaybackMode();
  player.replace({ uri });
  player.loop = loop;
  await waitForPlayerReady(player);
  player.seekTo(0);
  setPlaybackVolume(player, volume);
  player.play();
}

export async function playUriLoop(
  player: AudioPlayer,
  uri: string,
  volume = 1,
): Promise<void> {
  await playUri(player, uri, volume, true);
}

export async function playUriOnce(
  player: AudioPlayer,
  uri: string,
  volume = 1,
): Promise<void> {
  await playUri(player, uri, volume, false);
}

export function pausePlayback(player: AudioPlayer): void {
  player.pause();
}

export async function resumePlayback(
  player: AudioPlayer,
  volume = 1,
  loop = player.loop,
): Promise<void> {
  await preparePlaybackMode();
  player.loop = loop;
  setPlaybackVolume(player, volume);
  player.play();
}

export function stopPlayback(player: AudioPlayer): void {
  player.loop = false;
  player.pause();
}
