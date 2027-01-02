import { NativeModule, requireNativeModule } from 'expo';

type KssPlayerEvents = {
  onPlaybackFinished: () => void;
};

declare class KssPlayerModule extends NativeModule<KssPlayerEvents> {
  displayName(uri: string): string | null;
  renderWav(kssPath: string, wavPath: string, mode: string, song: number): Promise<boolean>;
  scanSongs(kssPath: string): Promise<{ song: number; long: boolean }[]>;
  play(
    kssPath: string,
    mode: string,
    song: number,
    durationMs: number,
    volume: number,
    loop: boolean,
  ): Promise<boolean>;
  pause(): void;
  resume(): void;
  stop(): void;
  setVolume(volume: number): void;
  setLoop(loop: boolean): void;
}

export default requireNativeModule<KssPlayerModule>('KssPlayer');
