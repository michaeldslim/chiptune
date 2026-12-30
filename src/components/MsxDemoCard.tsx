import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MSX_DEMOS } from '../audio/originalMsxDemo';
import { useI18n } from '../i18n/I18nProvider';
import type { ThemeColors } from '../theme/themes';
import { useThemedStyles } from '../theme/useThemedStyles';

type Props = {
  playingId: 'psg' | 'scc' | null;
  busy: boolean;
  onPlay: (id: 'psg' | 'scc') => void;
};

export function MsxDemoCard({ playingId, busy, onPlay }: Props) {
  const { t } = useI18n();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{t('msxDemo.title')}</Text>
      <Text style={styles.hint}>{t('msxDemo.hint')}</Text>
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
              <Text style={styles.btnText}>
                {playing ? t('common.stop') : t('common.listen')}
              </Text>
            </Pressable>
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
      gap: 10,
    },
    title: { color: colors.text, fontWeight: '700' },
    hint: { color: colors.textDim, fontSize: 11 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    copy: { flex: 1 },
    demoTitle: { color: colors.text, fontWeight: '700' },
    sub: { color: colors.textDim, fontSize: 11, marginTop: 2 },
    btn: {
      backgroundColor: colors.accent,
      borderRadius: 8,
      paddingVertical: 8,
      paddingHorizontal: 12,
    },
    btnStop: { backgroundColor: colors.danger },
    btnText: { color: colors.onAccent, fontWeight: '800', fontSize: 12 },
  });
}