import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { NoteEvent } from '../audio/types';
import { useI18n } from '../i18n/I18nProvider';
import { midiLabel } from '../utils/midiLabel';
import type { ThemeColors } from '../theme/themes';
import { useThemedStyles } from '../theme/useThemedStyles';

type Props = {
  melody: NoteEvent[];
  onChange: (melody: NoteEvent[]) => void;
};

export function MelodyEditor({ melody, onChange }: Props) {
  const { t } = useI18n();
  const styles = useThemedStyles(createStyles);
  if (melody.length === 0) return null;

  const removeAt = (index: number) => {
    onChange(melody.filter((_, i) => i !== index));
  };

  const undoLast = () => {
    onChange(melody.slice(0, -1));
  };

  const clearAll = () => {
    onChange([]);
  };

  const sorted = [...melody]
    .map((n, originalIndex) => ({ ...n, originalIndex }))
    .sort((a, b) => a.startSec - b.startSec);

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={styles.title}>{t('melody.title', { count: melody.length })}</Text>
        <View style={styles.headActions}>
          <Pressable onPress={undoLast} hitSlop={8}>
            <Text style={styles.link}>{t('chords.undoLast')}</Text>
          </Pressable>
          <Pressable onPress={clearAll} hitSlop={8}>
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
          {sorted.map((n) => (
            <Pressable
              key={`${n.originalIndex}-${n.midi}-${n.startSec}`}
              style={styles.chip}
              onPress={() => removeAt(n.originalIndex)}
            >
              <Text style={styles.chipText}>{midiLabel(n.midi)}</Text>
              <Text style={styles.chipX}>×</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
      <Text style={styles.hint}>{t('melody.chipHint')}</Text>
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