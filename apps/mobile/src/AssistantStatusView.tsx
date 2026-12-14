import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  AlertCircle,
  ArrowRight,
  Ban,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileEdit,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react-native';
import { colors } from './data';
import AssistantApplicationFlow from './AssistantApplicationFlow';
import OperatingAreaMap from './components/OperatingAreaMap';
import WeeklyAvailabilityEditor from './components/WeeklyAvailabilityEditor';
import {
  completeAssistantProfileSetup,
  countBioWords,
  createEmptyApplicationDraft,
  DEFAULT_WEEKLY_AVAILABILITY,
  formatAssistantStatusMeta,
  isValidUploadedAvatarUrl,
  MAX_BIO_WORDS,
  normalizeNationalityList,
  type AssistantAccountState,
  type AssistantApplicationDraft,
  type DateExclusionDraft,
  type WeeklyAvailabilityWindow,
} from './lib/assistantApplicationApi';
import { useResolvedAvatarUri } from './lib/useResolvedAvatarUri';
import { SUPPORT_MAILTO } from './lib/legal';
import { useOnboarding } from './lib/onboarding';
import type { BookingSession } from './lib/supabase';
import type { ServiceItem } from './types';

type AssistantStatusViewProps = {
  accountState: AssistantAccountState;
  session: BookingSession;
  services: ServiceItem[];
  refreshing: boolean;
  onRefresh: () => Promise<void>;
  onStateUpdated: (next: AssistantAccountState) => void;
  onProfilePublished: () => Promise<void>;
};

