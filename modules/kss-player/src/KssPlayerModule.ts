import { NativeModule, requireNativeModule } from 'expo';

declare class KssPlayerModule extends NativeModule<{}> {
  displayName(uri: string): string | null;
  renderWav(kssPath: string, wavPath: string, mode: string, song: number): Promise<boolean>;
  scanSongs(kssPath: string): Promise<{ song: number; long: boolean }[]>;
}

export default requireNativeModule<KssPlayerModule>('KssPlayer');
