import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { I18nProvider } from './i18n/I18nProvider';
import { KssCardProvider } from './preferences/KssCardProvider';
import { CreateScreen } from './screens/CreateScreen';
import { ThemeProvider, useTheme } from './theme/ThemeProvider';

function AppBody() {
  const { colors, statusBarStyle } = useTheme();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <CreateScreen />
      <StatusBar style={statusBarStyle} />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <I18nProvider>
          <KssCardProvider>
            <AppBody />
          </KssCardProvider>
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}