import { Pressable, StyleSheet, Text, View } from 'react-native';

import { midiLabel } from '../utils/midiLabel';
import { colors } from '../theme/colors';

type Props = {
  isCapturing: boolean;
  liveMidi: number | null;
  noteCount: number;
  onPressIn: () => void;
  onPressOut: () => void;
};

export function HumRecorder({
  isCapturing,
  liveMidi,
  noteCount,
  onPressIn,
  onPressOut,
}: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>흥얼거리기</Text>
      <Text style={styles.hint}>버튼을 누른 채 멜로디를 흥얼거려 주세요 (최대 ~12초)</Text>
      <Pressable
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={[styles.pad, isCapturing && styles.padActive]}
      >
        <Text style={styles.padEmoji}>{isCapturing ? '🎙️' : '🎵'}</Text>
        <Text style={styles.padText}>{isCapturing ? '듣는 중…' : '홀드해서 흥얼'}</Text>
      </Pressable>
      <View style={styles.meterRow}>
        <Text style={styles.meterLabel}>실시간 음정</Text>
        <Text style={styles.meterValue}>
          {liveMidi == null ? '—' : midiLabel(liveMidi)}
        </Text>
      </View>
      <Text style={styles.meta}>
        추출된 노트: {noteCount > 0 ? `${noteCount}개` : '아직 없음'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  hint: { color: colors.textDim, fontSize: 13, lineHeight: 18 },
  pad: {
    marginTop: 8,
    backgroundColor: colors.card,
    borderRadius: 20,
    paddingVertical: 36,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.purple,
  },
  padActive: { borderColor: colors.accent, backgroundColor: '#142338' },
  padEmoji: { fontSize: 40 },
  padText: { color: colors.text, fontWeight: '700', marginTop: 8 },
  meterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderRadius: 10,
    padding: 12,
  },
  meterLabel: { color: colors.textDim },
  meterValue: { color: colors.accent, fontWeight: '700', fontFamily: 'monospace' },
  meta: { color: colors.textDim, fontSize: 12 },
});