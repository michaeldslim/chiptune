import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useI18n } from '../i18n/I18nProvider';
import { midiLabel } from '../utils/midiLabel';
import type { ThemeColors } from '../theme/themes';
import { useThemedStyles } from '../theme/useThemedStyles';

type Props = {
  isCapturing: boolean;
  liveMidi: number | null;
  noteCount: number;
  onPressIn: () => void;
  onPressOut: () => void;
};

export function HumRecorder({
  isCapturing,
  liveMidi,
  noteCount,
  onPressIn,
  onPressOut,
}: Props) {
  const { t } = useI18n();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{t('hum.title')}</Text>
      <Text style={styles.hint}>{t('hum.hint')}</Text>
      <Pressable
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={[styles.pad, isCapturing && styles.padActive]}
      >
        <Text style={styles.padEmoji}>{isCapturing ? '🎙️' : '🎵'}</Text>
        <Text style={styles.padText}>{isCapturing ? t('hum.listening') : t('hum.hold')}</Text>
      </Pressable>
      <View style={styles.meterRow}>
        <Text style={styles.meterLabel}>{t('hum.livePitch')}</Text>
        <Text style={styles.meterValue}>
          {liveMidi == null ? '—' : midiLabel(liveMidi)}
        </Text>
      </View>
      <Text style={styles.meta}>
        {t('hum.extracted')}:{' '}
        {noteCount > 0 ? t('common.noteCount', { count: noteCount }) : t('common.noneYet')}
      </Text>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { gap: 10 },
    title: { color: colors.text, fontSize: 18, fontWeight: '800' },
    hint: { color: colors.textDim, fontSize: 13, lineHeight: 18 },
    pad: {
      backgroundColor: colors.card,
      borderRadius: 16,
      paddingVertical: 28,
      alignItems: 'center',
      gap: 8,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    padActive: { borderColor: colors.accent, backgroundColor: colors.elevated },
    padEmoji: { fontSize: 40 },
    padText: { color: colors.text, fontWeight: '800', fontSize: 16 },
    meterRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      backgroundColor: colors.card,
      borderRadius: 10,
      padding: 12,
    },
    meterLabel: { color: colors.textDim, fontSize: 13 },
    meterValue: { color: colors.accent, fontWeight: '700' },
    meta: { color: colors.textDim, fontSize: 12 },
  });
}