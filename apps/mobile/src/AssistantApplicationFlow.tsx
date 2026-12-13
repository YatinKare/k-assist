import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  ExternalLink,
  Lock,
  MapPin,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react-native';
import { colors } from './data';
import OperatingAreaMap from './components/OperatingAreaMap';
import WeeklyAvailabilityEditor from './components/WeeklyAvailabilityEditor';
import {
  AVATAR_PRESETS,
  clampStep,
  CONTACT_METHOD_OPTIONS,
  countBioWords,
  KOREAN_BANK_PRESETS,
  MAX_BIO_WORDS,
  saveAssistantApplicationDraft,
  submitAssistantApplication,
  validateApplicationForSubmit,
  validateApplicationStep,
  type ApplicationMeetingMode,
  type AssistantApplicationDraft,
  type SelectedServiceDraft,
} from './lib/assistantApplicationApi';
import { formatKrw } from './lib/format';
import { LANGUAGE_OPTIONS, NATIONALITY_OPTIONS } from './lib/onboarding';
import {
  computeApproximateCenter,
  KOREA_DISTRICT_PRESETS,
  OPERATING_RADII_KM,
  searchKoreaAddresses,
  type KoreaAddressSuggestion,
  type OperatingRadiusKm,
} from './lib/operatingArea';
import type { BookingSession } from './lib/supabase';
import type { ServiceItem } from './types';
import { ServiceIcon } from './ui';

type AssistantApplicationFlowProps = {
  initialDraft: AssistantApplicationDraft;
  profileId: string;
  session: BookingSession;
  services: ServiceItem[];
  onExitDraftSaved: (draft: AssistantApplicationDraft) => void;
  onSubmitted: (submitted: AssistantApplicationDraft) => void;
};

const TOTAL_STEPS = 4;
const PRIVACY_URL = 'https://k-assist.pages.dev/privacy';
const TERMS_URL = 'https://k-assist.pages.dev/terms';

const PRESET_IMAGES: Record<string, ImageSourcePropType> = {
  'preset:ananya': require('../assets/ananya.jpg'),
  'preset:daniel': require('../assets/daniel.jpg'),
  'preset:sarah': require('../assets/sarah.jpg'),
};

const MODE_LABELS: { id: ApplicationMeetingMode; label: string }[] = [
  { id: 'in_person', label: 'In person' },
  { id: 'video', label: 'Online (Video)' },
  { id: 'chat', label: 'Online (Chat)' },
];

