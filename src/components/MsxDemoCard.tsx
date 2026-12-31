import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MSX_DEMOS } from '../audio/originalMsxDemo';
import { useI18n } from '../i18n/I18nProvider';
import { CHIP_PRESETS } from '../presets/chiptunePresets';
import type { ThemeColors } from '../theme/themes';
import { useThemedStyles } from '../theme/useThemedStyles';
import { hapticTap } from '../utils/haptics';

type Props = {
  playingId: 'psg' | 'scc' | null;
  busy: boolean;
  onPlay: (id: 'psg' | 'scc') => void;
};

export function MsxDemoCard({ playingId, busy, onPlay }: Props) {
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
          <Text style={styles.title}>{t('msxDemo.title')}</Text>
          <Text style={styles.hint}>
            {cardOpen ? t('msxDemo.cardOpenHint') : t('msxDemo.cardClosedHint')}
          </Text>
        </View>
        <Text style={styles.chevron}>{cardOpen ? '▾' : '▸'}</Text>
      </Pressable>
      {cardOpen &&
        MSX_DEMOS.map((demo) => {
          const open = openId === demo.id;
          const playing = playingId === demo.id;
          return (
            <View key={demo.id} style={styles.item}>
              <Pressable
                style={styles.header}
                onPress={() => setOpenId(open ? null : demo.id)}
              >
                <View style={styles.headerCopy}>
                  <Text style={styles.itemTitle}>{demo.title}</Text>
                  <Text style={styles.itemSub}>{CHIP_PRESETS[demo.preset].label}</Text>
                </View>
                <Text style={styles.chevron}>{open ? '▾' : '▸'}</Text>
              </Pressable>
              {open && (
                <View style={styles.body}>
                  <Text style={styles.bodyHint}>{t('msxDemo.hint')}</Text>
                  <Pressable
                    style={[styles.apply, playing && styles.applyStop]}
                    onPress={() => {
                      hapticTap();
                      onPlay(demo.id);
                    }}
                    disabled={busy}
                  >
                    <Text style={styles.applyText}>
                      {playing ? t('common.stop') : t('common.listen')}
                    </Text>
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
    bodyHint: { color: colors.textDim, fontSize: 11 },
    apply: {
      alignSelf: 'flex-start',
      backgroundColor: colors.accent,
      borderRadius: 8,
      paddingVertical: 8,
      paddingHorizontal: 12,
    },
    applyStop: { backgroundColor: colors.danger },
    applyText: { color: colors.onAccent, fontWeight: '800', fontSize: 12 },
  });
}