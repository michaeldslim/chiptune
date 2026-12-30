import { Pressable, StyleSheet, Text, View } from 'react-native';

import { POP_CHORDS } from '../audio/chords';
import type { ChordEvent } from '../audio/types';
import { useI18n } from '../i18n/I18nProvider';
import type { TranslationKey } from '../i18n/locales/ko';
import type { ThemeColors } from '../theme/themes';
import { useThemedStyles } from '../theme/useThemedStyles';
import { hapticTap } from '../utils/haptics';

type Props = {
  chords: ChordEvent[];
  onChange: (chords: ChordEvent[]) => void;
};

const GROUPS: { titleKey: TranslationKey; ids: string[] }[] = [
  { titleKey: 'chordGroups.basic', ids: ['C', 'G', 'Am', 'F', 'Dm', 'Em'] },
  { titleKey: 'chordGroups.common', ids: ['D', 'E', 'A', 'Bb', 'Bm'] },
  { titleKey: 'chordGroups.sevenths', ids: ['G7', 'C7', 'D7', 'E7', 'A7'] },
  { titleKey: 'chordGroups.soft7', ids: ['Cmaj7', 'Fmaj7', 'Am7', 'Dm7', 'Em7'] },
];

const BY_ID = new Map(POP_CHORDS.map((c) => [c.id, c]));

export function ChordPad({ chords, onChange }: Props) {
  const { t } = useI18n();
  const styles = useThemedStyles(createStyles);

  const addChord = (id: string) => {
    hapticTap();
    const last = chords[chords.length - 1];
    const startSec = last ? last.startSec + last.durationSec : 0;
    onChange([...chords, { id, startSec, durationSec: 1 }]);
  };

  const reset = () => {
    hapticTap();
    onChange([]);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={styles.title}>{t('chords.title')}</Text>
        <Pressable onPress={reset}>
          <Text style={styles.reset}>{t('chords.reset')}</Text>
        </Pressable>
      </View>
      <Text style={styles.hint}>{t('chords.hint')}</Text>
      <Text style={styles.meta}>
        {chords.length > 0
          ? t('chords.entered', { count: chords.length })
          : t('common.noneYet')}
      </Text>
      {GROUPS.map((group) => (
        <View key={group.titleKey} style={styles.group}>
          <Text style={styles.groupTitle}>{t(group.titleKey)}</Text>
          <View style={styles.row}>
            {group.ids.map((id) => {
              const chord = BY_ID.get(id);
              if (!chord) return null;
              return (
                <Pressable key={id} style={styles.chord} onPress={() => addChord(id)}>
                  <Text style={styles.chordLabel}>{chord.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { gap: 8, marginTop: 4 },
    head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    title: { color: colors.text, fontSize: 16, fontWeight: '700' },
    reset: { color: colors.accent, fontSize: 13 },
    hint: { color: colors.textDim, fontSize: 12 },
    meta: { color: colors.accent, fontSize: 12 },
    group: { gap: 6 },
    groupTitle: { color: colors.textDim, fontSize: 11, fontWeight: '600' },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chord: {
      minWidth: 58,
      paddingVertical: 12,
      paddingHorizontal: 12,
      backgroundColor: colors.card,
      borderRadius: 10,
      alignItems: 'center',
      borderBottomWidth: 3,
      borderBottomColor: colors.purple,
    },
    chordLabel: { color: colors.text, fontWeight: '800', fontSize: 15 },
  });
}