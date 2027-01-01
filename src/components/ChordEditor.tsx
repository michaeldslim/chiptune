import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { chordById } from '../audio/chords';
import type { ChordEvent } from '../audio/types';
import { useI18n } from '../i18n/I18nProvider';
import type { ThemeColors } from '../theme/themes';
import { useThemedStyles } from '../theme/useThemedStyles';
import { hapticTap } from '../utils/haptics';

type Props = {
  chords: ChordEvent[];
  onChange: (chords: ChordEvent[]) => void;
};

export function ChordEditor({ chords, onChange }: Props) {
  const { t } = useI18n();
  const styles = useThemedStyles(createStyles);
  if (chords.length === 0) return null;

  const removeAt = (index: number) => {
    hapticTap();
    onChange(chords.filter((_, i) => i !== index));
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={styles.title}>{t('chords.progressionTitle', { count: chords.length })}</Text>
        <View style={styles.headActions}>
          <Pressable
            onPress={() => {
              hapticTap();
              onChange(chords.slice(0, -1));
            }}
            hitSlop={8}
          >
            <Text style={styles.link}>{t('chords.undoLast')}</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              hapticTap();
              onChange([]);
            }}
            hitSlop={8}
          >
            <Text style={styles.linkDanger}>{t('chords.clearAll')}</Text>
          </Pressable>
        </View>
      </View>
      <ScrollView
        horizontal
        nestedScrollEnabled
        directionalLockEnabled
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
      >
        <View style={styles.chips}>
          {chords.map((c, i) => (
            <Pressable key={`${c.id}-${i}`} style={styles.chip} onPress={() => removeAt(i)}>
              <Text style={styles.chipText}>{chordById(c.id).label}</Text>
              <Text style={styles.chipX}>×</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
      <Text style={styles.hint}>{t('chords.chipHint')}</Text>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: {
      backgroundColor: colors.card,
      borderRadius: 12,
      padding: 12,
      gap: 8,
    },
    head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    title: { color: colors.text, fontWeight: '700', fontSize: 14 },
    headActions: { flexDirection: 'row', gap: 12 },
    link: { color: colors.accent, fontSize: 12, fontWeight: '600' },
    linkDanger: { color: colors.danger, fontSize: 12, fontWeight: '600' },
    scroll: { maxHeight: 44 },
    chips: { flexDirection: 'row', gap: 6, paddingVertical: 2 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.bg,
      borderRadius: 8,
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderWidth: 1,
      borderColor: colors.accentMuted,
    },
    chipText: { color: colors.text, fontWeight: '700', fontSize: 13 },
    chipX: { color: colors.textDim, fontSize: 16, lineHeight: 16 },
    hint: { color: colors.textDim, fontSize: 11 },
  });
}
