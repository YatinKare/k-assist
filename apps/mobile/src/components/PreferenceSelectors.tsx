import { useMemo, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Check, Search, X } from 'lucide-react-native';
import { colors } from '../data';
import {
  LANGUAGE_OPTIONS,
  NATIONALITY_OPTIONS,
  POPULAR_NATIONALITIES,
} from '../lib/onboarding';

const COUNTRY_SEARCH_ALIASES: Record<string, string[]> = {
  'South Korea': ['korea', 'rok', 'republic of korea', '한국', '대한민국'],
  'United States': ['usa', 'us', 'america', 'american'],
  'United Kingdom': ['uk', 'britain', 'british', 'england'],
  'United Arab Emirates': ['uae', 'dubai'],
  'Czech Republic': ['czechia'],
  Uzbekistan: ['uzbek', 'uzb'],
  Kazakhstan: ['kazakh', 'kazak', 'kz'],
  Nepal: ['nepali', 'nepalese', 'np'],
  Indonesia: ['indonesian', 'bahasa', 'id'],
};

export function filterNationalities(query: string): string[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return [...POPULAR_NATIONALITIES];
  }
  return NATIONALITY_OPTIONS.filter((country) => {
    if (country.toLowerCase().includes(normalized)) return true;
    const aliases = COUNTRY_SEARCH_ALIASES[country];
    return aliases ? aliases.some((alias) => alias.includes(normalized)) : false;
  });
}

type CountryMultiSelectorProps = {
  selected: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  testIdPrefix?: string;
  chipSurface?: 'cream' | 'glass';
};

export function CountryMultiSelector({
  selected,
  onChange,
  disabled = false,
  testIdPrefix = 'nationality',
  chipSurface = 'cream',
}: CountryMultiSelectorProps) {
  const [query, setQuery] = useState('');

  const visibleOptions = useMemo(() => {
    const matches = filterNationalities(query);
    if (!query.trim()) {
      // Keep already-selected countries visible even if outside the popular shortcut set
      const extraSelected = selected.filter((item) => !matches.includes(item));
      return [...extraSelected, ...matches];
    }
    return matches;
  }, [query, selected]);

  const toggle = (country: string) => {
    if (disabled) return;
    void Haptics.selectionAsync();
    const exists = selected.includes(country);
    const next = exists
      ? selected.filter((item) => item !== country)
      : [...selected, country];
    onChange(next);
    Keyboard.dismiss();
  };

  return (
    <View style={styles.container}>
      {selected.length > 0 ? (
        <View style={styles.selectedRow}>
          {selected.map((country) => (
            <Pressable
              key={`selected-${country}`}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${country}`}
              disabled={disabled}
              onPress={() => toggle(country)}
              style={({ pressed }) => [styles.selectedPill, pressed && styles.pressed]}
            >
              <Text style={styles.selectedPillText}>{country}</Text>
              <X size={13} color={colors.white} strokeWidth={2.4} />
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={[styles.searchBox, chipSurface === 'glass' && styles.searchBoxGlass]}>
        <Search size={15} color={colors.muted} />
        <TextInput
          testID={`${testIdPrefix}-search`}
          value={query}
          onChangeText={setQuery}
          editable={!disabled}
          placeholder="Search country (e.g. Korea, India, USA...)"
          placeholderTextColor={colors.muted}
          returnKeyType="done"
          onSubmitEditing={() => Keyboard.dismiss()}
          autoCorrect={false}
          style={styles.searchInput}
        />
        {query.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear country search"
            onPress={() => {
              setQuery('');
              Keyboard.dismiss();
            }}
            hitSlop={8}
          >
            <X size={15} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>

      {visibleOptions.length > 0 ? (
        <View style={styles.chipGrid}>
          {visibleOptions.map((option) => {
            const isSelected = selected.includes(option);
            return (
              <Pressable
                key={option}
                testID={`${testIdPrefix}-${option}`}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSelected, disabled }}
                disabled={disabled}
                onPress={() => toggle(option)}
                style={({ pressed }) => [
                  styles.chip,
                  chipSurface === 'glass' && styles.chipGlass,
                  isSelected && styles.chipSelected,
                  pressed && !disabled && styles.pressed,
                ]}
              >
                {isSelected ? <Check size={13} color={colors.white} strokeWidth={2.5} /> : null}
                <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                  {option}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Text style={styles.emptyText}>
          No country matched “{query.trim()}”. Try another spelling or select Other.
        </Text>
      )}
    </View>
  );
}

type LanguageMultiSelectorProps = {
  selected: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  testIdPrefix?: string;
  chipSurface?: 'cream' | 'glass';
};

export function LanguageMultiSelector({
  selected,
  onChange,
  disabled = false,
  testIdPrefix = 'language',
  chipSurface = 'cream',
}: LanguageMultiSelectorProps) {
  const options = useMemo(() => {
    const extraSelected = selected.filter(
      (item) => !(LANGUAGE_OPTIONS as readonly string[]).includes(item),
    );
    return [...LANGUAGE_OPTIONS, ...extraSelected];
  }, [selected]);

  const toggle = (lang: string) => {
    if (disabled) return;
    void Haptics.selectionAsync();
    const exists = selected.includes(lang);
    const next = exists ? selected.filter((item) => item !== lang) : [...selected, lang];
    onChange(next);
    Keyboard.dismiss();
  };

  return (
    <View style={styles.chipGrid}>
      {options.map((option) => {
        const isSelected = selected.includes(option);
        return (
          <Pressable
            key={option}
            testID={`${testIdPrefix}-${option}`}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isSelected, disabled }}
            disabled={disabled}
            onPress={() => toggle(option)}
            style={({ pressed }) => [
              styles.chip,
              chipSurface === 'glass' && styles.chipGlass,
              isSelected && styles.chipSelected,
              pressed && !disabled && styles.pressed,
            ]}
          >
            {isSelected ? <Check size={13} color={colors.white} strokeWidth={2.5} /> : null}
            <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
              {option}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  selectedRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  selectedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.navy,
  },
  selectedPillText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: colors.white,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cream,
    paddingHorizontal: 11,
  },
  searchBoxGlass: {
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderColor: 'rgba(227, 231, 239, 0.95)',
  },
  searchInput: {
    flex: 1,
    minHeight: 40,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: colors.navy,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipGlass: {
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderColor: 'rgba(227, 231, 239, 0.95)',
  },
  chipSelected: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  chipText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: colors.navy,
  },
  chipTextSelected: {
    color: colors.white,
    fontFamily: 'Manrope_700Bold',
  },
  emptyText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: colors.muted,
  },
  pressed: {
    opacity: 0.78,
  },
});
