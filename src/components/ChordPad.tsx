import { Pressable, StyleSheet, Text, View } from 'react-native';

import { POP_CHORDS } from '../audio/chords';
import type { ChordEvent } from '../audio/types';
import { colors } from '../theme/colors';

type Props = {
  chords: ChordEvent[];
  onChange: (chords: ChordEvent[]) => void;
};

const GROUPS: { title: string; ids: string[] }[] = [
  { title: '기본', ids: ['C', 'G', 'Am', 'F', 'Dm', 'Em'] },
  { title: '자주 쓰는 메이저·마이너', ids: ['D', 'E', 'A', 'Bb', 'Bm'] },
  { title: '세븐스', ids: ['G7', 'C7', 'D7', 'E7', 'A7'] },
  { title: '부드러운 7화음', ids: ['Cmaj7', 'Fmaj7', 'Am7', 'Dm7', 'Em7'] },
];

const BY_ID = new Map(POP_CHORDS.map((c) => [c.id, c]));

export function ChordPad({ chords, onChange }: Props) {
  const addChord = (id: string) => {
    const last = chords[chords.length - 1];
    const startSec = last ? last.startSec + last.durationSec : 0;
    onChange([...chords, { id, startSec, durationSec: 1 }]);
  };

  const reset = () => onChange([]);

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={styles.title}>코드</Text>
        <Pressable onPress={reset}>
          <Text style={styles.reset}>초기화</Text>
        </Pressable>
      </View>
      <Text style={styles.hint}>코드를 순서대로 누르면 진행이 만들어집니다</Text>
      <Text style={styles.meta}>
        {chords.length > 0 ? `${chords.length}개 입력됨` : '아직 없음'}
      </Text>
      {GROUPS.map((group) => (
        <View key={group.title} style={styles.group}>
          <Text style={styles.groupTitle}>{group.title}</Text>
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

const styles = StyleSheet.create({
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
