import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

const STORAGE_KEY = '@chiptune/show-kss-card';

type KssCardContextValue = {
  showKssCard: boolean;
  setShowKssCard: (show: boolean) => void;
  /** Runs when the user hides the MSX KSS card (e.g. stop live playback). */
  registerKssCardHideHandler: (handler: () => void) => () => void;
};

const KssCardContext = createContext<KssCardContextValue | null>(null);

export function KssCardProvider({ children }: { children: ReactNode }) {
  const [showKssCard, setShowState] = useState(false);
  const hideHandlers = useRef(new Set<() => void>());

  useEffect(() => {
    void (async () => {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored === '1') setShowState(true);
    })();
  }, []);

  const registerKssCardHideHandler = useCallback((handler: () => void) => {
    hideHandlers.current.add(handler);
    return () => hideHandlers.current.delete(handler);
  }, []);

  const setShowKssCard = useCallback((show: boolean) => {
    setShowState((prev) => {
      if (prev && !show) {
        for (const handler of hideHandlers.current) handler();
      }
      return show;
    });
    void AsyncStorage.setItem(STORAGE_KEY, show ? '1' : '0');
  }, []);

  const value = useMemo(
    (): KssCardContextValue => ({
      showKssCard,
      setShowKssCard,
      registerKssCardHideHandler,
    }),
    [showKssCard, setShowKssCard, registerKssCardHideHandler],
  );

  return <KssCardContext.Provider value={value}>{children}</KssCardContext.Provider>;
}

export function useKssCardSetting(): KssCardContextValue {
  const ctx = useContext(KssCardContext);
  if (!ctx) throw new Error('useKssCardSetting must be used within KssCardProvider');
  return ctx;
}