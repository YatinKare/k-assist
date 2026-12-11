import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'k-assist.onboarding_preferences';

export const NATIONALITY_OPTIONS = [
  'United States',
  'India',
  'Philippines',
  'United Kingdom',
  'Canada',
  'Australia',
  'Vietnam',
  'China',
  'Japan',
  'Indonesia',
  'Thailand',
  'Germany',
  'France',
  'Other',
] as const;

export const LANGUAGE_OPTIONS = [
  'English',
  'Korean',
  'Hindi',
  'Tagalog',
  'Vietnamese',
  'Chinese',
  'Japanese',
  'Indonesian',
  'Spanish',
  'French',
] as const;

export type OnboardingPreferences = {
  completed: boolean;
  nationalities: string[];
  languages: string[];
};

type StoredPreferences = Partial<OnboardingPreferences> & {
  nationality?: string;
  language?: string;
};

const DEFAULT_PREFERENCES: OnboardingPreferences = {
  completed: false,
  nationalities: ['United States'],
  languages: ['English'],
};

type OnboardingContextValue = {
  hydrated: boolean;
  completed: boolean;
  nationalities: string[];
  languages: string[];
  nationality: string;
  language: string;
  completeOnboarding: (selection: { nationalities: string[]; languages: string[] }) => Promise<void>;
  updatePreferences: (selection: { nationalities: string[]; languages: string[] }) => Promise<void>;
};

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

function normalizeList(list: unknown, fallbackSingle?: unknown): string[] {
  if (Array.isArray(list)) {
    const cleaned = list
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => item.trim());
    if (cleaned.length > 0) return [...new Set(cleaned)];
  }
  if (typeof fallbackSingle === 'string' && fallbackSingle.trim().length > 0) {
    return [fallbackSingle.trim()];
  }
  return [];
}

function parseStoredPreferences(raw: string | null): OnboardingPreferences | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredPreferences;
    const nationalities = normalizeList(parsed?.nationalities, parsed?.nationality);
    const languages = normalizeList(parsed?.languages, parsed?.language);
    if (
      parsed &&
      typeof parsed.completed === 'boolean' &&
      nationalities.length > 0 &&
      languages.length > 0
    ) {
      return {
        completed: parsed.completed,
        nationalities,
        languages,
      };
    }
  } catch {
    // Ignore malformed storage values and treat as not completed.
  }
  return null;
}

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [preferences, setPreferences] = useState<OnboardingPreferences>(DEFAULT_PREFERENCES);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!active) return;
        const parsed = parseStoredPreferences(raw);
        if (parsed) {
          setPreferences(parsed);
        }
      })
      .catch(() => {
        // Ignore storage read errors and fall back to first-launch onboarding.
      })
      .finally(() => {
        if (active) setHydrated(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const persist = useCallback(async (next: OnboardingPreferences) => {
    setPreferences(next);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Keep in-memory state even if storage write fails.
    }
  }, []);

  const completeOnboarding = useCallback(
    async ({ nationalities, languages }: { nationalities: string[]; languages: string[] }) => {
      await persist({
        completed: true,
        nationalities: normalizeList(nationalities),
        languages: normalizeList(languages),
      });
    },
    [persist],
  );

  const updatePreferences = useCallback(
    async ({ nationalities, languages }: { nationalities: string[]; languages: string[] }) => {
      await persist({
        completed: true,
        nationalities: normalizeList(nationalities),
        languages: normalizeList(languages),
      });
    },
    [persist],
  );

  const value = useMemo<OnboardingContextValue>(
    () => ({
      hydrated,
      completed: preferences.completed,
      nationalities: preferences.nationalities,
      languages: preferences.languages,
      nationality: preferences.nationalities[0] ?? DEFAULT_PREFERENCES.nationalities[0],
      language: preferences.languages[0] ?? DEFAULT_PREFERENCES.languages[0],
      completeOnboarding,
      updatePreferences,
    }),
    [hydrated, preferences, completeOnboarding, updatePreferences],
  );

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding(): OnboardingContextValue {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }
  return ctx;
}
