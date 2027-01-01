import { NativeModule, registerWebModule } from 'expo';

class KssPlayerModule extends NativeModule<{}> {
  displayName(): string | null {
    return null;
  }

  async renderWav(): Promise<boolean> {
    throw new Error('kss_engine_failed');
  }

  async scanSongs(): Promise<{ song: number; long: boolean }[]> {
    throw new Error('kss_engine_failed');
  }
}

export default registerWebModule(KssPlayerModule, 'KssPlayerModule');
