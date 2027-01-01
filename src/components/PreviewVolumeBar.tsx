import Slider from '@react-native-community/slider';
import { StyleSheet, Text, View } from 'react-native';

import { useI18n } from '../i18n/I18nProvider';
import { useTheme } from '../theme/ThemeProvider';
import type { ThemeColors } from '../theme/themes';
import { useThemedStyles } from '../theme/useThemedStyles';

type Props = {
  value: number;
  onChange: (value: number) => void;
  label?: string;
};

export function PreviewVolumeBar({ value, onChange, label }: Props) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.label}>{label ?? t('volume.label')}</Text>
        <Text style={styles.pct}>{Math.round(value * 100)}%</Text>
      </View>
      <Slider
        style={styles.slider}
        minimumValue={0}
        maximumValue={1}
        step={0.01}
        value={value}
        onValueChange={onChange}
        minimumTrackTintColor={colors.accent}
        maximumTrackTintColor={colors.bg}
        thumbTintColor={colors.accent}
      />
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: {
      backgroundColor: colors.card,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingTop: 10,
      paddingBottom: 4,
      marginTop: 4,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 0,
    },
    label: { color: colors.text, fontWeight: '700', fontSize: 13 },
    pct: { color: colors.textDim, fontWeight: '600', fontSize: 12 },
    slider: { width: '100%', height: 36 },
  });
}