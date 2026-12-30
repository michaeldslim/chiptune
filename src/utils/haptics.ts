import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Light tap for chord keys and related controls (no-op on web). */
export function hapticTap(): void {
  if (Platform.OS === 'web') return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}