import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MSX_DEMOS } from '../audio/originalMsxDemo';
import { colors } from '../theme/colors';

type Props = {
  playingId: 'psg' | 'scc' | null;
  busy: boolean;
  onPlay: (id: 'psg' | 'scc') => void;
};

export function MsxDemoCard({ playingId, busy, onPlay }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>MSX 오리지널 데모</Text>
      <Text style={styles.hint}>게임 원곡이 아닌, 이 앱에서 만든 루프입니다</Text>
      {MSX_DEMOS.map((demo) => {
        const playing = playingId === demo.id;
        return (
          <View key={demo.id} style={styles.row}>
            <View style={styles.copy}>
              <Text style={styles.demoTitle}>{demo.title}</Text>
              <Text style={styles.sub}>{demo.preset === 'scc' ? 'MSX SCC' : 'MSX PSG'}</Text>
            </View>
            <Pressable
              style={[styles.btn, playing && styles.btnStop]}
              onPress={() => onPlay(demo.id)}
              disabled={busy}
            >
              <Text style={styles.btnText}>{playing ? '■ 정지' : '▶ 듣기'}</Text>
            </Pressable>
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
  title: { color: colors.text, fontWeight: '700' },
  hint: { color: colors.textDim, fontSize: 11 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 10,
    gap: 8,
  },
  copy: { flex: 1 },
  demoTitle: { color: colors.text, fontWeight: '700' },
  sub: { color: colors.textDim, fontSize: 11, marginTop: 2 },
  btn: {
    backgroundColor: colors.accent,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    minWidth: 76,
    alignItems: 'center',
  },
  btnStop: { backgroundColor: colors.danger },
  btnText: { color: colors.bg, fontWeight: '800', fontSize: 12 },
});
