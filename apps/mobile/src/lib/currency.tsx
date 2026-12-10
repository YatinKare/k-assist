import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Check, X } from 'lucide-react-native';
import { colors } from '../data';
import { LiquidGlassSurface } from './liquidGlass';
import {
  SUPPORTED_HOME_CURRENCIES,
  detectDefaultHomeCurrency,
  getHomeCurrencyOption,
  isSupportedHomeCurrency,
  type HomeCurrencyCode,
  type HomeCurrencyOption,
} from './format';

const STORAGE_KEY = 'k-assist.home_currency';

type CurrencyContextValue = {
  currency: HomeCurrencyCode;
  currencyOption: HomeCurrencyOption;
  pickerVisible: boolean;
  setCurrency: (code: HomeCurrencyCode) => void;
  openPicker: () => void;
  closePicker: () => void;
};

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrencyState] = useState<HomeCurrencyCode>(() =>
    detectDefaultHomeCurrency(),
  );
  const [pickerVisible, setPickerVisible] = useState(false);
  const userSelectedRef = useRef(false);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (active && !userSelectedRef.current && stored && isSupportedHomeCurrency(stored)) {
          setCurrencyState(stored);
        }
      })
      .catch(() => {
        // Ignore storage read errors and keep detected default.
      });
    return () => {
      active = false;
    };
  }, []);

  const setCurrency = useCallback((code: HomeCurrencyCode) => {
    userSelectedRef.current = true;
    setCurrencyState(code);
    void AsyncStorage.setItem(STORAGE_KEY, code).catch(() => {
      // Ignore storage write errors.
    });
  }, []);

  const openPicker = useCallback(() => {
    setPickerVisible(true);
  }, []);

  const closePicker = useCallback(() => {
    setPickerVisible(false);
  }, []);

  const currencyOption = useMemo(() => getHomeCurrencyOption(currency), [currency]);

  const value = useMemo<CurrencyContextValue>(
    () => ({
      currency,
      currencyOption,
      pickerVisible,
      setCurrency,
      openPicker,
      closePicker,
    }),
    [currency, currencyOption, pickerVisible, setCurrency, openPicker, closePicker],
  );

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function CurrencyPickerOverlay() {
  const insets = useSafeAreaInsets();
  const { currency, pickerVisible, setCurrency, closePicker } = useCurrency();

  useEffect(() => {
    if (!pickerVisible) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      closePicker();
      return true;
    });
    return () => subscription.remove();
  }, [pickerVisible, closePicker]);

  if (!pickerVisible) return null;

  const handleSelect = (code: HomeCurrencyCode) => {
    void Haptics.selectionAsync();
    setCurrency(code);
    closePicker();
  };

  return (
    <View style={[styles.backdrop, { paddingBottom: Math.max(insets.bottom, 16) }]} pointerEvents="auto">
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityLabel="Close currency picker"
        onPress={closePicker}
      />
      <LiquidGlassSurface
        glassEffectStyle="regular"
        tintColor="#FFFFFFD6"
        style={styles.sheet}
        fallbackStyle={styles.sheetFallback}
        accessibilityViewIsModal
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>Display currency</Text>
            <Text style={styles.subtitle}>
              Approximate prices shown alongside KRW
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close currency picker"
            onPress={closePicker}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <LiquidGlassSurface
              glassEffectStyle="regular"
              isInteractive
              tintColor="#FFFFFFB8"
              style={styles.closeButtonSurface}
              fallbackStyle={styles.closeButtonFallback}
            >
              <X size={18} color={colors.navy} strokeWidth={2.2} />
            </LiquidGlassSurface>
          </Pressable>
        </View>

        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {SUPPORTED_HOME_CURRENCIES.map((option, index) => {
            const isSelected = option.code === currency;
            return (
              <Pressable
                key={option.code}
                testID={`currency-option-${option.code}`}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${option.code}, ${option.name}`}
                onPress={() => handleSelect(option.code)}
                style={({ pressed }) => [
                  styles.row,
                  isSelected && styles.rowSelected,
                  index < SUPPORTED_HOME_CURRENCIES.length - 1 && styles.rowDivider,
                  pressed && styles.pressed,
                ]}
              >
                <View style={[styles.symbolBadge, isSelected && styles.symbolBadgeSelected]}>
                  <Text style={[styles.symbolText, isSelected && styles.symbolTextSelected]}>
                    {option.symbol}
                  </Text>
                </View>
                <View style={styles.rowCopy}>
                  <Text style={[styles.codeText, isSelected && styles.codeTextSelected]}>
                    {option.code}
                  </Text>
                  <Text style={styles.nameText} numberOfLines={1}>
                    {option.name}
                  </Text>
                </View>
                {isSelected ? (
                  <View style={styles.checkWrap}>
                    <Check size={14} color={colors.white} strokeWidth={2.5} />
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </LiquidGlassSurface>
    </View>
  );
}

export function useCurrency(): CurrencyContextValue {
  const context = useContext(CurrencyContext);
  if (!context) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return context;
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    elevation: 100,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
    padding: 16,
  },
  sheet: {
    borderRadius: 24,
    maxHeight: '78%',
    overflow: 'hidden',
  },
  sheetFallback: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF1F6',
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: colors.navy,
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.4,
  },
  subtitle: {
    color: colors.muted,
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    lineHeight: 17,
  },
  closeButtonSurface: {
    width: 34,
    height: 34,
    borderRadius: 17,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonFallback: {
    backgroundColor: colors.cream,
  },
  list: {
    flexGrow: 0,
  },
  listContent: {
    paddingVertical: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  rowSelected: {
    backgroundColor: '#F3F7FF',
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#EEF1F6',
  },
  symbolBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbolBadgeSelected: {
    backgroundColor: colors.pale,
  },
  symbolText: {
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
  },
  symbolTextSelected: {
    color: colors.blue,
  },
  rowCopy: {
    flex: 1,
    gap: 1,
  },
  codeText: {
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    lineHeight: 19,
  },
  codeTextSelected: {
    color: colors.blue,
  },
  nameText: {
    color: colors.muted,
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    lineHeight: 16,
  },
  checkWrap: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
});
