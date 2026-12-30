import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { POP_PROGRESSIONS, chordById, progressionToEvents } from '../audio/chords';
import type { ChordEvent } from '../audio/types';
import { useI18n } from '../i18n/I18nProvider';
import { progressionTitleKey } from '../i18n/progressionTitleKey';
import type { ThemeColors } from '../theme/themes';
import { useThemedStyles } from '../theme/useThemedStyles';
import { hapticTap } from '../utils/haptics';

type Props = {
  onPick: (chords: ChordEvent[]) => void;
};

export function ProgressionAccordion({ onPick }: Props) {
  const { t } = useI18n();
  const styles = useThemedStyles(createStyles);
  const [cardOpen, setCardOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const toggleCard = () => {
    setCardOpen((v) => !v);
    setOpenId(null);
  };

  return (
    <View style={styles.wrap}>
      <Pressable style={styles.cardHead} onPress={toggleCard}>
        <View style={styles.headerCopy}>
          <Text style={styles.title}>{t('progression.cardTitle')}</Text>
          <Text style={styles.hint}>
            {cardOpen ? t('progression.cardOpenHint') : t('progression.cardClosedHint')}
          </Text>
        </View>
        <Text style={styles.chevron}>{cardOpen ? '▾' : '▸'}</Text>
      </Pressable>
      {cardOpen &&
        POP_PROGRESSIONS.map((item) => {
          const open = openId === item.id;
          return (
            <View key={item.id} style={styles.item}>
              <Pressable
                style={styles.header}
                onPress={() => setOpenId(open ? null : item.id)}
              >
                <View style={styles.headerCopy}>
                  <Text style={styles.itemTitle}>{t(progressionTitleKey(item.id))}</Text>
                  <Text style={styles.itemSub}>{item.subtitle}</Text>
                </View>
                <Text style={styles.chevron}>{open ? '▾' : '▸'}</Text>
              </Pressable>
              {open && (
                <View style={styles.body}>
                  <View style={styles.row}>
                    {item.chordIds.map((id, i) => (
                      <View key={`${item.id}-${id}-${i}`} style={styles.chip}>
                        <Text style={styles.chipText}>{chordById(id).label}</Text>
                      </View>
                    ))}
                  </View>
                  <Pressable
                    style={styles.apply}
                    onPress={() => {
                      hapticTap();
                      onPick(progressionToEvents(item.chordIds));
                    }}
                  >
                    <Text style={styles.applyText}>{t('progression.apply')}</Text>
                  </Pressable>
                </View>
              )}
            </View>
          );
        })}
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
    cardHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    title: { color: colors.text, fontWeight: '700' },
    hint: { color: colors.textDim, fontSize: 11, marginTop: 2 },
    item: {
      backgroundColor: colors.bg,
      borderRadius: 10,
      overflow: 'hidden',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 10,
      paddingHorizontal: 12,
      gap: 8,
    },
    headerCopy: { flex: 1 },
    itemTitle: { color: colors.text, fontWeight: '700', fontSize: 14 },
    itemSub: { color: colors.textDim, fontSize: 11, marginTop: 2 },
    chevron: { color: colors.accent, fontSize: 16, fontWeight: '700' },
    body: { paddingHorizontal: 12, paddingBottom: 12, gap: 10 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    chip: {
      paddingVertical: 6,
      paddingHorizontal: 8,
      borderRadius: 8,
      backgroundColor: colors.card,
      minWidth: 36,
      alignItems: 'center',
    },
    chipText: { color: colors.accent, fontWeight: '700', fontSize: 12 },
    apply: {
      alignSelf: 'flex-start',
      backgroundColor: colors.accent,
      borderRadius: 8,
      paddingVertical: 8,
      paddingHorizontal: 12,
    },
    applyText: { color: colors.onAccent, fontWeight: '800', fontSize: 12 },
  });
}