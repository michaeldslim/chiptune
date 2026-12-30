import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { POP_PROGRESSIONS, chordById, progressionToEvents } from '../audio/chords';
import type { ChordEvent } from '../audio/types';
import { colors } from '../theme/colors';

type Props = {
  onPick: (chords: ChordEvent[]) => void;
};

export function ProgressionAccordion({ onPick }: Props) {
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
          <Text style={styles.title}>인기 코드 진행</Text>
          <Text style={styles.hint}>
            {cardOpen ? '다시 누르면 숨깁니다' : '누르면 코드 진행이 보입니다'}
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
                  <Text style={styles.itemTitle}>{item.title}</Text>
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
                    onPress={() => onPick(progressionToEvents(item.chordIds))}
                  >
                    <Text style={styles.applyText}>이 진행 넣기</Text>
                  </Pressable>
                </View>
              )}
            </View>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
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
  applyText: { color: colors.bg, fontWeight: '800', fontSize: 12 },
});
