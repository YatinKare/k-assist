import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { MD3LightTheme, PaperProvider, TouchableRipple } from 'react-native-paper';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { CalendarCheck, ChevronDown, Compass, Flag, Globe2, Store, UserRound } from 'lucide-react-native';
import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import { colors } from './src/data';
import { BrandMark } from './src/components/BrandMark';
import { fetchCatalog, type BookingRecord } from './src/lib/bookingApi';
import { CurrencyPickerOverlay, CurrencyProvider, useCurrency } from './src/lib/currency';
import { LiquidGlassGroup, LiquidGlassSurface } from './src/lib/liquidGlass';
import { OnboardingProvider, useOnboarding } from './src/lib/onboarding';
import { isSupabaseConfigured } from './src/lib/supabase';
import type {
  AppRoleMode,
  AppTab,
  HelperOffering,
  HelperProfile,
  OpenHelper,
  ServiceItem,
} from './src/types';
import ServicesHome from './src/homes/ServicesHome';
import HelperModeScreen from './src/HelperModeScreen';
import MyBookingsScreen from './src/MyBookingsScreen';
import OnboardingFlow from './src/OnboardingFlow';
import Profile from './src/Profile';
import BookingFlow from './src/BookingFlow';
import DirectMessageScreen from './src/DirectMessageScreen';
import AccountScreen from './src/AccountScreen';
import { useAuthSession, type EmailAuthMode } from './src/useAuthSession';
import { useBookings } from './src/useBookings';
import { useReducedMotion } from './src/useReducedMotion';

const MISSING_SUPABASE_MESSAGE =
  'Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in apps/mobile/.env.';

type OpenProfile = { helper: HelperProfile; service: ServiceItem };
type TabAuthIntent = 'bookings' | 'helper-mode' | null;
type ModalAuthIntent = 'dm' | 'booking-confirm' | null;

const theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: colors.blue,
    onPrimary: colors.white,
    secondaryContainer: colors.pale,
    onSecondaryContainer: colors.navy,
    surface: colors.white,
    onSurface: colors.navy,
    onSurfaceVariant: colors.muted,
    outline: colors.line,
    outlineVariant: colors.line,
    background: colors.cream,
  },
};

