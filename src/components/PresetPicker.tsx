import { useEffect, useRef } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, type ViewStyle, type TextStyle } from 'react-native';

import type { ChiptunePresetId } from '../audio/types';
import { useI18n } from '../i18n/I18nProvider';
import { CHIP_PRESETS } from '../presets/chiptunePresets';
import type { ThemeColors } from '../theme/themes';
import { useThemedStyles } from '../theme/useThemedStyles';

type Props = {
  value: ChiptunePresetId;
  onChange: (id: ChiptunePresetId) => void;
  disabled?: boolean;
};

const ORDER: ChiptunePresetId[] = ['piano', 'scc', 'msx', 'arcade'];
const CHIP_WIDTH = 92;
const CHIP_GAP = 6;
const ITEM_LENGTH = CHIP_WIDTH + CHIP_GAP;

type ChipStyles = {
  chip: ViewStyle;
  chipActive: ViewStyle;
  label: TextStyle;
  labelActive: TextStyle;
  sub: TextStyle;
};

function PresetChip({
  id,
  active,
  disabled,
  styles,
  onPress,
}: {
  id: ChiptunePresetId;
  active: boolean;
  disabled?: boolean;
  styles: ChipStyles;
  onPress: () => void;
}) {
  const p = CHIP_PRESETS[id];
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>
        {p.label}
      </Text>
      <Text style={styles.sub} numberOfLines={2}>
        {p.subtitle}
      </Text>
    </Pressable>
  );
}

export function PresetPicker({ value, onChange, disabled }: Props) {
  const { t } = useI18n();
  const styles = useThemedStyles(createStyles);
  const listRef = useRef<FlatList<ChiptunePresetId>>(null);
  const didMountRef = useRef(false);

  const scrollToPreset = (presetId: ChiptunePresetId, animated: boolean) => {
    const index = ORDER.indexOf(presetId);
    if (index < 0) return;
    listRef.current?.scrollToIndex({ index, animated, viewPosition: 0 });
  };

  useEffect(() => {
    const animated = didMountRef.current;
    didMountRef.current = true;
    scrollToPreset(value, animated);
  }, [value]);

  return (
    <View style={styles.wrap}>
      <Text style={styles.hint}>{t('preset.hint')}</Text>
      <FlatList
        ref={listRef}
        horizontal
        nestedScrollEnabled
        data={ORDER}
        keyExtractor={(id) => id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        getItemLayout={(_, index) => ({
          length: CHIP_WIDTH,
          offset: ITEM_LENGTH * index,
          index,
        })}
        onScrollToIndexFailed={({ index }) => {
          requestAnimationFrame(() => {
            listRef.current?.scrollToOffset({
              offset: index * ITEM_LENGTH,
              animated: true,
            });
          });
        }}
        renderItem={({ item: id }) => (
          <PresetChip
            id={id}
            styles={styles}
            active={id === value}
            disabled={disabled}
            onPress={() => onChange(id)}
          />
        )}
      />
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { gap: 8 },
    hint: { color: colors.textDim, fontSize: 12 },
    listContent: { paddingRight: 4 },
    separator: { width: CHIP_GAP },
    chip: {
      width: CHIP_WIDTH,
      paddingVertical: 10,
      paddingHorizontal: 8,
      borderRadius: 10,
      backgroundColor: colors.card,
      alignItems: 'center',
    },
    chipActive: { backgroundColor: colors.elevated, borderWidth: 1, borderColor: colors.accent },
    label: { color: colors.text, fontWeight: '700', fontSize: 13 },
    labelActive: { color: colors.accent },
    sub: {
      color: colors.textDim,
      fontSize: 9,
      marginTop: 4,
      textAlign: 'center',
      lineHeight: 12,
    },
  });
}