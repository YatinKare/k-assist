import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  Check,
  Compass,
  Flag,
  Globe2,
  MapPin,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react-native';
import { colors } from './data';
import { LANGUAGE_OPTIONS, NATIONALITY_OPTIONS } from './lib/onboarding';

type OnboardingFlowProps = {
  initialNationality?: string;
  initialLanguage?: string;
  onComplete: (selection: { nationality: string; language: string }) => void;
};

const TOTAL_STEPS = 4;

export default function OnboardingFlow({
  initialNationality = '',
  initialLanguage = '',
  onComplete,
}: OnboardingFlowProps) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [nationality, setNationality] = useState(initialNationality);
  const [language, setLanguage] = useState(initialLanguage);

  const isLastStep = step === TOTAL_STEPS - 1;
  const canFinish = nationality.trim().length > 0 && language.trim().length > 0;

  const handleNext = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (isLastStep) {
      if (!canFinish) return;
      onComplete({ nationality, language });
      return;
    }
    setStep((prev) => Math.min(prev + 1, TOTAL_STEPS - 1));
  };

  const handleBack = () => {
    void Haptics.selectionAsync();
    setStep((prev) => Math.max(prev - 1, 0));
  };

  const handleSkipToPreferences = () => {
    void Haptics.selectionAsync();
    setStep(TOTAL_STEPS - 1);
  };

  return (
    <View testID="onboarding-screen" style={styles.screen}>
      <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
        {step > 0 ? (
          <Pressable
            testID="onboarding-back"
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={handleBack}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          >
            <ArrowLeft size={19} color={colors.navy} />
          </Pressable>
        ) : (
          <View style={styles.brand}>
            <View style={styles.mark}>
              <Text style={styles.markText}>K</Text>
            </View>
            <Text style={styles.wordmark}>
              K-Assist<Text style={styles.wordmarkDot}>.</Text>
            </Text>
          </View>
        )}

        <View style={styles.dotsRow} accessibilityLabel={`Step ${step + 1} of ${TOTAL_STEPS}`}>
          {Array.from({ length: TOTAL_STEPS }).map((_, index) => {
            const active = index === step;
            return (
              <View
                key={index}
                style={[styles.dot, active && styles.dotActive]}
              />
            );
          })}
        </View>

        {!isLastStep ? (
          <Pressable
            testID="onboarding-skip"
            accessibilityRole="button"
            accessibilityLabel="Skip to preferences"
            onPress={handleSkipToPreferences}
            style={({ pressed }) => [styles.skipButton, pressed && styles.pressed]}
          >
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
        ) : (
          <View style={styles.topSpacer} />
        )}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {step === 0 ? (
          <View style={styles.slideBody}>
            <View style={styles.heroIconWrap}>
              <Compass size={34} color={colors.blue} strokeWidth={2} />
            </View>
            <Text style={styles.eyebrow}>WELCOME TO K-ASSIST</Text>
            <Text style={styles.title}>Local help in Korea, in your language</Text>
            <Text style={styles.subtitle}>
              K-Assist connects newcomers in Busan with friendly bilingual helpers who can join you
              for everyday appointments, forms, and errands.
            </Text>
            <View style={styles.card}>
              <View style={styles.featureRow}>
                <View style={styles.featureIcon}>
                  <MapPin size={18} color={colors.blue} strokeWidth={2} />
                </View>
                <View style={styles.featureTextWrap}>
                  <Text style={styles.featureTitle}>Real local guidance</Text>
                  <Text style={styles.featureCopy}>
                    Bank accounts, phone SIM setup, ARC paperwork, housing viewings, and more.
                  </Text>
                </View>
              </View>
              <View style={styles.divider} />
              <View style={styles.featureRow}>
                <View style={styles.featureIcon}>
                  <Globe2 size={18} color={colors.blue} strokeWidth={2} />
                </View>
                <View style={styles.featureTextWrap}>
                  <Text style={styles.featureTitle}>Speak comfortably</Text>
                  <Text style={styles.featureCopy}>
                    Match with helpers who speak both Korean and your preferred language.
                  </Text>
                </View>
              </View>
            </View>
          </View>
        ) : step === 1 ? (
          <View style={styles.slideBody}>
            <View style={styles.heroIconWrap}>
              <CalendarCheck size={34} color={colors.blue} strokeWidth={2} />
            </View>
            <Text style={styles.eyebrow}>HOW IT WORKS</Text>
            <Text style={styles.title}>Find help and book in minutes</Text>
            <Text style={styles.subtitle}>
              Everything you need to compare helpers and reserve a session is right up front.
            </Text>
            <View style={styles.card}>
              <View style={styles.stepRow}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>1</Text>
                </View>
                <View style={styles.featureTextWrap}>
                  <Text style={styles.featureTitle}>Pick a service</Text>
                  <Text style={styles.featureCopy}>
                    Choose from bank visits, phone plans, government forms, housing, or campus admin.
                  </Text>
                </View>
              </View>
              <View style={styles.divider} />
              <View style={styles.stepRow}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>2</Text>
                </View>
                <View style={styles.featureTextWrap}>
                  <Text style={styles.featureTitle}>Compare local helpers</Text>
                  <Text style={styles.featureCopy}>
                    Check each helper’s languages, neighborhood, bio, and transparent hourly rates.
                  </Text>
                </View>
              </View>
              <View style={styles.divider} />
              <View style={styles.stepRow}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>3</Text>
                </View>
                <View style={styles.featureTextWrap}>
                  <Text style={styles.featureTitle}>Reserve a time</Text>
                  <Text style={styles.featureCopy}>
                    Select an open time slot, pick in-person or video, and send your booking request.
                  </Text>
                </View>
              </View>
            </View>
          </View>
        ) : step === 2 ? (
          <View style={styles.slideBody}>
            <View style={styles.heroIconWrap}>
              <ShieldCheck size={34} color={colors.blue} strokeWidth={2} />
            </View>
            <Text style={styles.eyebrow}>START AT YOUR OWN PACE</Text>
            <Text style={styles.title}>Browse freely, sign in when ready</Text>
            <Text style={styles.subtitle}>
              Explore services, view helper profiles, and check available times right away — no
              account required to look around.
            </Text>
            <View style={styles.card}>
              <View style={styles.featureRow}>
                <View style={styles.featureIcon}>
                  <Sparkles size={18} color={colors.blue} strokeWidth={2} />
                </View>
                <View style={styles.featureTextWrap}>
                  <Text style={styles.featureTitle}>Low-friction browsing</Text>
                  <Text style={styles.featureCopy}>
                    Preview services, rates, and open slots before creating an account.
                  </Text>
                </View>
              </View>
              <View style={styles.divider} />
              <View style={styles.featureRow}>
                <View style={styles.featureIcon}>
                  <Users size={18} color={colors.blue} strokeWidth={2} />
                </View>
                <View style={styles.featureTextWrap}>
                  <Text style={styles.featureTitle}>Sign in only when you act</Text>
                  <Text style={styles.featureCopy}>
                    We’ll ask you to sign in only when confirming a booking, messaging a helper,
                    checking My Bookings, or switching to Helper mode.
                  </Text>
                </View>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.slideBody}>
            <Text style={styles.eyebrow}>PERSONALIZE K-ASSIST</Text>
            <Text style={styles.title}>Choose your nationality & language</Text>
            <Text style={styles.subtitle}>
              We’ll save your choices to personalize helper matches and your app header.
            </Text>

            <View style={styles.pickerSection}>
              <View style={styles.pickerHeader}>
                <Flag size={16} color={colors.blue} strokeWidth={2.1} />
                <Text style={styles.pickerTitle}>Nationality</Text>
              </View>
              <View style={styles.chipGrid}>
                {NATIONALITY_OPTIONS.map((option) => {
                  const selected = nationality === option;
                  return (
                    <Pressable
                      key={option}
                      testID={`onboarding-nationality-${option}`}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setNationality(option);
                      }}
                      style={({ pressed }) => [
                        styles.chip,
                        selected && styles.chipSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      {selected ? <Check size={14} color={colors.white} strokeWidth={2.5} /> : null}
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {option}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.pickerSection}>
              <View style={styles.pickerHeader}>
                <Globe2 size={16} color={colors.blue} strokeWidth={2.1} />
                <Text style={styles.pickerTitle}>Preferred language</Text>
              </View>
              <View style={styles.chipGrid}>
                {LANGUAGE_OPTIONS.map((option) => {
                  const selected = language === option;
                  return (
                    <Pressable
                      key={option}
                      testID={`onboarding-language-${option}`}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setLanguage(option);
                      }}
                      style={({ pressed }) => [
                        styles.chip,
                        selected && styles.chipSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      {selected ? <Check size={14} color={colors.white} strokeWidth={2.5} /> : null}
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {option}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {isLastStep && !canFinish ? (
          <Text style={styles.hintText}>
            Select both your nationality and preferred language to continue.
          </Text>
        ) : null}
        <Pressable
          testID={isLastStep ? 'onboarding-get-started' : 'onboarding-continue'}
          accessibilityRole="button"
          accessibilityLabel={isLastStep ? 'Get started' : 'Continue'}
          accessibilityState={{ disabled: isLastStep && !canFinish }}
          disabled={isLastStep && !canFinish}
          onPress={handleNext}
          style={({ pressed }) => [
            styles.primaryButton,
            isLastStep && !canFinish && styles.primaryButtonDisabled,
            pressed && (!isLastStep || canFinish) && styles.pressed,
          ]}
        >
          <Text style={styles.primaryButtonText}>
            {isLastStep ? 'Get started' : 'Continue'}
          </Text>
          <ArrowRight size={18} color={colors.white} strokeWidth={2.2} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
    gap: 12,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mark: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-7deg' }],
  },
  markText: {
    fontFamily: 'Manrope_800ExtraBold',
    color: colors.white,
    fontSize: 16,
  },
  wordmark: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 18,
    color: colors.navy,
    letterSpacing: -0.6,
  },
  wordmarkDot: {
    color: colors.blue,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: '#CBD5E1',
  },
  dotActive: {
    width: 22,
    backgroundColor: colors.blue,
  },
  skipButton: {
    minWidth: 44,
    minHeight: 40,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  skipText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: colors.muted,
  },
  topSpacer: {
    width: 40,
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
  },
  slideBody: {
    gap: 14,
  },
  heroIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: colors.pale,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  eyebrow: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 12,
    letterSpacing: 0.8,
    color: colors.blue,
  },
  title: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.7,
    color: colors.navy,
  },
  subtitle: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
  },
  card: {
    marginTop: 8,
    backgroundColor: colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
    gap: 14,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  featureIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  stepBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  stepBadgeText: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 14,
    color: colors.white,
  },
  featureTextWrap: {
    flex: 1,
    gap: 3,
  },
  featureTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    lineHeight: 20,
    color: colors.navy,
  },
  featureCopy: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
  },
  divider: {
    height: 1,
    backgroundColor: colors.line,
  },
  pickerSection: {
    marginTop: 6,
    gap: 10,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pickerTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    color: colors.navy,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipSelected: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  chipText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: colors.navy,
  },
  chipTextSelected: {
    color: colors.white,
    fontFamily: 'Manrope_700Bold',
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.cream,
    gap: 10,
  },
  hintText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
    textAlign: 'center',
  },
  primaryButton: {
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: colors.blue,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  primaryButtonDisabled: {
    backgroundColor: '#B8C9F3',
  },
  primaryButtonText: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 15,
    color: colors.white,
  },
  pressed: {
    opacity: 0.78,
  },
});