function Shell() {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { currency, pickerVisible, openPicker, closePicker } = useCurrency();
  const {
    hydrated: onboardingHydrated,
    completed: onboardingCompleted,
    nationalities,
    languages,
    completeOnboarding,
  } = useOnboarding();
  const [roleMode, setRoleMode] = useState<AppRoleMode>('seeker');
  const [activeTab, setActiveTab] = useState<AppTab>('services');
  const [tabAuthIntent, setTabAuthIntent] = useState<TabAuthIntent>(null);
  const [preferredAuthMode, setPreferredAuthMode] = useState<EmailAuthMode>('sign-in');
  const [modalAuthIntent, setModalAuthIntent] = useState<ModalAuthIntent>(null);
  const [bookingResumeToken, setBookingResumeToken] = useState(0);
  const auth = useAuthSession();
  const { bookingSession, session, pending } = auth;
  const { cache, loadBookings, addBooking, cancel, acceptProposal, declineProposal } = useBookings(bookingSession);
  const bookings = cache?.bookings ?? [];
  const bookingsLoading = session === undefined || pending !== null
    || (!!bookingSession && (!cache || cache.loading));
  const bookingsError = isSupabaseConfigured ? cache?.error ?? null : MISSING_SUPABASE_MESSAGE;
  const signedInUser = session && !session.user.is_anonymous && !auth.recoveryInProgress ? session.user : null;

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [helpers, setHelpers] = useState<HelperProfile[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [profile, setProfile] = useState<OpenProfile | null>(null);
  const [dmOpen, setDmOpen] = useState(false);
  const [bookingDmHelper, setBookingDmHelper] = useState<HelperProfile | null>(null);
  const profileOpenRef = useRef<OpenProfile | null>(null);
  const [reservation, setReservation] = useState<{
    offering: HelperOffering;
  } | null>(null);
  const activeReservation = reservation;

  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  const lastCatalogFetchRef = useRef(0);

  const loadCatalog = useCallback(async (options?: { silent?: boolean }) => {
    if (!isSupabaseConfigured) {
      setCatalogError(MISSING_SUPABASE_MESSAGE);
      setCatalogLoading(false);
      return;
    }
    const silent = Boolean(options?.silent);
    if (!silent) {
      setCatalogLoading(true);
      setCatalogError(null);
    }
    try {
      const result = await fetchCatalog();
      setServices(result.services);
      setHelpers(result.helpers);
      lastCatalogFetchRef.current = Date.now();
    } catch (error) {
      if (!silent) {
        const message =
          error instanceof Error ? error.message : 'Unable to load services right now.';
        setCatalogError(message);
      }
    } finally {
      if (!silent) {
        setCatalogLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastCatalogFetchRef.current > 20_000) {
        void loadCatalog({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [loadCatalog]);

  const closeProfile = useCallback(() => {
    profileOpenRef.current = null;
    setModalAuthIntent(null);
    setDmOpen(false);
    setReservation(null);
    setProfile(null);
  }, []);

  const open: OpenHelper = useCallback((helper, service) => {
    if (profileOpenRef.current) return;
    const opened = { helper, service };
    profileOpenRef.current = opened;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setProfile(opened);
  }, []);

  const handleReserve = useCallback((offering: HelperOffering) => {
    const opened = profileOpenRef.current;
    if (!opened || offering.helperId !== opened.helper.id) return;
    setModalAuthIntent(null);
    setDmOpen(false);
    setReservation({ offering });
  }, []);

  const handleOpenDm = useCallback(() => {
    if (!signedInUser) {
      setModalAuthIntent('dm');
      return;
    }
    setDmOpen(true);
  }, [signedInUser]);

  const handleMessageFromBooking = useCallback(
    (booking: BookingRecord) => {
      const existing = helpers.find((h) => h.id === booking.helperId);
      const target: HelperProfile = existing ?? {
        id: booking.helper.id,
        slug: booking.helper.slug,
        name: booking.helper.name,
        country: 'South Korea',
        nationalities: ['South Korea'],
        languages: ['English', 'Korean'],
        city: 'Busan',
        area: booking.helper.area,
        tagline: '',
        bio: '',
        rate: '',
        hourlyRateKrw: booking.hourlyRateKrw,
        image: booking.helper.image,
        avatarUrl: booking.helper.avatarUrl,
        publicAreaLat: null,
        publicAreaLng: null,
        publicAreaLabel: booking.helper.publicAreaLabel,
        operatingRadiusKm: 10,
        color: booking.helper.color,
        availability: '',
        services: [booking.service.name],
        offerings: [],
      };
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setBookingDmHelper(target);
    },
    [helpers],
  );

  const handleSelectTab = useCallback(
    (tab: AppTab) => {
      if (tab === 'bookings' && !signedInUser) {
        if (activeTab === 'account') Keyboard.dismiss();
        void Haptics.selectionAsync();
        if (roleMode !== 'seeker') setRoleMode('seeker');
        setPreferredAuthMode('sign-in');
        setTabAuthIntent('bookings');
        setActiveTab('account');
        return;
      }
      if (roleMode === 'seeker' && tab === activeTab) {
        if (tab === 'account') {
          setPreferredAuthMode('sign-in');
          setTabAuthIntent(null);
        }
        return;
      }
      if (activeTab === 'account') Keyboard.dismiss();
      void Haptics.selectionAsync();
      if (roleMode !== 'seeker') setRoleMode('seeker');
      setPreferredAuthMode('sign-in');
      setTabAuthIntent(null);
      setActiveTab(tab);
      if (tab === 'bookings') {
        void loadBookings();
      }
    },
    [activeTab, loadBookings, roleMode, signedInUser],
  );

  const handleSelectRole = (mode: AppRoleMode) => {
    if (mode === 'helper' && !signedInUser) {
      if (activeTab === 'account') Keyboard.dismiss();
      void Haptics.selectionAsync();
      setPreferredAuthMode('sign-in');
      setTabAuthIntent('helper-mode');
      setActiveTab('account');
      return;
    }
    if (mode === roleMode) return;
    if (activeTab === 'account') Keyboard.dismiss();
    void Haptics.selectionAsync();
    setTabAuthIntent(null);
    setRoleMode(mode);
  };

  const handleToggleRole = () => {
    handleSelectRole(roleMode === 'seeker' ? 'helper' : 'seeker');
  };

  useEffect(() => {
    if (!signedInUser || !bookingSession || bookingSession.signal.aborted) return;

    if (modalAuthIntent === 'dm') {
      setModalAuthIntent(null);
      setDmOpen(true);
      return;
    }
    if (modalAuthIntent === 'booking-confirm') {
      setModalAuthIntent(null);
      setBookingResumeToken(token => token + 1);
      return;
    }
    if (tabAuthIntent === 'bookings') {
      setTabAuthIntent(null);
      setActiveTab('bookings');
      void loadBookings();
      return;
    }
    if (tabAuthIntent === 'helper-mode') {
      setTabAuthIntent(null);
      setRoleMode('helper');
    }
  }, [signedInUser, bookingSession, modalAuthIntent, tabAuthIntent, loadBookings]);

  useEffect(() => {
    if (session === undefined || signedInUser) return;
    if (roleMode === 'helper') setRoleMode('seeker');
    if (activeTab === 'bookings') setActiveTab('services');
  }, [session, signedInUser, roleMode, activeTab]);

  const handleViewBookings = useCallback(() => {
    closeProfile();
    setActiveTab('bookings');
  }, [closeProfile]);

  const handleDoneToServices = useCallback(() => {
    closeProfile();
    setActiveTab('services');
  }, [closeProfile]);

  const handleGoToSignInFromDm = useCallback(() => {
    setDmOpen(false);
    setModalAuthIntent('dm');
  }, []);

  const handleModalRequestClose = useCallback(() => {
    if (Platform.OS === 'ios') {
      // A protected page sheet also sends this event when a swipe is blocked.
      if (!pickerVisible && !activeReservation && !modalAuthIntent) closeProfile();
      return;
    }

    if (pickerVisible) {
      closePicker();
    } else if (modalAuthIntent) {
      setModalAuthIntent(null);
    } else if (activeReservation) {
      setReservation(null);
    } else if (dmOpen) {
      setDmOpen(false);
    } else {
      closeProfile();
    }
  }, [pickerVisible, closePicker, modalAuthIntent, activeReservation, dmOpen, closeProfile]);

  const overlayVisible = !!profile || pickerVisible;

  const tabAuthPromptMessage =
    tabAuthIntent === 'helper-mode'
      ? 'Sign in or create an account to switch to Assistant mode.'
      : tabAuthIntent === 'bookings'
        ? 'Sign in or create an account to view and manage your bookings.'
        : null;

  const modalAuthPromptMessage =
    modalAuthIntent === 'booking-confirm' && profile
      ? `Sign in or create an account to confirm your booking with ${profile.helper.name}.`
      : modalAuthIntent === 'dm' && profile
        ? `Sign in or create an account to message ${profile.helper.name}.`
        : null;

  if ((!fontsLoaded && !fontError) || !onboardingHydrated) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.blue} />
      </View>
    );
  }

  if (!onboardingCompleted) {
    return (
      <View style={styles.screen}>
        <StatusBar style="dark" />
        <OnboardingFlow
          onComplete={({ nationalities: chosenNationalities, languages: chosenLanguages, role }) => {
            void completeOnboarding({
              nationalities: chosenNationalities,
              languages: chosenLanguages,
            });
            if (role === 'helper' && !signedInUser) {
              setRoleMode('seeker');
              setPreferredAuthMode('sign-up');
              setTabAuthIntent('helper-mode');
              setActiveTab('account');
            } else if (role === 'helper' && signedInUser) {
              setPreferredAuthMode('sign-in');
              setTabAuthIntent(null);
              setRoleMode('helper');
            } else {
              setPreferredAuthMode('sign-in');
              setTabAuthIntent(null);
              setRoleMode('seeker');
              setActiveTab('services');
            }
          }}
        />
      </View>
    );
  }

  const headerNationality = nationalities.length > 1
    ? `${nationalities[0]} +${nationalities.length - 1}`
    : nationalities[0] ?? 'Other';
  const headerLanguage = languages.length > 1
    ? `${languages[0]} +${languages.length - 1}`
    : languages[0] ?? 'English';

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View
        style={[styles.header, { paddingTop: insets.top + 8 }]}
        accessibilityElementsHidden={overlayVisible}
        importantForAccessibility={overlayVisible ? 'no-hide-descendants' : 'auto'}
      >
        <View style={styles.brand}>
          <BrandMark size={32} variant="badge" />
          <Text style={styles.wordmark}>
            K-Assist<Text style={styles.wordmarkDot}>.</Text>
          </Text>
        </View>
        <LiquidGlassGroup spacing={8} style={styles.headerRight}>
          <LiquidGlassSurface
            testID="header-context-pill"
            accessible
            accessibilityRole="text"
            glassEffectStyle="regular"
            style={styles.contextPill}
            accessibilityLabel={`Nationality: ${nationalities.join(', ')}. Languages: ${languages.join(', ')}`}
          >
            <Flag size={13} color={colors.blue} strokeWidth={2.2} />
            <Text style={styles.cityText}>{headerNationality}</Text>
            <View style={styles.contextDivider} />
            <Globe2 size={13} color={colors.blue} strokeWidth={2} />
            <Text style={styles.languageText}>{headerLanguage}</Text>
          </LiquidGlassSurface>
          <LiquidGlassSurface isInteractive style={styles.currencySurface}>
            <TouchableRipple
              testID="currency-selector-button"
              accessibilityRole="button"
              accessibilityLabel={`Home currency: ${currency}. Tap to change`}
              onPress={() => {
                void Haptics.selectionAsync();
                openPicker();
              }}
              style={styles.currencyButton}
            >
              <View style={styles.currencyPill}>
                <Text style={styles.currencyText}>{currency}</Text>
                <ChevronDown size={12} color={colors.muted} strokeWidth={2.2} />
              </View>
            </TouchableRipple>
          </LiquidGlassSurface>
        </LiquidGlassGroup>
      </View>
      <View
        style={[styles.content, roleMode === 'helper' && styles.hidden]}
        accessibilityElementsHidden={!!profile || pickerVisible || roleMode === 'helper'}
        importantForAccessibility={
          profile || pickerVisible || roleMode === 'helper' ? 'no-hide-descendants' : 'auto'
        }
      >
        {activeTab === 'services' ? (
          <ServicesHome
            services={services}
            helpers={helpers}
            loading={catalogLoading}
            error={catalogError}
            onRetry={() => void loadCatalog()}
            onOpen={open}
          />
        ) : activeTab === 'bookings' ? (
          <MyBookingsScreen
            key={bookingSession?.userId ?? 'guest'}
            bookings={bookings}
            loading={bookingsLoading}
            refreshing={cache?.refreshing ?? false}
            error={bookingsError}
            highlightBookingId={cache?.highlightBookingId}
            onRefresh={() => void loadBookings(true)}
            onCancelBooking={cancel}
            onAcceptProposal={acceptProposal}
            onDeclineProposal={declineProposal}
            onMessageAssistant={handleMessageFromBooking}
            onBrowseServices={() => handleSelectTab('services')}
          />
        ) : (
          <AccountScreen
            accountEmail={signedInUser?.email}
            signedIn={!!signedInUser}
            recoveryInProgress={auth.recoveryInProgress}
            loading={session === undefined}
            pending={pending}
            configured={isSupabaseConfigured}
            preferredMode={preferredAuthMode}
            promptMessage={tabAuthPromptMessage}
            onAuthenticate={auth.authenticate}
            onVerifyEmail={auth.verifyEmail}
            onResendEmailCode={auth.resendEmailCode}
            onSignOut={auth.signOut}
            onRequestPasswordReset={auth.requestPasswordReset}
            onCompletePasswordReset={auth.completePasswordReset}
            onCancelPasswordReset={auth.cancelPasswordReset}
          />
        )}
      </View>
      {roleMode === 'helper' ? (
        <View
          style={styles.content}
          accessibilityElementsHidden={pickerVisible}
          importantForAccessibility={pickerVisible ? 'no-hide-descendants' : 'auto'}
        >
          <HelperModeScreen
            session={bookingSession}
            services={services}
            onRefreshCatalog={loadCatalog}
            onSwitchToClient={() => handleSelectRole('seeker')}
          />
        </View>
      ) : null}
      <View
        pointerEvents="box-none"
        style={[
          styles.tabBarWrap,
          { bottom: Math.max(insets.bottom, 12) },
        ]}
      >
        <LiquidGlassGroup pointerEvents="box-none" spacing={10} style={styles.tabBarRow}>
          <LiquidGlassSurface
            glassEffectStyle="regular"
            isInteractive
            accessibilityRole="tablist"
            accessibilityElementsHidden={!!profile || pickerVisible}
            importantForAccessibility={profile || pickerVisible ? 'no-hide-descendants' : 'auto'}
            style={styles.tabBarSurface}
          >
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: roleMode === 'seeker' && activeTab === 'services' }}
              accessibilityLabel="Services"
              onPress={() => handleSelectTab('services')}
              style={({ pressed }) => [
                styles.tabItem,
                roleMode === 'seeker' && activeTab === 'services' && styles.tabItemActive,
                pressed && styles.tabPressed,
              ]}
            >
              <Compass
                size={20}
                color={roleMode === 'seeker' && activeTab === 'services' ? colors.blue : colors.muted}
                strokeWidth={roleMode === 'seeker' && activeTab === 'services' ? 2.2 : 1.8}
              />
              <Text
                style={[
                  styles.tabLabel,
                  roleMode === 'seeker' && activeTab === 'services' && styles.tabLabelActive,
                ]}
              >
                Services
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: roleMode === 'seeker' && activeTab === 'bookings' }}
              accessibilityLabel={
                bookings.length > 0 ? `My bookings, ${bookings.length}` : 'My bookings'
              }
              onPress={() => handleSelectTab('bookings')}
              style={({ pressed }) => [
                styles.tabItem,
                roleMode === 'seeker' && activeTab === 'bookings' && styles.tabItemActive,
                pressed && styles.tabPressed,
              ]}
            >
              <View style={styles.tabIconRow}>
                <CalendarCheck
                  size={20}
                  color={roleMode === 'seeker' && activeTab === 'bookings' ? colors.blue : colors.muted}
                  strokeWidth={roleMode === 'seeker' && activeTab === 'bookings' ? 2.2 : 1.8}
                />
                {bookings.length > 0 ? (
                  <View style={styles.tabBadge}>
                    <Text style={styles.tabBadgeText}>{bookings.length}</Text>
                  </View>
                ) : null}
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  roleMode === 'seeker' && activeTab === 'bookings' && styles.tabLabelActive,
                ]}
              >
                My bookings
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: roleMode === 'seeker' && activeTab === 'account' }}
              accessibilityLabel="Account"
              onPress={() => handleSelectTab('account')}
              style={({ pressed }) => [
                styles.tabItem,
                roleMode === 'seeker' && activeTab === 'account' && styles.tabItemActive,
                pressed && styles.tabPressed,
              ]}
            >
              <UserRound
                size={20}
                color={roleMode === 'seeker' && activeTab === 'account' ? colors.blue : colors.muted}
                strokeWidth={roleMode === 'seeker' && activeTab === 'account' ? 2.2 : 1.8}
              />
              <Text
                style={[
                  styles.tabLabel,
                  roleMode === 'seeker' && activeTab === 'account' && styles.tabLabelActive,
                ]}
              >
                Account
              </Text>
            </Pressable>
          </LiquidGlassSurface>
          <LiquidGlassSurface
            glassEffectStyle="regular"
            isInteractive
            accessibilityElementsHidden={!!profile || pickerVisible}
            importantForAccessibility={profile || pickerVisible ? 'no-hide-descendants' : 'auto'}
            style={styles.roleFabSurface}
          >
            <Pressable
              testID="role-mode-toggle"
              accessibilityRole="button"
              accessibilityLabel={
                roleMode === 'seeker'
                  ? 'Switch to Assistant mode'
                  : 'Switch to Client mode'
              }
              onPress={handleToggleRole}
              style={({ pressed }) => [
                styles.roleFabButton,
                pressed && styles.tabPressed,
              ]}
            >
              {roleMode === 'seeker' ? (
                <Store size={20} color={colors.blue} strokeWidth={2} />
              ) : (
                <Compass size={20} color={colors.blue} strokeWidth={2} />
              )}
              <Text style={styles.roleFabLabel}>
                {roleMode === 'seeker' ? 'Assistant' : 'Client'}
              </Text>
            </Pressable>
          </LiquidGlassSurface>
        </LiquidGlassGroup>
      </View>
      {profile && (
        <Modal
          visible
          animationType={reducedMotion ? 'none' : 'slide'}
          presentationStyle="pageSheet"
          allowSwipeDismissal={!activeReservation && !dmOpen && !modalAuthIntent && !pickerVisible}
          statusBarTranslucent
          navigationBarTranslucent
          onRequestClose={handleModalRequestClose}
        >
          <SafeAreaProvider style={styles.profileViewport}>
            <View
              style={styles.profileViewport}
              accessibilityElementsHidden={pickerVisible}
              importantForAccessibility={pickerVisible ? 'no-hide-descendants' : 'auto'}
            >
              <View
                style={styles.profileViewport}
                pointerEvents={activeReservation || dmOpen || modalAuthIntent ? 'none' : 'auto'}
                accessibilityElementsHidden={!!activeReservation || dmOpen || !!modalAuthIntent}
                importantForAccessibility={
                  activeReservation || dmOpen || modalAuthIntent ? 'no-hide-descendants' : 'auto'
                }
              >
                <Profile
                  helper={profile.helper}
                  initialServiceId={profile.service.id}
                  onClose={closeProfile}
                  reserving={false}
                  onReserve={handleReserve}
                  onMessage={handleOpenDm}
                />
              </View>
              {dmOpen && !activeReservation && !modalAuthIntent && (
                <DirectMessageScreen
                  helper={profile.helper}
                  session={bookingSession}
                  signedIn={!!signedInUser}
                  authLoading={session === undefined || pending !== null}
                  onBackToProfile={() => setDmOpen(false)}
                  onGoToSignIn={handleGoToSignInFromDm}
                />
              )}
              {activeReservation && (
                <View
                  style={styles.modalLayer}
                  pointerEvents={modalAuthIntent ? 'none' : 'auto'}
                  accessibilityElementsHidden={!!modalAuthIntent}
                  importantForAccessibility={modalAuthIntent ? 'no-hide-descendants' : 'auto'}
                >
                  <BookingFlow
                    helper={profile.helper}
                    offering={activeReservation.offering}
                    session={bookingSession}
                    resumeSubmitToken={bookingResumeToken}
                    onRequireAuth={() => setModalAuthIntent('booking-confirm')}
                    onBackToProfile={() => setReservation(null)}
                    onBookingCreated={addBooking}
                    onViewBookings={handleViewBookings}
                    onDoneToServices={handleDoneToServices}
                  />
                </View>
              )}
              {modalAuthIntent && (
                <View style={styles.authModalOverlay} accessibilityViewIsModal>
                  <AccountScreen
                    accountEmail={signedInUser?.email}
                    signedIn={!!signedInUser}
                    recoveryInProgress={auth.recoveryInProgress}
                    loading={session === undefined}
                    pending={pending}
                    configured={isSupabaseConfigured}
                    promptMessage={modalAuthPromptMessage}
                    inModal
                    backLabel={modalAuthIntent === 'booking-confirm' ? 'Back to booking' : 'Back to profile'}
                    onBack={() => setModalAuthIntent(null)}
                    onAuthenticate={auth.authenticate}
                    onVerifyEmail={auth.verifyEmail}
                    onResendEmailCode={auth.resendEmailCode}
                    onSignOut={auth.signOut}
                    onRequestPasswordReset={auth.requestPasswordReset}
                    onCompletePasswordReset={auth.completePasswordReset}
                    onCancelPasswordReset={auth.cancelPasswordReset}
                  />
                </View>
              )}
            </View>
            <CurrencyPickerOverlay />
          </SafeAreaProvider>
        </Modal>
      )}
      {bookingDmHelper && (
        <Modal
          visible
          animationType={reducedMotion ? 'none' : 'slide'}
          presentationStyle="pageSheet"
          onRequestClose={() => setBookingDmHelper(null)}
        >
          <SafeAreaProvider style={styles.profileViewport}>
            <DirectMessageScreen
              helper={bookingDmHelper}
              session={bookingSession}
              signedIn={!!signedInUser}
              authLoading={session === undefined || pending !== null}
              onBackToProfile={() => setBookingDmHelper(null)}
              onGoToSignIn={() => {
                setBookingDmHelper(null);
                setPreferredAuthMode('sign-in');
                setActiveTab('account');
              }}
            />
          </SafeAreaProvider>
        </Modal>
      )}
      {!profile && <CurrencyPickerOverlay />}
    </View>
  );
}