export default function AssistantApplicationFlow({
  initialDraft,
  profileId,
  session,
  services,
  onExitDraftSaved,
  onSubmitted,
}: AssistantApplicationFlowProps) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);

  const [draft, setDraft] = useState<AssistantApplicationDraft>(() => ({
    ...initialDraft,
    current_step: clampStep(initialDraft.current_step),
  }));
  const [step, setStep] = useState<number>(() => clampStep(initialDraft.current_step));
  const [stepError, setStepError] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Address lookup state (Step 1)
  const [addressQuery, setAddressQuery] = useState(initialDraft.private_korean_address);
  const [addressSearching, setAddressSearching] = useState(false);
  const [addressResults, setAddressResults] = useState<KoreaAddressSuggestion[]>([]);
  const [showAddressResults, setShowAddressResults] = useState(false);

  // Custom avatar URL toggle
  const [customPhotoUrl, setCustomPhotoUrl] = useState(
    initialDraft.avatar_url && !initialDraft.avatar_url.startsWith('preset:')
      ? initialDraft.avatar_url
      : '',
  );

  const updateDraft = useCallback(
    (patch: Partial<AssistantApplicationDraft>) => {
      setStepError(null);
      setDraft((prev) => ({ ...prev, ...patch }));
    },
    [],
  );

  const persistDraftSilently = useCallback(
    async (candidate: AssistantApplicationDraft): Promise<AssistantApplicationDraft> => {
      try {
        const res = await saveAssistantApplicationDraft(candidate, profileId, session);
        return res.draft;
      } catch {
        // Local AsyncStorage cache is already updated even if network save fails
        return candidate;
      }
    },
    [profileId, session],
  );

  const handleSaveAndExit = useCallback(async () => {
    void Haptics.selectionAsync();
    setSavingDraft(true);
    const snapshot: AssistantApplicationDraft = {
      ...draft,
      current_step: step,
    };
    const saved = await persistDraftSilently(snapshot);
    setSavingDraft(false);
    onExitDraftSaved(saved);
  }, [draft, step, persistDraftSilently, onExitDraftSaved]);

  const handleBack = useCallback(async () => {
    if (step === 0) {
      await handleSaveAndExit();
      return;
    }
    void Haptics.selectionAsync();
    const prevStep = step - 1;
    const nextDraft = { ...draft, current_step: prevStep };
    setDraft(nextDraft);
    setStep(prevStep);
    setStepError(null);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    void persistDraftSilently(nextDraft);
  }, [step, draft, handleSaveAndExit, persistDraftSilently]);

  const handleNext = useCallback(async () => {
    const error = validateApplicationStep(step, draft);
    if (error) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setStepError(error);
      return;
    }

    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const nextStep = Math.min(TOTAL_STEPS - 1, step + 1);
    const nextDraft = { ...draft, current_step: nextStep };
    setDraft(nextDraft);
    setStep(nextStep);
    setStepError(null);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    void persistDraftSilently(nextDraft);
  }, [step, draft, persistDraftSilently]);

  const handleSubmit = useCallback(async () => {
    const issue = validateApplicationForSubmit(draft);
    if (issue) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      if (issue.step !== step) {
        setStep(issue.step);
        scrollRef.current?.scrollTo({ y: 0, animated: false });
      }
      setStepError(issue.error);
      return;
    }

    setSubmitting(true);
    setStepError(null);
    try {
      const submitted = await submitAssistantApplication(
        { ...draft, current_step: 3 },
        profileId,
        session,
      );
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSubmitted(submitted);
    } catch (error) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setStepError(
        error instanceof Error
          ? error.message
          : 'Could not submit your application right now. Your draft is saved.',
      );
    } finally {
      setSubmitting(false);
    }
  }, [draft, step, profileId, session, onSubmitted]);

  const handleSearchAddress = useCallback(async () => {
    setAddressSearching(true);
    setShowAddressResults(true);
    try {
      const results = await searchKoreaAddresses(addressQuery);
      setAddressResults(results.length > 0 ? results : [...KOREA_DISTRICT_PRESETS.slice(0, 6)]);
    } finally {
      setAddressSearching(false);
    }
  }, [addressQuery]);

  const handleSelectAddress = useCallback(
    (suggestion: KoreaAddressSuggestion) => {
      void Haptics.selectionAsync();
      const approx = computeApproximateCenter(
        suggestion.lat,
        suggestion.lng,
        `${session.userId}:${suggestion.publicAreaLabel}`,
        draft.operating_radius_km,
      );
      setAddressQuery(suggestion.fullAddress);
      setShowAddressResults(false);
      updateDraft({
        private_korean_address: suggestion.fullAddress,
        base_lat: suggestion.lat,
        base_lng: suggestion.lng,
        public_area_lat: approx.lat,
        public_area_lng: approx.lng,
        public_area_label: suggestion.publicAreaLabel,
      });
    },
    [draft.operating_radius_km, session.userId, updateDraft],
  );

  const handleSelectRadius = useCallback(
    (radiusKm: OperatingRadiusKm) => {
      void Haptics.selectionAsync();
      if (draft.base_lat !== null && draft.base_lng !== null) {
        const approx = computeApproximateCenter(
          draft.base_lat,
          draft.base_lng,
          `${session.userId}:${draft.public_area_label}`,
          radiusKm,
        );
        updateDraft({
          operating_radius_km: radiusKm,
          public_area_lat: approx.lat,
          public_area_lng: approx.lng,
        });
      } else {
        updateDraft({ operating_radius_km: radiusKm });
      }
    },
    [draft.base_lat, draft.base_lng, draft.public_area_label, session.userId, updateDraft],
  );

  const toggleLanguage = (lang: string) => {
    void Haptics.selectionAsync();
    const exists = draft.languages.includes(lang);
    const next = exists
      ? draft.languages.filter((item) => item !== lang)
      : [...draft.languages, lang];
    updateDraft({ languages: next });
  };

  const toggleService = (serviceId: string) => {
    void Haptics.selectionAsync();
    const exists = draft.selected_services.some((item) => item.service_id === serviceId);
    if (exists) {
      updateDraft({
        selected_services: draft.selected_services.filter((item) => item.service_id !== serviceId),
      });
    } else {
      const next: SelectedServiceDraft = {
        service_id: serviceId,
        meeting_modes: ['in_person'],
        notes: '',
        qualifications: '',
      };
      updateDraft({ selected_services: [...draft.selected_services, next] });
    }
  };

  const updateSelectedService = (
    serviceId: string,
    patch: Partial<SelectedServiceDraft>,
  ) => {
    updateDraft({
      selected_services: draft.selected_services.map((item) =>
        item.service_id === serviceId ? { ...item, ...patch } : item,
      ),
    });
  };

  const toggleServiceMode = (serviceId: string, mode: ApplicationMeetingMode) => {
    void Haptics.selectionAsync();
    const target = draft.selected_services.find((item) => item.service_id === serviceId);
    if (!target) return;
    const exists = target.meeting_modes.includes(mode);
    const nextModes = exists
      ? target.meeting_modes.filter((m) => m !== mode)
      : [...target.meeting_modes, mode];
    updateSelectedService(serviceId, { meeting_modes: nextModes });
  };

  // Auto-sync custom photo URL when entered
  useEffect(() => {
    const trimmed = customPhotoUrl.trim();
    if (trimmed && /^https?:\/\//i.test(trimmed)) {
      setDraft((prev) => (prev.avatar_url === trimmed ? prev : { ...prev, avatar_url: trimmed }));
    }
  }, [customPhotoUrl]);

  const bioWords = countBioWords(draft.bio);
  const bioOverLimit = bioWords > MAX_BIO_WORDS;
  const activeContactMeta =
    CONTACT_METHOD_OPTIONS.find((item) => item.id === draft.preferred_contact_method) ??
    CONTACT_METHOD_OPTIONS[0];

  const previewLat = draft.public_area_lat ?? 35.1587;
  const previewLng = draft.public_area_lng ?? 129.1003;
  const previewLabel = draft.public_area_label.trim() || 'Busan';

  return (
    <KeyboardAvoidingView
      testID="assistant-application-flow"
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 8) }]}>
        <Pressable
          testID="assistant-app-back"
          accessibilityRole="button"
          accessibilityLabel={step === 0 ? 'Save and close' : 'Previous step'}
          onPress={() => void handleBack()}
          disabled={savingDraft || submitting}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
        >
          <ArrowLeft size={18} color={colors.navy} />
        </Pressable>

        <View style={styles.dotsRow} accessibilityLabel={`Step ${step + 1} of ${TOTAL_STEPS}`}>
          {Array.from({ length: TOTAL_STEPS }).map((_, idx) => (
            <View
              key={idx}
              style={[
                styles.dot,
                idx === step && styles.dotActive,
                idx < step && styles.dotDone,
              ]}
            />
          ))}
        </View>

        <Pressable
          testID="assistant-app-save-exit"
          accessibilityRole="button"
          accessibilityLabel="Save draft and exit"
          onPress={() => void handleSaveAndExit()}
          disabled={savingDraft || submitting}
          style={({ pressed }) => [styles.saveExitBtn, pressed && styles.pressed]}
        >
          {savingDraft ? (
            <ActivityIndicator size="small" color={colors.blue} />
          ) : (
            <>
              <X size={14} color={colors.navy} />
              <Text style={styles.saveExitText}>Save & exit</Text>
            </>
          )}
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {draft.status === 'changes_requested' && draft.reviewer_note ? (
          <View style={styles.reviewerBanner}>
            <Text style={styles.reviewerBannerTitle}>Requested changes from reviewer</Text>
            <Text style={styles.reviewerBannerCopy}>{draft.reviewer_note}</Text>
          </View>
        ) : null}

        {step === 0 ? (
          <View style={styles.stepBody}>
            <View style={styles.heroIconWrap}>
              <ShieldCheck size={28} color={colors.blue} strokeWidth={2} />
            </View>
            <Text style={styles.title}>Become a K-Assist Assistant</Text>
            <Text style={styles.subtitle}>
              Help internationals in Korea navigate everyday appointments in their language.
            </Text>

            <View style={styles.card}>
              <View style={styles.infoRow}>
                <View style={styles.infoIcon}>
                  <Sparkles size={16} color={colors.blue} />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.infoTitle}>Prototype & manual review</Text>
                  <Text style={styles.infoCopy}>
                    K-Assist is currently in its Busan pilot. Our team manually reviews every
                    Assistant application before you can publish a public profile.
                  </Text>
                </View>
              </View>
              <View style={styles.divider} />
              <View style={styles.infoRow}>
                <View style={styles.infoIcon}>
                  <Building2 size={16} color={colors.blue} />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.infoTitle}>Manual Korean bank payouts</Text>
                  <Text style={styles.infoCopy}>
                    Bookings settle via manual bank transfer during the pilot. K-Assist retains a
                    15% platform fee and sends 85% to your Korean bank account after a confirmed
                    booking is completed.
                  </Text>
                </View>
              </View>
              <View style={styles.divider} />
              <View style={styles.infoRow}>
                <View style={styles.infoIcon}>
                  <Lock size={16} color={colors.blue} />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.infoTitle}>Your private details stay private</Text>
                  <Text style={styles.infoCopy}>
                    Your exact Korean address, contact handle, and bank account are strictly private
                    and never shown on your public profile.
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.linksRow}>
              <Pressable
                accessibilityRole="link"
                onPress={() => void Linking.openURL(PRIVACY_URL)}
                style={({ pressed }) => [styles.linkPill, pressed && styles.pressed]}
              >
                <Text style={styles.linkText}>Privacy Policy</Text>
                <ExternalLink size={13} color={colors.blue} />
              </Pressable>
              <Pressable
                accessibilityRole="link"
                onPress={() => void Linking.openURL(TERMS_URL)}
                style={({ pressed }) => [styles.linkPill, pressed && styles.pressed]}
              >
                <Text style={styles.linkText}>Terms of Service</Text>
                <ExternalLink size={13} color={colors.blue} />
              </Pressable>
            </View>

            <Pressable
              testID="assistant-consent-checkbox"
              accessibilityRole="checkbox"
              accessibilityState={{ checked: draft.consent_accepted }}
              onPress={() => {
                void Haptics.selectionAsync();
                updateDraft({
                  consent_accepted: !draft.consent_accepted,
                  consent_accepted_at: !draft.consent_accepted ? new Date().toISOString() : null,
                });
              }}
              style={({ pressed }) => [
                styles.consentBox,
                draft.consent_accepted && styles.consentBoxChecked,
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.checkbox, draft.consent_accepted && styles.checkboxChecked]}>
                {draft.consent_accepted ? <Check size={14} color={colors.white} strokeWidth={2.6} /> : null}
              </View>
              <Text style={styles.consentText}>
                I understand the prototype disclosure and manual payout terms, and I agree to the
                Privacy Policy and Terms of Service.
              </Text>
            </Pressable>
          </View>
        ) : step === 1 ? (
          <View style={styles.stepBody}>
            <Text style={styles.title}>Personal details</Text>
            <Text style={styles.subtitle}>
              Tell us who you are, which languages you speak fluently, and how our team can contact you.
            </Text>

            <View style={styles.card}>
              <Text style={styles.fieldLabel}>Full name</Text>
              <TextInput
                testID="assistant-full-name"
                value={draft.full_name}
                onChangeText={(text) => updateDraft({ full_name: text })}
                placeholder="Your full name"
                placeholderTextColor={colors.muted}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Email</Text>
              <TextInput
                testID="assistant-contact-email"
                value={draft.contact_email}
                onChangeText={(text) => updateDraft({ contact_email: text })}
                placeholder="you@example.com"
                placeholderTextColor={colors.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Profile headshot</Text>
              <View style={styles.avatarRow}>
                {AVATAR_PRESETS.map((preset) => {
                  const selected = draft.avatar_url === preset.value;
                  return (
                    <Pressable
                      key={preset.id}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setCustomPhotoUrl('');
                        updateDraft({ avatar_url: preset.value });
                      }}
                      style={({ pressed }) => [
                        styles.avatarOption,
                        selected && styles.avatarOptionSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Image
                        source={PRESET_IMAGES[preset.value]}
                        style={[styles.avatarThumb, { backgroundColor: preset.bg }]}
                      />
                      <Text style={styles.avatarLabel}>{preset.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <TextInput
                value={customPhotoUrl}
                onChangeText={setCustomPhotoUrl}
                placeholder="Or paste a headshot photo URL (https://...)"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.fieldLabel}>Nationality</Text>
              <View style={styles.chipGrid}>
                {NATIONALITY_OPTIONS.map((option) => {
                  const selected = draft.nationality === option;
                  return (
                    <Pressable
                      key={option}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        updateDraft({ nationality: option });
                      }}
                      style={({ pressed }) => [
                        styles.chip,
                        selected && styles.chipSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {option}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.divider} />

              <Text style={styles.fieldLabel}>Languages (native or fluent only)</Text>
              <Text style={styles.fieldHint}>
                Only select languages you can confidently use during appointments and paperwork.
              </Text>
              <View style={styles.chipGrid}>
                {LANGUAGE_OPTIONS.map((option) => {
                  const selected = draft.languages.includes(option);
                  return (
                    <Pressable
                      key={option}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: selected }}
                      onPress={() => toggleLanguage(option)}
                      style={({ pressed }) => [
                        styles.chip,
                        selected && styles.chipSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      {selected ? <Check size={13} color={colors.white} strokeWidth={2.5} /> : null}
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {option}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.card}>
              <View style={styles.labelRow}>
                <Text style={styles.fieldLabel}>Personal bio</Text>
                <Text style={[styles.wordCounter, bioOverLimit && styles.wordCounterError]}>
                  {bioWords} / {MAX_BIO_WORDS} words
                </Text>
              </View>
              <TextInput
                testID="assistant-bio-input"
                value={draft.bio}
                onChangeText={(text) => updateDraft({ bio: text })}
                placeholder="Share your background in Korea and how you like helping newcomers..."
                placeholderTextColor={colors.muted}
                multiline
                textAlignVertical="top"
                style={[styles.input, styles.multilineInput]}
              />
            </View>

            <View style={styles.card}>
              <View style={styles.labelRow}>
                <Text style={styles.fieldLabel}>Private Korean address</Text>
                <View style={styles.privatePill}>
                  <Lock size={11} color={colors.blue} />
                  <Text style={styles.privatePillText}>Private</Text>
                </View>
              </View>
              <Text style={styles.fieldHint}>
                Used only for verification and generating an approximate public zone. Never shown to clients.
              </Text>
              <View style={styles.searchRow}>
                <TextInput
                  testID="assistant-address-search"
                  value={addressQuery}
                  onChangeText={(text) => {
                    setAddressQuery(text);
                    if (!showAddressResults) setShowAddressResults(true);
                  }}
                  onSubmitEditing={() => void handleSearchAddress()}
                  placeholder="Search Korean address or district (e.g. Nam-gu, Busan)"
                  placeholderTextColor={colors.muted}
                  style={[styles.input, styles.flex1]}
                />
                <Pressable
                  testID="assistant-address-search-btn"
                  accessibilityRole="button"
                  accessibilityLabel="Search Korean address"
                  onPress={() => void handleSearchAddress()}
                  style={({ pressed }) => [styles.searchBtn, pressed && styles.pressed]}
                >
                  {addressSearching ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <Search size={16} color={colors.white} />
                  )}
                </Pressable>
              </View>

              {draft.public_area_label ? (
                <View style={styles.selectedAddressPill}>
                  <MapPin size={14} color={colors.blue} />
                  <Text style={styles.selectedAddressText}>
                    Public zone: {draft.public_area_label}
                  </Text>
                </View>
              ) : null}

              {showAddressResults || (!draft.base_lat && addressResults.length === 0) ? (
                <View style={styles.suggestionsList}>
                  {(addressResults.length > 0
                    ? addressResults
                    : KOREA_DISTRICT_PRESETS.slice(0, 5)
                  ).map((item) => (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      onPress={() => handleSelectAddress(item)}
                      style={({ pressed }) => [styles.suggestionItem, pressed && styles.pressed]}
                    >
                      <MapPin size={14} color={colors.blue} />
                      <View style={styles.flex1}>
                        <Text style={styles.suggestionPrimary}>{item.publicAreaLabel}</Text>
                        <Text style={styles.suggestionSecondary} numberOfLines={1}>
                          {item.fullAddress}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              <View style={styles.divider} />

              <View style={styles.labelRow}>
                <Text style={styles.fieldLabel}>Preferred contact method</Text>
                <View style={styles.privatePill}>
                  <Lock size={11} color={colors.blue} />
                  <Text style={styles.privatePillText}>Private</Text>
                </View>
              </View>
              <View style={styles.chipGrid}>
                {CONTACT_METHOD_OPTIONS.map((option) => {
                  const selected = draft.preferred_contact_method === option.id;
                  return (
                    <Pressable
                      key={option.id}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        updateDraft({ preferred_contact_method: option.id });
                      }}
                      style={({ pressed }) => [
                        styles.chip,
                        selected && styles.chipSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <TextInput
                testID="assistant-contact-handle"
                value={draft.preferred_contact_handle}
                onChangeText={(text) => updateDraft({ preferred_contact_handle: text })}
                placeholder={activeContactMeta.placeholder}
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
            </View>
          </View>
        ) : step === 2 ? (
          <View style={styles.stepBody}>
            <Text style={styles.title}>Services & weekly schedule</Text>
            <Text style={styles.subtitle}>
              Choose the services you want to offer and set your regular weekly availability (KST).
            </Text>

            <View style={styles.sectionBlock}>
              <Text style={styles.sectionHeading}>Services to offer</Text>
              <Text style={styles.fieldHint}>
                Illustrative hourly ranges are shown below. Final hourly rates are confirmed during admin review.
              </Text>
              {services.map((service) => {
                const selectedEntry = draft.selected_services.find(
                  (item) => item.service_id === service.id,
                );
                const isSelected = Boolean(selectedEntry);
                const rateRange = `${formatKrw(service.minHourlyRateKrw)} – ${formatKrw(service.maxHourlyRateKrw)} / hr`;

                return (
                  <View
                    key={service.id}
                    style={[styles.serviceCard, isSelected && styles.serviceCardSelected]}
                  >
                    <Pressable
                      testID={`assistant-service-${service.slug}`}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isSelected }}
                      onPress={() => toggleService(service.id)}
                      style={({ pressed }) => [styles.serviceHeader, pressed && styles.pressed]}
                    >
                      <View style={styles.serviceIconTile}>
                        <ServiceIcon name={service.icon} size={18} color={colors.blue} />
                      </View>
                      <View style={styles.flex1}>
                        <Text style={styles.serviceName}>{service.name}</Text>
                        <Text style={styles.serviceRange}>Illustrative: {rateRange}</Text>
                      </View>
                      <View style={[styles.checkbox, isSelected && styles.checkboxChecked]}>
                        {isSelected ? <Check size={14} color={colors.white} strokeWidth={2.6} /> : null}
                      </View>
                    </Pressable>

                    {selectedEntry ? (
                      <View style={styles.serviceDetails}>
                        <Text style={styles.subLabel}>Meeting modes</Text>
                        <View style={styles.chipGrid}>
                          {MODE_LABELS.map((mode) => {
                            const active = selectedEntry.meeting_modes.includes(mode.id);
                            return (
                              <Pressable
                                key={mode.id}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: active }}
                                onPress={() => toggleServiceMode(service.id, mode.id)}
                                style={({ pressed }) => [
                                  styles.smallChip,
                                  active && styles.chipSelected,
                                  pressed && styles.pressed,
                                ]}
                              >
                                <Text style={[styles.smallChipText, active && styles.chipTextSelected]}>
                                  {mode.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>

                        <Text style={styles.subLabel}>Qualifications & experience *</Text>
                        <TextInput
                          value={selectedEntry.qualifications}
                          onChangeText={(text) =>
                            updateSelectedService(service.id, { qualifications: text })
                          }
                          placeholder="e.g. Helped 10+ exchange students open Korean bank accounts"
                          placeholderTextColor={colors.muted}
                          multiline
                          style={[styles.input, styles.compactMultiline]}
                        />

                        <Text style={styles.subLabel}>Comments or restrictions (optional)</Text>
                        <TextInput
                          value={selectedEntry.notes}
                          onChangeText={(text) =>
                            updateSelectedService(service.id, { notes: text })
                          }
                          placeholder="e.g. Weekday mornings preferred for bank branches"
                          placeholderTextColor={colors.muted}
                          style={styles.input}
                        />
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>

            <View style={styles.sectionBlock}>
              <Text style={styles.sectionHeading}>Weekly availability (KST)</Text>
              <Text style={styles.fieldHint}>
                Tap any start or end time to adjust in 30-minute increments.
              </Text>
              <WeeklyAvailabilityEditor
                windows={draft.weekly_availability}
                onChangeWindows={(next) => updateDraft({ weekly_availability: next })}
                exclusions={draft.date_exclusions}
                onChangeExclusions={(next) => updateDraft({ date_exclusions: next })}
                showExclusions
              />
            </View>
          </View>
        ) : (
          <View style={styles.stepBody}>
            <Text style={styles.title}>Operating area & payouts</Text>
            <Text style={styles.subtitle}>
              Confirm your approximate public service zone and private Korean bank details for payouts.
            </Text>

            <View style={styles.card}>
              <Text style={styles.fieldLabel}>Operating radius</Text>
              <Text style={styles.fieldHint}>
                Required for all Assistants (including online-only) to show your approximate general area.
              </Text>
              <View style={styles.chipGrid}>
                {OPERATING_RADII_KM.map((radius) => {
                  const selected = draft.operating_radius_km === radius;
                  return (
                    <Pressable
                      key={radius}
                      testID={`assistant-radius-${radius}`}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      onPress={() => handleSelectRadius(radius)}
                      style={({ pressed }) => [
                        styles.chip,
                        selected && styles.chipSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {radius} km
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <OperatingAreaMap
                lat={previewLat}
                lng={previewLng}
                radiusKm={draft.operating_radius_km}
                label={previewLabel}
              />
            </View>

            <View style={styles.card}>
              <View style={styles.labelRow}>
                <Text style={styles.fieldLabel}>Korean payout bank details</Text>
                <View style={styles.privatePill}>
                  <Lock size={11} color={colors.blue} />
                  <Text style={styles.privatePillText}>Private</Text>
                </View>
              </View>
              <Text style={styles.fieldHint}>
                Stored privately for manual payouts after completed bookings. Never displayed publicly.
              </Text>

              <View style={styles.chipGrid}>
                {KOREAN_BANK_PRESETS.map((bank) => {
                  const selected = draft.payout_bank_name === bank;
                  return (
                    <Pressable
                      key={bank}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        updateDraft({ payout_bank_name: bank });
                      }}
                      style={({ pressed }) => [
                        styles.smallChip,
                        selected && styles.chipSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.smallChipText, selected && styles.chipTextSelected]}>
                        {bank}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.subLabel}>Bank name</Text>
              <TextInput
                testID="assistant-payout-bank"
                value={draft.payout_bank_name}
                onChangeText={(text) => updateDraft({ payout_bank_name: text })}
                placeholder="e.g. KB Kookmin Bank"
                placeholderTextColor={colors.muted}
                style={styles.input}
              />

              <Text style={styles.subLabel}>Account holder name</Text>
              <TextInput
                testID="assistant-payout-holder"
                value={draft.payout_account_holder}
                onChangeText={(text) => updateDraft({ payout_account_holder: text })}
                placeholder="Name on Korean bank account"
                placeholderTextColor={colors.muted}
                style={styles.input}
              />

              <Text style={styles.subLabel}>Account number</Text>
              <TextInput
                testID="assistant-payout-number"
                value={draft.payout_account_number}
                onChangeText={(text) => updateDraft({ payout_account_number: text })}
                placeholder="e.g. 123401-04-567890"
                placeholderTextColor={colors.muted}
                keyboardType="numbers-and-punctuation"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
            </View>

            <View style={styles.summaryStrip}>
              <UserRound size={15} color={colors.blue} />
              <Text style={styles.summaryStripText}>
                {draft.selected_services.length} service{draft.selected_services.length === 1 ? '' : 's'} ·{' '}
                {draft.weekly_availability.length} day{draft.weekly_availability.length === 1 ? '' : 's'}/wk ·{' '}
                {previewLabel} ({draft.operating_radius_km} km)
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        {stepError ? (
          <Text accessibilityLiveRegion="polite" style={styles.errorBanner}>
            {stepError}
          </Text>
        ) : null}
        {step < TOTAL_STEPS - 1 ? (
          <Pressable
            testID="assistant-app-continue"
            accessibilityRole="button"
            onPress={() => void handleNext()}
            disabled={savingDraft}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.primaryBtnText}>Continue</Text>
            <ArrowRight size={17} color={colors.white} strokeWidth={2.3} />
          </Pressable>
        ) : (
          <Pressable
            testID="assistant-app-submit"
            accessibilityRole="button"
            onPress={() => void handleSubmit()}
            disabled={submitting}
            style={({ pressed }) => [
              styles.primaryBtn,
              submitting && styles.primaryBtnDisabled,
              pressed && !submitting && styles.pressed,
            ]}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={colors.white} />
            ) : (
              <>
                <Send size={16} color={colors.white} strokeWidth={2.2} />
                <Text style={styles.primaryBtnText}>Submit Application</Text>
              </>
            )}
          </Pressable>
        )}
      </View>
    </KeyboardAvoidingView>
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
    paddingHorizontal: 18,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    backgroundColor: colors.cream,
    gap: 10,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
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
    backgroundColor: 'rgba(24, 49, 91, 0.18)',
  },
  dotDone: {
    backgroundColor: '#9BB5F5',
  },
  dotActive: {
    width: 22,
    backgroundColor: colors.blue,
  },
  saveExitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  saveExitText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: colors.navy,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 28,
    gap: 14,
  },
  reviewerBanner: {
    backgroundColor: '#FFF7ED',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FDBA74',
    padding: 12,
    gap: 4,
  },
  reviewerBannerTitle: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 13,
    color: '#9A3412',
  },
  reviewerBannerCopy: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 18,
    color: '#7C2D12',
  },
  stepBody: {
    gap: 14,
  },
  heroIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 25,
    lineHeight: 31,
    letterSpacing: -0.6,
    color: colors.navy,
  },
  subtitle: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    lineHeight: 20,
    color: '#3D5070',
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 15,
    gap: 10,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  infoIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex1: {
    flex: 1,
  },
  infoTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: colors.navy,
  },
  infoCopy: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.line,
  },
  linksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  linkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#D6E0F5',
  },
  linkText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: colors.blue,
  },
  consentBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
  },
  consentBoxChecked: {
    borderColor: colors.blue,
    backgroundColor: '#F5F8FF',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: '#BAC5D8',
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  consentText: {
    flex: 1,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    lineHeight: 19,
    color: colors.navy,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fieldLabel: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: colors.navy,
  },
  subLabel: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: colors.navy,
    marginTop: 2,
  },
  fieldHint: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  input: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cream,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    color: colors.navy,
  },
  multilineInput: {
    minHeight: 104,
  },
  compactMultiline: {
    minHeight: 68,
    textAlignVertical: 'top',
  },
  wordCounter: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: colors.muted,
  },
  wordCounterError: {
    color: '#B91C1C',
  },
  privatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.pale,
  },
  privatePillText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: colors.blue,
  },
  avatarRow: {
    flexDirection: 'row',
    gap: 10,
  },
  avatarOption: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    padding: 8,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.cream,
  },
  avatarOptionSelected: {
    borderColor: colors.blue,
    backgroundColor: colors.pale,
  },
  avatarThumb: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  avatarLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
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
  smallChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.line,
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
  smallChipText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
    color: colors.navy,
  },
  chipTextSelected: {
    color: colors.white,
    fontFamily: 'Manrope_700Bold',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedAddressPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.pale,
  },
  selectedAddressText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: colors.navy,
  },
  suggestionsList: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  suggestionPrimary: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: colors.navy,
  },
  suggestionSecondary: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 11,
    color: colors.muted,
  },
  sectionBlock: {
    gap: 8,
  },
  sectionHeading: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 16,
    color: colors.navy,
  },
  serviceCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    gap: 10,
  },
  serviceCardSelected: {
    borderColor: colors.blue,
  },
  serviceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  serviceIconTile: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceName: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: colors.navy,
  },
  serviceRange: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: colors.muted,
  },
  serviceDetails: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 10,
    gap: 8,
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.pale,
  },
  summaryStripText: {
    flex: 1,
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: colors.navy,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.cream,
    gap: 8,
  },
  errorBanner: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    lineHeight: 17,
    color: '#B91C1C',
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  primaryBtn: {
    minHeight: 50,
    borderRadius: 16,
    backgroundColor: colors.blue,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  primaryBtnDisabled: {
    backgroundColor: '#9BB5F5',
  },
  primaryBtnText: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 15,
    color: colors.white,
  },
  pressed: {
    opacity: 0.78,
  },
});
