import { NativeModule, registerWebModule } from 'expo';

type KssPlayerEvents = {
  onPlaybackFinished: () => void;
};

class KssPlayerModule extends NativeModule<KssPlayerEvents> {
  displayName(): string | null {
    return null;
  }

  async renderWav(): Promise<boolean> {
    throw new Error('kss_engine_failed');
  }

  async scanSongs(): Promise<{ song: number; long: boolean }[]> {
    throw new Error('kss_engine_failed');
  }

  async play(): Promise<boolean> {
    throw new Error('kss_engine_failed');
  }

  pause(): void {}

  resume(): void {}

  stop(): void {}

  setVolume(): void {}

  setLoop(): void {}
}

export default registerWebModule(KssPlayerModule, 'KssPlayerModule');
