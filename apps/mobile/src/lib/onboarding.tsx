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
  nationality: string;
  language: string;
};

type StoredPreferences = Partial<OnboardingPreferences>;

const DEFAULT_PREFERENCES: OnboardingPreferences = {
  completed: false,
  nationality: 'United States',
  language: 'English',
};

type OnboardingContextValue = {
  hydrated: boolean;
  completed: boolean;
  nationality: string;
  language: string;
  completeOnboarding: (selection: { nationality: string; language: string }) => Promise<void>;
  updatePreferences: (selection: { nationality: string; language: string }) => Promise<void>;
};

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

function parseStoredPreferences(raw: string | null): OnboardingPreferences | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredPreferences;
    if (
      parsed &&
      typeof parsed.completed === 'boolean' &&
      typeof parsed.nationality === 'string' &&
      parsed.nationality.trim().length > 0 &&
      typeof parsed.language === 'string' &&
      parsed.language.trim().length > 0
    ) {
      return {
        completed: parsed.completed,
        nationality: parsed.nationality.trim(),
        language: parsed.language.trim(),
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
    async ({ nationality, language }: { nationality: string; language: string }) => {
      await persist({
        completed: true,
        nationality: nationality.trim(),
        language: language.trim(),
      });
    },
    [persist],
  );

  const updatePreferences = useCallback(
    async ({ nationality, language }: { nationality: string; language: string }) => {
      await persist({
        completed: true,
        nationality: nationality.trim(),
        language: language.trim(),
      });
    },
    [persist],
  );

  const value = useMemo<OnboardingContextValue>(
    () => ({
      hydrated,
      completed: preferences.completed,
      nationality: preferences.nationality,
      language: preferences.language,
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