export default function App() {
  const shell = (
    <SafeAreaProvider>
      <PaperProvider theme={theme}>
        <OnboardingProvider>
          <CurrencyProvider>
            <Shell />
          </CurrencyProvider>
        </OnboardingProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );

  if (Platform.OS === 'web') {
    return (
      <View style={styles.webBackdrop}>
        <View style={styles.webShell}>{shell}</View>
      </View>
    );
  }

  return shell;
}

const styles = StyleSheet.create({
  webBackdrop: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    backgroundColor: '#ECEAE2',
  },
  webShell: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    backgroundColor: colors.cream,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 0 0 1px rgba(24, 49, 91, 0.08), 0 18px 48px rgba(24, 49, 91, 0.12)',
        }
      : {}),
  },
  profileViewport: { flex: 1, backgroundColor: colors.cream },
  modalLayer: { ...StyleSheet.absoluteFillObject, zIndex: 20 },
  authModalOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.cream, zIndex: 40 },
  screen: { flex: 1, backgroundColor: colors.cream },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cream },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 8,
    flexWrap: 'wrap',
    rowGap: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.cream,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-7deg' }],
  },
  markText: { fontFamily: 'Manrope_800ExtraBold', color: colors.white, fontSize: 18 },
  wordmark: { fontFamily: 'Manrope_800ExtraBold', fontSize: 20, color: colors.navy, letterSpacing: -0.7 },
  wordmarkDot: { color: colors.blue },
  headerRight: {
    flexWrap: 'wrap',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  contextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
  },
  currencySurface: { borderRadius: 999 },
  currencyButton: { borderRadius: 999 },
  currencyPill: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 999,
  },
  currencyText: {
    fontFamily: 'Manrope_700Bold',
    color: colors.navy,
    fontSize: 12,
  },
  cityText: { fontFamily: 'Manrope_700Bold', color: colors.navy, fontSize: 12 },
  contextDivider: { width: 1, height: 12, backgroundColor: colors.line },
  languageText: { fontFamily: 'Manrope_600SemiBold', color: colors.muted, fontSize: 12 },
  content: { flex: 1 },
  hidden: { display: 'none' },
  tabBarWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
  },
  tabBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  roleFabSurface: {
    width: 62,
    height: 62,
    borderRadius: 31,
  },
  roleFabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  roleFabLabel: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 10,
    color: colors.blue,
  },
  tabBarSurface: {
    flex: 1,
    flexDirection: 'row',
    borderRadius: 28,
    padding: 6,
    gap: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: 20,
  },
  tabItemActive: {
    backgroundColor: 'rgba(46, 111, 242, 0.12)',
  },
  tabPressed: { opacity: 0.75 },
  tabIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tabLabel: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: colors.muted,
  },
  tabLabelActive: {
    color: colors.blue,
  },
  tabBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 999,
    backgroundColor: colors.blue,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadgeText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 10,
    color: colors.white,
  },
});
