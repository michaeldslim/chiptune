import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CHIP_PRESETS } from '../presets/chiptunePresets';
import type { ChiptunePresetId } from '../audio/types';
import { colors } from '../theme/colors';

type Props = {
  value: ChiptunePresetId;
  onChange: (id: ChiptunePresetId) => void;
  disabled?: boolean;
};

const ORDER: ChiptunePresetId[] = ['scc', 'msx', 'arcade', 'famicom', 'gameboy'];

export function PresetPicker({ value, onChange, disabled }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.hint}>멜로디가 있으면 버튼을 눌러 해당 칩 버전으로 바로 재생합니다</Text>
      <View style={styles.row}>
        {ORDER.map((id) => {
          const p = CHIP_PRESETS[id];
          const active = id === value;
          return (
            <Pressable
              key={id}
              disabled={disabled}
              onPress={() => onChange(id)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.label, active && styles.labelActive]}>{p.label}</Text>
              <Text style={styles.sub}>{p.subtitle}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  hint: { color: colors.textDim, fontSize: 12 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: {
    flexGrow: 1,
    minWidth: '22%',
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  chipActive: { borderColor: colors.accent, backgroundColor: '#142338' },
  label: { color: colors.text, fontWeight: '700', fontSize: 13 },
  labelActive: { color: colors.accent },
  sub: { color: colors.textDim, fontSize: 10, marginTop: 4 },
});