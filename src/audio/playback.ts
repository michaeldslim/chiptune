import { setAudioModeAsync, type AudioPlayer } from 'expo-audio';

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
  throw new Error('오디오를 불러오지 못했습니다');
}

export async function playUriLoop(player: AudioPlayer, uri: string): Promise<void> {
  await preparePlaybackMode();
  player.replace({ uri });
  player.loop = true;
  await waitForPlayerReady(player);
  player.seekTo(0);
  player.play();
}

export function stopPlayback(player: AudioPlayer): void {
  player.loop = false;
  player.pause();
}