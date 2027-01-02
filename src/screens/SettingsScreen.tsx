import Constants from 'expo-constants';
import type { ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '../i18n/I18nProvider';
import type { LanguagePreference } from '../i18n/resolveLocale';
import type { TranslationKey } from '../i18n/locales/ko';
import { useKssCardSetting } from '../preferences/KssCardProvider';
import { useTheme } from '../theme/ThemeProvider';
import { THEMES, type ThemeColors, type ThemeId } from '../theme/themes';
import { useThemedStyles } from '../theme/useThemedStyles';

type Props = {
  onClose: () => void;
};

const LANGUAGE_OPTIONS: {
  value: LanguagePreference;
  labelKey: TranslationKey;
}[] = [
  { value: 'system', labelKey: 'settings.languageSystem' },
  { value: 'ko', labelKey: 'settings.languageKo' },
  { value: 'en', labelKey: 'settings.languageEn' },
];

const THEME_OPTIONS: { value: ThemeId; labelKey: TranslationKey }[] = [
  { value: 'midnight', labelKey: 'settings.themeMidnight' },
  { value: 'darkGreen', labelKey: 'settings.themeDarkGreen' },
  { value: 'light', labelKey: 'settings.themeLight' },
];

function ThemeSwatch({ id }: { id: ThemeId }) {
  const c = THEMES[id].colors;
  const palette = [c.bg, c.accent, c.card] as const;
  return (
    <View style={swatchStyles.row}>
      {palette.map((hex) => (
        <View key={hex} style={[swatchStyles.dot, { backgroundColor: hex }]} />
      ))}
    </View>
  );
}

const swatchStyles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 3 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});

type SettingChipStyles = ReturnType<typeof createStyles>;

function SettingChip({
  label,
  active,
  onPress,
  leading,
  styles,
  fill,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  leading?: ReactNode;
  styles: SettingChipStyles;
  /** Equal-width cell in a single row (no wrap). */
  fill?: boolean;
}) {
  const stacked = fill && leading != null;
  return (
    <Pressable
      style={[
        styles.chip,
        fill && styles.chipFill,
        stacked && styles.chipStacked,
        active && styles.chipActive,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
    >
      {leading}
      <Text
        style={[
          styles.chipText,
          fill && styles.chipTextFill,
          active && styles.chipTextActive,
        ]}
        numberOfLines={stacked ? 2 : 1}
        adjustsFontSizeToFit={fill}
        minimumFontScale={0.85}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function SettingsScreen({ onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { t, languagePreference, setLanguagePreference } = useI18n();
  const { themeId, setThemeId } = useTheme();
  const { showKssCard, setShowKssCard } = useKssCardSetting();
  const styles = useThemedStyles(createStyles);
  const version = Constants.expoConfig?.version ?? '1.5.0';

  const openSystemSettings = () => {
    void Linking.openSettings();
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom + 8 }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{t('settings.title')}</Text>
        <Pressable onPress={onClose} hitSlop={8}>
          <Text style={styles.close}>{t('common.close')}</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionLabel}>{t('settings.language')}</Text>
        <View style={styles.chipRowFill}>
          {LANGUAGE_OPTIONS.map((opt) => (
            <SettingChip
              key={opt.value}
              label={t(opt.labelKey)}
              active={languagePreference === opt.value}
              onPress={() => setLanguagePreference(opt.value)}
              styles={styles}
              fill
            />
          ))}
        </View>

        <Text style={styles.sectionLabel}>{t('settings.theme')}</Text>
        <View style={styles.chipRowFill}>
          {THEME_OPTIONS.map((opt) => (
            <SettingChip
              key={opt.value}
              label={t(opt.labelKey)}
              active={themeId === opt.value}
              onPress={() => setThemeId(opt.value)}
              leading={<ThemeSwatch id={opt.value} />}
              styles={styles}
              fill
            />
          ))}
        </View>

        <Text style={styles.sectionLabel}>{t('settings.kssCard')}</Text>
        <View style={styles.chipRowFill}>
          <SettingChip
            label={t('settings.kssCardShow')}
            active={showKssCard}
            onPress={() => setShowKssCard(true)}
            styles={styles}
            fill
          />
          <SettingChip
            label={t('settings.kssCardHide')}
            active={!showKssCard}
            onPress={() => setShowKssCard(false)}
            styles={styles}
            fill
          />
        </View>

        <Text style={styles.sectionLabel}>{t('settings.about')}</Text>
        <View style={styles.card}>
          <Text style={styles.appName}>{t('settings.appName')}</Text>
          <Text style={styles.body}>{t('settings.aboutLine')}</Text>
          <Text style={styles.version}>{t('settings.version', { version })}</Text>
        </View>

        <Text style={styles.sectionLabel}>{t('settings.privacy')}</Text>
        <View style={styles.card}>
          <Text style={styles.body}>{t('settings.privacyBody')}</Text>
          <Pressable style={styles.settingsBtn} onPress={openSystemSettings}>
            <Text style={styles.settingsBtnText}>{t('settings.openSettings')}</Text>
          </Pressable>
          <Text style={styles.caption}>{t('settings.openSettingsHint')}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.card,
    },
    headerTitle: { color: colors.text, fontSize: 20, fontWeight: '800' },
    close: { color: colors.accent, fontWeight: '700', fontSize: 15 },
    content: { padding: 20, gap: 8, paddingBottom: 32 },
    sectionLabel: {
      color: colors.textDim,
      fontSize: 12,
      fontWeight: '600',
      marginTop: 8,
      marginBottom: 4,
      marginLeft: 4,
    },
    chipRowFill: {
      flexDirection: 'row',
      gap: 6,
      marginBottom: 4,
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 8,
      paddingHorizontal: 10,
      borderRadius: 12,
      backgroundColor: colors.card,
    },
    chipFill: {
      flex: 1,
      minWidth: 0,
      paddingHorizontal: 6,
    },
    chipStacked: {
      flexDirection: 'column',
      paddingVertical: 10,
      gap: 5,
    },
    chipActive: {
      backgroundColor: colors.elevated,
      borderWidth: 1,
      borderColor: colors.accent,
    },
    chipText: { color: colors.text, fontSize: 13, fontWeight: '600' },
    chipTextFill: { fontSize: 11, textAlign: 'center', width: '100%' },
    chipTextActive: { color: colors.accent, fontWeight: '700' },
    card: {
      backgroundColor: colors.card,
      borderRadius: 12,
      padding: 14,
      gap: 10,
    },
    appName: { color: colors.text, fontSize: 17, fontWeight: '800' },
    body: { color: colors.textDim, fontSize: 14, lineHeight: 21 },
    version: { color: colors.text, fontSize: 13, fontWeight: '600' },
    settingsBtn: {
      marginTop: 4,
      alignSelf: 'flex-start',
      backgroundColor: colors.accent,
      borderRadius: 10,
      paddingVertical: 10,
      paddingHorizontal: 14,
    },
    settingsBtnText: { color: colors.onAccent, fontWeight: '800', fontSize: 14 },
    caption: { color: colors.textDim, fontSize: 11 },
  });
}