export default function AssistantStatusView({
  accountState,
  session,
  services,
  refreshing,
  onRefresh,
  onStateUpdated,
  onProfilePublished,
}: AssistantStatusViewProps) {
  const insets = useSafeAreaInsets();
  const { nationalities, languages } = useOnboarding();

  const [applicationModalOpen, setApplicationModalOpen] = useState(false);
  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [draftToastVisible, setDraftToastVisible] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Post-approval setup form state
  const [setupDisplayName, setSetupDisplayName] = useState('');
  const [setupTagline, setSetupTagline] = useState('');
  const [setupBio, setSetupBio] = useState('');
  const [setupAreaLabel, setSetupAreaLabel] = useState('');
  const [setupAvailability, setSetupAvailability] = useState<WeeklyAvailabilityWindow[]>(
    DEFAULT_WEEKLY_AVAILABILITY,
  );
  const [setupExclusions, setSetupExclusions] = useState<DateExclusionDraft[]>([]);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const clearToastTimer = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearToastTimer, [clearToastTimer]);

  const showDraftSavedToast = useCallback(() => {
    clearToastTimer();
    setDraftToastVisible(true);
    toastTimerRef.current = setTimeout(() => {
      setDraftToastVisible(false);
      toastTimerRef.current = null;
    }, 3200);
  }, [clearToastTimer]);

  const status = accountState.assistantStatus;
  const application = accountState.application;
  const profile = accountState.profile;
  const statusMeta = formatAssistantStatusMeta(status);

  const buildInitialDraft = (): AssistantApplicationDraft => {
    if (application) {
      return application;
    }
    const defaultNationalities =
      profile?.nationalities && profile.nationalities.length > 0
        ? profile.nationalities
        : profile?.country
          ? normalizeNationalityList(undefined, profile.country)
          : nationalities;
    return createEmptyApplicationDraft({
      fullName: profile?.displayName && profile.displayName !== 'Guest' ? profile.displayName : '',
      email: session.email ?? '',
      nationalities: defaultNationalities,
      languages:
        profile?.languages && profile.languages.length > 0
          ? profile.languages
          : languages.length > 0
            ? languages
            : ['English'],
    });
  };

  const openApplicationFlow = () => {
    void Haptics.selectionAsync();
    clearToastTimer();
    setDraftToastVisible(false);
    setApplicationModalOpen(true);
  };

  const openPostApprovalSetup = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSetupDisplayName(
      application?.full_name?.trim() || profile?.displayName || '',
    );
    setSetupTagline(
      profile?.tagline?.trim() || 'Local bilingual guide for everyday appointments in Korea.',
    );
    setSetupBio(application?.bio?.trim() || profile?.bio || '');
    setSetupAreaLabel(
      application?.public_area_label?.trim() || profile?.publicAreaLabel || 'Busan',
    );
    setSetupAvailability(
      application?.weekly_availability && application.weekly_availability.length > 0
        ? application.weekly_availability
        : DEFAULT_WEEKLY_AVAILABILITY,
    );
    setSetupExclusions(application?.date_exclusions ?? []);
    setSetupError(null);
    setSetupModalOpen(true);
  };

  const handleExitDraftSaved = (savedDraft: AssistantApplicationDraft, savedToServer: boolean) => {
    setApplicationModalOpen(false);
    const nextStatus =
      status === 'changes_requested' ? 'changes_requested' : 'draft';
    onStateUpdated({
      ...accountState,
      assistantStatus: nextStatus,
      application: savedDraft,
      hasLocalDraft: savedToServer,
    });
    if (savedToServer) {
      showDraftSavedToast();
    }
  };

  const handleSubmitted = (submitted: AssistantApplicationDraft) => {
    setApplicationModalOpen(false);
    onStateUpdated({
      ...accountState,
      assistantStatus: 'submitted',
      application: submitted,
      hasLocalDraft: false,
    });
  };

  const handlePublishProfile = async () => {
    const trimmedName = setupDisplayName.trim();
    const trimmedTagline = setupTagline.trim();
    const trimmedBio = setupBio.trim();
    const trimmedArea = setupAreaLabel.trim();

    if (!trimmedName) {
      setSetupError('Enter your public display name.');
      return;
    }
    if (!trimmedTagline) {
      setSetupError('Add a short tagline for your public Assistant card.');
      return;
    }
    const bioWords = countBioWords(trimmedBio);
    if (bioWords === 0 || bioWords > MAX_BIO_WORDS) {
      setSetupError(`Public bio must be between 1 and ${MAX_BIO_WORDS} words.`);
      return;
    }
    if (!trimmedArea) {
      setSetupError('Enter your approximate public area label (e.g. Nam-gu, Busan).');
      return;
    }
    if (setupAvailability.length === 0) {
      setSetupError('Keep at least one day enabled in your weekly availability.');
      return;
    }

    const resolvedNationalities = normalizeNationalityList(
      application?.nationalities?.length
        ? application.nationalities
        : profile?.nationalities?.length
          ? profile.nationalities
          : nationalities,
      application?.nationality || profile?.country,
    );
    const resolvedAvatarUrl =
      (isValidUploadedAvatarUrl(application?.avatar_url) ? application?.avatar_url : '') ||
      (isValidUploadedAvatarUrl(profile?.avatarUrl) ? profile?.avatarUrl : '') ||
      '';

    setPublishing(true);
    setSetupError(null);
    try {
      await completeAssistantProfileSetup(
        {
          display_name: trimmedName,
          tagline: trimmedTagline,
          bio: trimmedBio,
          country: resolvedNationalities.join(', ') || 'South Korea',
          nationalities: resolvedNationalities,
          city: profile?.city || 'Busan',
          area: trimmedArea,
          languages:
            application?.languages && application.languages.length > 0
              ? application.languages
              : profile?.languages ?? ['English'],
          avatar_url: resolvedAvatarUrl,
          public_area_lat: application?.public_area_lat ?? profile?.publicAreaLat ?? 35.1587,
          public_area_lng: application?.public_area_lng ?? profile?.publicAreaLng ?? 129.1003,
          public_area_label: trimmedArea,
          operating_radius_km: application?.operating_radius_km ?? profile?.operatingRadiusKm ?? 10,
          availability_summary: 'Available this week',
          weekly_availability: setupAvailability,
          date_exclusions: setupExclusions,
        },
        session,
      );
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSetupModalOpen(false);
      await onProfilePublished();
    } catch (error) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setSetupError(
        error instanceof Error
          ? error.message
          : 'Could not publish your Assistant profile right now. Please try again.',
      );
    } finally {
      setPublishing(false);
    }
  };

  const hasSavedDraft = status === 'draft' || Boolean(application && application.status === 'draft');
  const setupBioWords = countBioWords(setupBio);
  const setupAvatarRef = application?.avatar_url || profile?.avatarUrl || '';
  const resolvedSetupAvatarUri = useResolvedAvatarUri(setupAvatarRef, session);

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 96 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor={colors.blue}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View style={styles.flex1}>
            <Text accessibilityRole="header" style={styles.title}>
              Assistant mode
            </Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: statusMeta.bg }]}>
            <View style={[styles.statusDot, { backgroundColor: statusMeta.dot }]} />
            <Text style={[styles.statusBadgeText, { color: statusMeta.fg }]}>
              {statusMeta.label}
            </Text>
          </View>
        </View>

        {accountState.schemaPending ? (
          <View style={styles.infoBanner}>
            <AlertCircle size={17} color={colors.blue} />
            <Text style={styles.infoBannerText}>
              Backend schema sync is pending. You can start and save your application draft locally
              now; submitting will activate once the database migration is applied.
            </Text>
          </View>
        ) : null}

        {status === 'none' || status === 'draft' ? (
          <View style={styles.heroCard}>
            <View style={styles.heroIconWrap}>
              <Sparkles size={26} color={colors.blue} strokeWidth={2} />
            </View>
            <Text style={styles.cardHeading}>
              {hasSavedDraft
                ? 'Pick up where you left off'
                : 'Share local guidance as a K-Assist Assistant'}
            </Text>
            <Text style={styles.cardBody}>
              {hasSavedDraft
                ? `Your application draft is saved at Step ${(application?.current_step ?? 0) + 1} of 4. Resume anytime to review and submit.`
                : 'Help Clients in Korea with bank visits, phone plans, housing viewings, and paperwork in a language they feel comfortable speaking.'}
            </Text>

            <View style={styles.stepsSummary}>
              <View style={styles.miniStep}>
                <ShieldCheck size={15} color={colors.blue} />
                <Text style={styles.miniStepText}>1. Apply with your languages, services & schedule</Text>
              </View>
              <View style={styles.miniStep}>
                <Clock size={15} color={colors.blue} />
                <Text style={styles.miniStepText}>2. Quick manual review by the K-Assist team</Text>
              </View>
              <View style={styles.miniStep}>
                <UserCheck size={15} color={colors.blue} />
                <Text style={styles.miniStepText}>3. Publish your Assistant profile & accept bookings</Text>
              </View>
            </View>

            <Pressable
              testID={hasSavedDraft ? 'assistant-resume-draft' : 'assistant-apply-cta'}
              accessibilityRole="button"
              onPress={openApplicationFlow}
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
            >
              <Text style={styles.primaryBtnText}>
                {hasSavedDraft ? 'Resume saved draft' : 'Apply to become an Assistant'}
              </Text>
              <ArrowRight size={17} color={colors.white} strokeWidth={2.2} />
            </Pressable>
          </View>
        ) : null}

        {status === 'submitted' || status === 'processing' ? (
          <View style={styles.heroCard}>
            <View style={styles.heroIconWrap}>
              <Clock size={26} color={colors.blue} strokeWidth={2} />
            </View>
            <Text style={styles.cardHeading}>
              {status === 'processing'
                ? 'Your application is in review'
                : 'Application submitted'}
            </Text>
            <Text style={styles.cardBody}>
              Our team reviews Assistant applications externally and checks your languages, service
              experience, and operating zone. We’ll update your status right here once reviewed.
            </Text>

            {application ? (
              <View style={styles.summaryBox}>
                <Text style={styles.summaryTitle}>Submitted summary</Text>
                <Text style={styles.summaryRow}>
                  Name: {application.full_name || profile?.displayName || '—'}
                </Text>
                <Text style={styles.summaryRow}>
                  Languages: {application.languages.join(', ') || '—'}
                </Text>
                <Text style={styles.summaryRow}>
                  Services selected: {application.selected_services.length}
                </Text>
                <Text style={styles.summaryRow}>
                  Approximate zone: {application.public_area_label || 'Busan'} (
                  {application.operating_radius_km} km)
                </Text>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={() => void onRefresh()}
              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
            >
              <RefreshCw size={15} color={colors.blue} />
              <Text style={styles.secondaryBtnText}>Check review status</Text>
            </Pressable>
          </View>
        ) : null}

        {status === 'changes_requested' ? (
          <View style={styles.heroCard}>
            <View style={[styles.heroIconWrap, styles.warnIconWrap]}>
              <FileEdit size={25} color="#EA580C" strokeWidth={2} />
            </View>
            <Text style={styles.cardHeading}>Updates requested on your application</Text>
            <Text style={styles.cardBody}>
              Please review the feedback from our team, update your details, and resubmit.
            </Text>

            {application?.reviewer_note ? (
              <View style={styles.reviewerBox}>
                <Text style={styles.reviewerLabel}>Reviewer note</Text>
                <Text style={styles.reviewerText}>{application.reviewer_note}</Text>
              </View>
            ) : null}

            <Pressable
              testID="assistant-edit-resubmit"
              accessibilityRole="button"
              onPress={openApplicationFlow}
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
            >
              <FileEdit size={16} color={colors.white} />
              <Text style={styles.primaryBtnText}>Edit & resubmit application</Text>
            </Pressable>
          </View>
        ) : null}

        {status === 'approved_setup_required' ? (
          <View style={styles.heroCard}>
            <View style={[styles.heroIconWrap, styles.successIconWrap]}>
              <CheckCircle2 size={26} color="#16A34A" strokeWidth={2} />
            </View>
            <Text style={styles.cardHeading}>You’re approved to join K-Assist!</Text>
            <Text style={styles.cardBody}>
              Complete your quick public profile setup to publish your Assistant card and start
              receiving Client requests.
            </Text>

            {application?.reviewer_note ? (
              <View style={styles.noteBox}>
                <Text style={styles.noteLabel}>Note from K-Assist</Text>
                <Text style={styles.noteText}>{application.reviewer_note}</Text>
              </View>
            ) : null}

            <Pressable
              testID="assistant-continue-setup"
              accessibilityRole="button"
              onPress={openPostApprovalSetup}
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
            >
              <Text style={styles.primaryBtnText}>Continue to profile setup</Text>
              <ArrowRight size={17} color={colors.white} strokeWidth={2.2} />
            </Pressable>
          </View>
        ) : null}

        {status === 'rejected' ? (
          <View style={styles.heroCard}>
            <View style={[styles.heroIconWrap, styles.mutedIconWrap]}>
              <AlertCircle size={25} color={colors.muted} strokeWidth={2} />
            </View>
            <Text style={styles.cardHeading}>Application not approved</Text>
            <Text style={styles.cardBody}>
              Thank you for applying to be a K-Assist Assistant. We’re unable to approve your
              application at this time.
            </Text>

            {application?.reviewer_note ? (
              <View style={styles.noteBox}>
                <Text style={styles.noteLabel}>Reviewer note</Text>
                <Text style={styles.noteText}>{application.reviewer_note}</Text>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="link"
              onPress={() => void Linking.openURL(SUPPORT_MAILTO)}
              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryBtnText}>Contact K-Assist support</Text>
              <ExternalLink size={14} color={colors.blue} />
            </Pressable>
          </View>
        ) : null}

        {status === 'suspended' ? (
          <View style={styles.heroCard}>
            <View style={[styles.heroIconWrap, styles.dangerIconWrap]}>
              <Ban size={25} color="#DC2626" strokeWidth={2} />
            </View>
            <Text style={styles.cardHeading}>Assistant account suspended</Text>
            <Text style={styles.cardBody}>
              Your Assistant profile is currently paused and hidden from Clients. Please contact
              K-Assist support if you have questions or would like a review.
            </Text>

            <Pressable
              accessibilityRole="link"
              onPress={() => void Linking.openURL(SUPPORT_MAILTO)}
              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryBtnText}>Contact K-Assist support</Text>
              <ExternalLink size={14} color={colors.blue} />
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      {draftToastVisible ? (
        <Pressable
          testID="assistant-draft-saved-toast"
          accessibilityRole="button"
          accessibilityLabel="Draft saved. Tap to reopen your application."
          onPress={openApplicationFlow}
          style={({ pressed }) => [
            styles.toast,
            { bottom: Math.max(insets.bottom, 12) + 84 },
            pressed && styles.pressed,
          ]}
        >
          <CheckCircle2 size={16} color={colors.white} />
          <Text style={styles.toastText}>Draft saved · Tap to resume</Text>
        </Pressable>
      ) : null}

      <Modal
        visible={applicationModalOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setApplicationModalOpen(false)}
      >
        <SafeAreaProvider>
          <AssistantApplicationFlow
            initialDraft={buildInitialDraft()}
            profileId={profile?.id ?? session.userId}
            session={session}
            services={services}
            onExitDraftSaved={handleExitDraftSaved}
            onSubmitted={handleSubmitted}
          />
        </SafeAreaProvider>
      </Modal>

      <Modal
        visible={setupModalOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setSetupModalOpen(false)}
      >
        <SafeAreaProvider>
          <KeyboardAvoidingView
            testID="assistant-post-approval-setup"
            style={styles.setupScreen}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={[styles.setupTopBar, { paddingTop: Math.max(insets.top, 10) }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close profile setup"
                onPress={() => setSetupModalOpen(false)}
                disabled={publishing}
                style={({ pressed }) => [styles.setupCloseBtn, pressed && styles.pressed]}
              >
                <X size={18} color={colors.navy} />
              </Pressable>
              <Text style={styles.setupTopTitle}>Public profile setup</Text>
              <View style={styles.setupSpacer} />
            </View>

            <ScrollView
              style={styles.screen}
              contentContainerStyle={styles.setupContent}
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.setupHeading}>Finish your public Assistant profile</Text>
              <Text style={styles.cardBody}>
                Confirm how Clients will see you in the marketplace. Only public fields appear on
                your profile — your private address and bank details remain hidden.
              </Text>

              {isValidUploadedAvatarUrl(setupAvatarRef) && resolvedSetupAvatarUri ? (
                <View style={styles.setupAvatarBanner}>
                  <Image
                    source={{ uri: resolvedSetupAvatarUri }}
                    style={styles.setupAvatarImg}
                    accessibilityLabel="Approved profile headshot"
                  />
                  <View style={styles.flex1}>
                    <Text style={styles.fieldLabel}>Approved headshot</Text>
                    <Text style={styles.cardBody}>
                      Your approved headshot will be published on your public Assistant card when
                      you finish setup.
                    </Text>
                  </View>
                </View>
              ) : null}

              <View style={styles.setupCard}>
                <Text style={styles.fieldLabel}>Public display name</Text>
                <TextInput
                  testID="setup-display-name"
                  value={setupDisplayName}
                  onChangeText={setSetupDisplayName}
                  placeholder="How Clients should address you"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />

                <Text style={styles.fieldLabel}>Short tagline</Text>
                <TextInput
                  testID="setup-tagline"
                  value={setupTagline}
                  onChangeText={setSetupTagline}
                  placeholder="e.g. A little local knowledge. A lot of understanding."
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />

                <View style={styles.labelRow}>
                  <Text style={styles.fieldLabel}>Public bio</Text>
                  <Text
                    style={[
                      styles.wordCount,
                      setupBioWords > MAX_BIO_WORDS && styles.wordCountError,
                    ]}
                  >
                    {setupBioWords} / {MAX_BIO_WORDS} words
                  </Text>
                </View>
                <TextInput
                  testID="setup-bio"
                  value={setupBio}
                  onChangeText={setSetupBio}
                  multiline
                  textAlignVertical="top"
                  style={[styles.input, styles.multilineInput]}
                />
              </View>

              <View style={styles.setupCard}>
                <View style={styles.labelRow}>
                  <Text style={styles.fieldLabel}>Approximate public area</Text>
                  <MapPin size={14} color={colors.blue} />
                </View>
                <TextInput
                  testID="setup-area-label"
                  value={setupAreaLabel}
                  onChangeText={setSetupAreaLabel}
                  placeholder="e.g. Nam-gu, Busan"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
                <OperatingAreaMap
                  lat={application?.public_area_lat ?? profile?.publicAreaLat ?? 35.1587}
                  lng={application?.public_area_lng ?? profile?.publicAreaLng ?? 129.1003}
                  radiusKm={application?.operating_radius_km ?? profile?.operatingRadiusKm ?? 10}
                  label={setupAreaLabel.trim() || 'Busan'}
                  height={165}
                />
              </View>

              <View style={styles.setupCard}>
                <Text style={styles.fieldLabel}>Confirm weekly availability (KST)</Text>
                <WeeklyAvailabilityEditor
                  windows={setupAvailability}
                  onChangeWindows={setSetupAvailability}
                  exclusions={setupExclusions}
                  onChangeExclusions={setSetupExclusions}
                  showExclusions
                />
              </View>
            </ScrollView>

            <View style={[styles.setupFooter, { paddingBottom: Math.max(insets.bottom, 14) }]}>
              {setupError ? <Text style={styles.errorBanner}>{setupError}</Text> : null}
              <Pressable
                testID="assistant-publish-profile"
                accessibilityRole="button"
                onPress={() => void handlePublishProfile()}
                disabled={publishing}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  publishing && styles.primaryBtnDisabled,
                  pressed && !publishing && styles.pressed,
                ]}
              >
                {publishing ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <>
                    <CheckCircle2 size={17} color={colors.white} />
                    <Text style={styles.primaryBtnText}>Publish Assistant profile</Text>
                  </>
                )}
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaProvider>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  screen: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  flex1: {
    flex: 1,
  },
  title: {
    color: colors.navy,
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.7,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusBadgeText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.pale,
    borderWidth: 1,
    borderColor: '#D6E0F5',
  },
  infoBannerText: {
    flex: 1,
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    lineHeight: 18,
    color: colors.navy,
  },
  heroCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
    gap: 12,
  },
  heroIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setupAvatarBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
  },
  setupAvatarImg: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.pale,
  },
  warnIconWrap: {
    backgroundColor: '#FFEDD5',
  },
  successIconWrap: {
    backgroundColor: '#DCFCE7',
  },
  mutedIconWrap: {
    backgroundColor: '#F1F5F9',
  },
  dangerIconWrap: {
    backgroundColor: '#FEE2E2',
  },
  cardHeading: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.4,
    color: colors.navy,
  },
  cardBody: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    lineHeight: 21,
    color: '#3D5070',
  },
  stepsSummary: {
    backgroundColor: colors.cream,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  miniStep: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  miniStepText: {
    flex: 1,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: colors.navy,
  },
  summaryBox: {
    backgroundColor: colors.cream,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  summaryTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: colors.navy,
    marginBottom: 2,
  },
  summaryRow: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 19,
    color: '#3D5070',
  },
  reviewerBox: {
    backgroundColor: '#FFF7ED',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FDBA74',
    padding: 12,
    gap: 4,
  },
  reviewerLabel: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 12,
    color: '#9A3412',
  },
  reviewerText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 19,
    color: '#7C2D12',
  },
  noteBox: {
    backgroundColor: colors.cream,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    gap: 4,
  },
  noteLabel: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: colors.navy,
  },
  noteText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 19,
    color: '#3D5070',
  },
  primaryBtn: {
    minHeight: 50,
    borderRadius: 16,
    backgroundColor: colors.blue,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
  },
  primaryBtnDisabled: {
    backgroundColor: '#9BB5F5',
  },
  primaryBtnText: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 15,
    color: colors.white,
  },
  secondaryBtn: {
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: colors.pale,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  secondaryBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: colors.blue,
  },
  switchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 10,
  },
  switchButtonText: {
    color: colors.blue,
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 13,
  },
  toast: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: colors.navy,
    shadowColor: '#18315B',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  toastText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: colors.white,
  },
  setupScreen: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  setupTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    backgroundColor: colors.cream,
  },
  setupCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setupTopTitle: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 15,
    color: colors.navy,
  },
  setupSpacer: {
    width: 38,
  },
  setupContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 28,
    gap: 14,
  },
  setupHeading: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.5,
    color: colors.navy,
  },
  setupCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 15,
    gap: 10,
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
  wordCount: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: colors.muted,
  },
  wordCountError: {
    color: '#B91C1C',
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
  setupFooter: {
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
  pressed: {
    opacity: 0.78,
  },
});
