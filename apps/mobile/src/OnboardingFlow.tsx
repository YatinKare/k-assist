import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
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
import { LiquidGlassGroup, LiquidGlassSurface } from './lib/liquidGlass';
import { LANGUAGE_OPTIONS, NATIONALITY_OPTIONS } from './lib/onboarding';
import { useReducedMotion } from './useReducedMotion';

export type OnboardingRoleChoice = 'seeker' | 'helper';

type OnboardingFlowProps = {
  initialNationalities?: string[];
  initialLanguages?: string[];
  onComplete: (selection: {
    nationalities: string[];
    languages: string[];
    role: OnboardingRoleChoice;
  }) => void;
};

const TOTAL_STEPS = 5;

const SLIDE_BACKGROUNDS: readonly ImageSourcePropType[] = [
  require('../assets/onboarding-bg-1.jpg'),
  require('../assets/onboarding-bg-2.jpg'),
  require('../assets/onboarding-bg-3.jpg'),
  require('../assets/onboarding-bg-4.jpg'),
  require('../assets/onboarding-bg-5.jpg'),
];

function toggleItem(list: string[], item: string): string[] {
  return list.includes(item) ? list.filter((entry) => entry !== item) : [...list, item];
}

export default function OnboardingFlow({
  initialNationalities = [],
  initialLanguages = [],
  onComplete,
}: OnboardingFlowProps) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [step, setStep] = useState(0);
  const [nationalities, setNationalities] = useState<string[]>(initialNationalities);
  const [languages, setLanguages] = useState<string[]>(initialLanguages);

  const directionRef = useRef<1 | -1>(1);
  const hasMountedRef = useRef(false);
  const slideOpacity = useRef(new Animated.Value(1)).current;
  const slideTranslateX = useRef(new Animated.Value(0)).current;
  const bgOpacities = useRef(
    SLIDE_BACKGROUNDS.map((_, index) => new Animated.Value(index === 0 ? 1 : 0)),
  ).current;

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    if (reducedMotion) {
      slideOpacity.setValue(1);
      slideTranslateX.setValue(0);
      bgOpacities.forEach((val, idx) => val.setValue(idx === step ? 1 : 0));
      return;
    }

    slideOpacity.setValue(0);
    slideTranslateX.setValue(directionRef.current * 28);

    Animated.parallel([
      Animated.timing(slideOpacity, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(slideTranslateX, {
        toValue: 0,
        duration: 300,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      ...bgOpacities.map((val, idx) =>
        Animated.timing(val, {
          toValue: idx === step ? 1 : 0,
          duration: 380,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ),
    ]).start();
  }, [step, reducedMotion, slideOpacity, slideTranslateX, bgOpacities]);

  const isPreferencesStep = step === 3;
  const isRoleStep = step === TOTAL_STEPS - 1;
  const canContinuePreferences = nationalities.length > 0 && languages.length > 0;

  const handleNext = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (isPreferencesStep && !canContinuePreferences) return;
    directionRef.current = 1;
    setStep((prev) => Math.min(prev + 1, TOTAL_STEPS - 1));
  };

  const handleBack = () => {
    void Haptics.selectionAsync();
    directionRef.current = -1;
    setStep((prev) => Math.max(prev - 1, 0));
  };

  const handleChooseRole = (role: OnboardingRoleChoice) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onComplete({ nationalities, languages, role });
  };

  return (
    <View testID="onboarding-screen" style={styles.screen}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {SLIDE_BACKGROUNDS.map((source, index) => (
          <Animated.Image
            key={index}
            source={source}
            resizeMode="cover"
            style={[styles.bgImage, { opacity: bgOpacities[index] }]}
          />
        ))}
        <LinearGradient
          colors={[
            'rgba(247, 246, 242, 0.42)',
            'rgba(247, 246, 242, 0.68)',
            'rgba(247, 246, 242, 0.50)',
          ]}
          locations={[0, 0.55, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>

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

        <View style={step === 0 ? styles.topBrandSpacer : styles.topSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          isRoleStep && styles.roleContentCentered,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={[
            styles.animatedSlide,
            isRoleStep && styles.animatedSlideCentered,
            {
              opacity: slideOpacity,
              transform: [{ translateX: slideTranslateX }],
            },
          ]}
        >
          {step === 0 ? (
            <View style={styles.slideBody}>
              <View style={styles.heroIconWrap}>
                <Compass size={34} color={colors.blue} strokeWidth={2} />
              </View>
              <Text style={styles.title}>Local help in Korea, in your language</Text>
              <Text style={styles.subtitle}>
                Friendly bilingual helpers in Busan for everyday errands and appointments.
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
                      Match with helpers who speak both Korean and your preferred languages.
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
              <Text style={styles.title}>Browse freely, sign in when ready</Text>
              <Text style={styles.subtitle}>
                Explore helpers and open times now — no account needed to browse.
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
          ) : step === 3 ? (
            <View style={styles.slideBody}>
              <Text style={styles.title}>Choose your nationalities & languages</Text>
              <Text style={styles.subtitle}>
                Select one or more of each to personalize your helper matches.
              </Text>

              <View style={styles.pickerSection}>
                <View style={styles.pickerHeader}>
                  <Flag size={16} color={colors.blue} strokeWidth={2.1} />
                  <Text style={styles.pickerTitle}>Nationality</Text>
                  {nationalities.length > 0 ? (
                    <Text style={styles.pickerCount}>{nationalities.length} selected</Text>
                  ) : null}
                </View>
                <View style={styles.chipGrid}>
                  {NATIONALITY_OPTIONS.map((option) => {
                    const selected = nationalities.includes(option);
                    return (
                      <Pressable
                        key={option}
                        testID={`onboarding-nationality-${option}`}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setNationalities((prev) => toggleItem(prev, option));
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
                  <Text style={styles.pickerTitle}>Languages</Text>
                  {languages.length > 0 ? (
                    <Text style={styles.pickerCount}>{languages.length} selected</Text>
                  ) : null}
                </View>
                <View style={styles.chipGrid}>
                  {LANGUAGE_OPTIONS.map((option) => {
                    const selected = languages.includes(option);
                    return (
                      <Pressable
                        key={option}
                        testID={`onboarding-language-${option}`}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setLanguages((prev) => toggleItem(prev, option));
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
          ) : (
            <View style={styles.roleCenteredBlock}>
              <Text style={styles.rolePromptSentence}>
                Would you like to look for available services or help provide services to the community?
              </Text>
              <LiquidGlassGroup spacing={12} style={styles.roleButtonStack}>
                <LiquidGlassSurface
                  glassEffectStyle="regular"
                  isInteractive
                  tintColor="#FFFFFFB8"
                  style={styles.roleGlassButtonSurface}
                  fallbackStyle={styles.roleGlassButtonFallback}
                >
                  <Pressable
                    testID="onboarding-choose-seeker"
                    accessibilityRole="button"
                    accessibilityLabel="Look for services"
                    onPress={() => handleChooseRole('seeker')}
                    style={({ pressed }) => [styles.roleGlassButton, pressed && styles.pressed]}
                  >
                    <Text style={styles.roleGlassButtonText}>Look for services</Text>
                  </Pressable>
                </LiquidGlassSurface>
                <LiquidGlassSurface
                  glassEffectStyle="regular"
                  isInteractive
                  tintColor="#FFFFFFB8"
                  style={styles.roleGlassButtonSurface}
                  fallbackStyle={styles.roleGlassButtonFallback}
                >
                  <Pressable
                    testID="onboarding-choose-helper"
                    accessibilityRole="button"
                    accessibilityLabel="Help provide services"
                    onPress={() => handleChooseRole('helper')}
                    style={({ pressed }) => [styles.roleGlassButton, pressed && styles.pressed]}
                  >
                    <Text style={styles.roleGlassButtonText}>Help provide services</Text>
                  </Pressable>
                </LiquidGlassSurface>
              </LiquidGlassGroup>
            </View>
          )}
        </Animated.View>
      </ScrollView>

      {!isRoleStep ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          {isPreferencesStep && !canContinuePreferences ? (
            <Text style={styles.hintText}>
              Select at least one nationality and one language to continue.
            </Text>
          ) : null}
          <Pressable
            testID="onboarding-continue"
            accessibilityRole="button"
            accessibilityLabel="Continue"
            accessibilityState={{ disabled: isPreferencesStep && !canContinuePreferences }}
            disabled={isPreferencesStep && !canContinuePreferences}
            onPress={handleNext}
            style={({ pressed }) => [
              styles.primaryButton,
              isPreferencesStep && !canContinuePreferences && styles.primaryButtonDisabled,
              pressed && (!isPreferencesStep || canContinuePreferences) && styles.pressed,
            ]}
          >
            <Text style={styles.primaryButtonText}>Continue</Text>
            <ArrowRight size={18} color={colors.white} strokeWidth={2.2} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  bgImage: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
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
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(227, 231, 239, 0.9)',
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
    backgroundColor: 'rgba(24, 49, 91, 0.22)',
  },
  dotActive: {
    width: 22,
    backgroundColor: colors.blue,
  },
  topSpacer: {
    width: 40,
  },
  topBrandSpacer: {
    width: 96,
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
  },
  roleContentCentered: {
    justifyContent: 'center',
    paddingBottom: 64,
  },
  animatedSlide: {
    flexGrow: 1,
  },
  animatedSlideCentered: {
    justifyContent: 'center',
  },
  slideBody: {
    gap: 14,
  },
  heroIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(227, 231, 239, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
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
    color: '#3D5070',
  },
  card: {
    marginTop: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    padding: 18,
    gap: 14,
    shadowColor: '#18315B',
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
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
    flex: 1,
  },
  pickerCount: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: colors.blue,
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
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(227, 231, 239, 0.95)',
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
  roleCenteredBlock: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    gap: 24,
  },
  rolePromptSentence: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: -0.5,
    color: colors.navy,
    textAlign: 'center',
  },
  roleButtonStack: {
    width: '100%',
    gap: 12,
  },
  roleGlassButtonSurface: {
    width: '100%',
    borderRadius: 18,
    overflow: 'hidden',
  },
  roleGlassButtonFallback: {
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    shadowColor: '#18315B',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  roleGlassButton: {
    width: '100%',
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  roleGlassButtonText: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 15,
    color: colors.navy,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(227, 231, 239, 0.75)',
    backgroundColor: 'rgba(247, 246, 242, 0.80)',
    gap: 10,
  },
  hintText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    lineHeight: 17,
    color: '#3D5070',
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
