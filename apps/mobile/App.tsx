import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { MD3LightTheme, PaperProvider, TouchableRipple } from 'react-native-paper';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { CalendarCheck, ChevronDown, Compass, Globe2, MapPin, Store, UserRound } from 'lucide-react-native';
import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import { colors, onboardingProfile } from './src/data';
import { fetchCatalog } from './src/lib/bookingApi';
import { CurrencyPickerOverlay, CurrencyProvider, useCurrency } from './src/lib/currency';
import { LiquidGlassGroup, LiquidGlassSurface, useLiquidGlassAvailable } from './src/lib/liquidGlass';
import { isSupabaseConfigured, type BookingSession } from './src/lib/supabase';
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
import Profile from './src/Profile';
import BookingFlow from './src/BookingFlow';
import DirectMessageScreen from './src/DirectMessageScreen';
import AccountScreen from './src/AccountScreen';
import { useAuthSession } from './src/useAuthSession';
import { useBookings } from './src/useBookings';
import { useReducedMotion } from './src/useReducedMotion';

const MISSING_SUPABASE_MESSAGE =
  'Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in apps/mobile/.env.';

type OpenProfile = { helper: HelperProfile; service: ServiceItem };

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
  const liquidGlassAvailable = useLiquidGlassAvailable();
  const { currency, pickerVisible, openPicker, closePicker } = useCurrency();
  const [roleMode, setRoleMode] = useState<AppRoleMode>('seeker');
  const [activeTab, setActiveTab] = useState<AppTab>('services');
  const auth = useAuthSession();
  const { bookingSession, session, pending, startBookingSession } = auth;
  const { cache, loadBookings, addBooking, cancel } = useBookings(bookingSession);
  const bookings = cache?.bookings ?? [];
  const bookingsLoading = session === undefined || pending !== null
    || (!!bookingSession && (!cache || cache.loading));
  const bookingsError = isSupabaseConfigured ? cache?.error ?? null : MISSING_SUPABASE_MESSAGE;
  const signedInUser = session && !session.user.is_anonymous ? session.user : null;

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [helpers, setHelpers] = useState<HelperProfile[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [profile, setProfile] = useState<OpenProfile | null>(null);
  const [dmOpen, setDmOpen] = useState(false);
  const profileOpenRef = useRef<OpenProfile | null>(null);
  const reservingProfile = useRef<OpenProfile | null>(null);
  const [reservation, setReservation] = useState<{
    offering: HelperOffering;
    session: BookingSession;
  } | null>(null);
  const activeReservation = bookingSession
    && reservation?.session === bookingSession && !bookingSession.signal.aborted
    ? reservation
    : null;

  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  const loadCatalog = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setCatalogError(MISSING_SUPABASE_MESSAGE);
      setCatalogLoading(false);
      return;
    }
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const result = await fetchCatalog();
      setServices(result.services);
      setHelpers(result.helpers);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to load services right now.';
      setCatalogError(message);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const closeProfile = useCallback(() => {
    profileOpenRef.current = null;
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

  const handleReserve = useCallback(async (offering: HelperOffering) => {
    const opened = profileOpenRef.current;
    if (!opened || reservingProfile.current || offering.helperId !== opened.helper.id) return;
    reservingProfile.current = opened;

    try {
      const bookingSession = await startBookingSession();
      if (profileOpenRef.current === opened && !bookingSession.signal.aborted) {
        setDmOpen(false);
        setReservation({ offering, session: bookingSession });
      }
    } catch (error) {
      if (profileOpenRef.current === opened) {
        Alert.alert(
          'Couldn’t open booking',
          error instanceof Error ? error.message : 'Please try again.',
        );
      }
    } finally {
      reservingProfile.current = null;
    }
  }, [startBookingSession]);

  const handleSelectTab = useCallback(
    (tab: AppTab) => {
      if (roleMode === 'seeker' && tab === activeTab) return;
      if (activeTab === 'account') Keyboard.dismiss();
      void Haptics.selectionAsync();
      if (roleMode !== 'seeker') setRoleMode('seeker');
      setActiveTab(tab);
      if (tab === 'bookings') {
        void loadBookings();
      }
    },
    [activeTab, loadBookings, roleMode],
  );

  const handleSelectRole = (mode: AppRoleMode) => {
    if (mode === roleMode) return;
    if (activeTab === 'account') Keyboard.dismiss();
    void Haptics.selectionAsync();
    setRoleMode(mode);
  };

  const handleToggleRole = () => {
    handleSelectRole(roleMode === 'seeker' ? 'helper' : 'seeker');
  };

  const handleViewBookings = useCallback(() => {
    closeProfile();
    setActiveTab('bookings');
  }, [closeProfile]);

  const handleDoneToServices = useCallback(() => {
    closeProfile();
    setActiveTab('services');
  }, [closeProfile]);

  const handleGoToSignInFromDm = useCallback(() => {
    closeProfile();
    setActiveTab('account');
  }, [closeProfile]);

  const handleModalRequestClose = useCallback(() => {
    if (Platform.OS === 'ios') {
      // A protected page sheet also sends this event when a swipe is blocked.
      if (!pickerVisible && !activeReservation) closeProfile();
      return;
    }

    if (pickerVisible) {
      closePicker();
    } else if (activeReservation) {
      setReservation(null);
    } else if (dmOpen) {
      setDmOpen(false);
    } else {
      closeProfile();
    }
  }, [pickerVisible, closePicker, activeReservation, dmOpen, closeProfile]);

  const overlayVisible = !!profile || pickerVisible;

  if (!fontsLoaded && !fontError) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.blue} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View
        style={[styles.header, { paddingTop: insets.top + 8 }]}
        accessibilityElementsHidden={overlayVisible}
        importantForAccessibility={overlayVisible ? 'no-hide-descendants' : 'auto'}
      >
        <View style={styles.brand}>
          <View style={styles.mark}>
            <Text style={styles.markText}>K</Text>
          </View>
          <Text style={styles.wordmark}>
            K-Assist<Text style={styles.wordmarkDot}>.</Text>
          </Text>
        </View>
        <LiquidGlassGroup spacing={8} style={styles.headerRight}>
          <LiquidGlassSurface
            accessible
            accessibilityRole="text"
            glassEffectStyle="regular"
            tintColor="#FFFFFFA8"
            style={styles.contextPill}
            fallbackStyle={styles.contextPillFallback}
            accessibilityLabel={`${onboardingProfile.city}. Your onboarding language: ${onboardingProfile.language}`}
          >
            <MapPin size={13} color={colors.blue} strokeWidth={2.2} />
            <Text style={styles.cityText}>{onboardingProfile.city}</Text>
            <View style={styles.contextDivider} />
            <Globe2 size={13} color={colors.blue} strokeWidth={2} />
            <Text style={styles.languageText}>{onboardingProfile.language}</Text>
          </LiquidGlassSurface>
          <TouchableRipple
            testID="currency-selector-button"
            accessibilityRole="button"
            accessibilityLabel={`Home currency: ${currency}. Tap to change`}
            onPress={() => {
              void Haptics.selectionAsync();
              openPicker();
            }}
            style={styles.currencyControl}
          >
            <LiquidGlassSurface
              glassEffectStyle="regular"
              isInteractive
              tintColor="#FFFFFFA8"
              style={styles.currencyPill}
              fallbackStyle={styles.currencyPillFallback}
            >
              <Text style={styles.currencyText}>{currency}</Text>
              <ChevronDown size={12} color={colors.muted} strokeWidth={2.2} />
            </LiquidGlassSurface>
          </TouchableRipple>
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
            onBrowseServices={() => handleSelectTab('services')}
          />
        ) : (
          <AccountScreen
            accountEmail={signedInUser?.email}
            signedIn={!!signedInUser}
            guestSession={!!session?.user.is_anonymous}
            loading={session === undefined}
            pending={pending}
            configured={isSupabaseConfigured}
            onAuthenticate={auth.authenticate}
            onSignOut={auth.signOut}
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
            bookings={bookings}
            services={services}
            helpers={helpers}
            bookingsLoading={bookingsLoading}
            catalogLoading={catalogLoading}
            bookingsUnavailable={!!bookingsError}
            catalogUnavailable={!!catalogError}
            onSwitchToSeeker={() => handleSelectRole('seeker')}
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
        <LiquidGlassGroup spacing={10} style={styles.tabBarRow}>
          <View
            style={[
              styles.tabBarPillWrap,
              !liquidGlassAvailable && styles.tabBarWrapFallback,
            ]}
          >
            <LiquidGlassSurface
              glassEffectStyle="regular"
              isInteractive
              tintColor="#FFFFFFB8"
              accessibilityRole="tablist"
              accessibilityElementsHidden={!!profile || pickerVisible}
              importantForAccessibility={profile || pickerVisible ? 'no-hide-descendants' : 'auto'}
              style={styles.tabBarSurface}
              fallbackStyle={styles.tabBarFallback}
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
          </View>
          <View
            style={[
              styles.roleFabWrap,
              !liquidGlassAvailable && styles.roleFabWrapFallback,
            ]}
          >
            <LiquidGlassSurface
              glassEffectStyle="regular"
              isInteractive
              tintColor="#FFFFFFB8"
              accessibilityElementsHidden={!!profile || pickerVisible}
              importantForAccessibility={profile || pickerVisible ? 'no-hide-descendants' : 'auto'}
              style={styles.roleFabSurface}
              fallbackStyle={styles.tabBarFallback}
            >
              <Pressable
                testID="role-mode-toggle"
                accessibilityRole="button"
                accessibilityLabel={
                  roleMode === 'seeker'
                    ? 'Switch to Helper mode'
                    : 'Switch to Seeker mode'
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
                  {roleMode === 'seeker' ? 'Helper' : 'Seeker'}
                </Text>
              </Pressable>
            </LiquidGlassSurface>
          </View>
        </LiquidGlassGroup>
      </View>
      {profile && (
        <Modal
          visible
          animationType={reducedMotion ? 'none' : 'slide'}
          presentationStyle="pageSheet"
          allowSwipeDismissal={!activeReservation && !dmOpen && !pickerVisible}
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
                pointerEvents={activeReservation || dmOpen ? 'none' : 'auto'}
                accessibilityElementsHidden={!!activeReservation || dmOpen}
                importantForAccessibility={
                  activeReservation || dmOpen ? 'no-hide-descendants' : 'auto'
                }
              >
                <Profile
                  helper={profile.helper}
                  initialServiceId={profile.service.id}
                  onClose={closeProfile}
                  reserving={pending === 'guest'}
                  onReserve={offering => void handleReserve(offering)}
                  onMessage={() => setDmOpen(true)}
                />
              </View>
              {dmOpen && !activeReservation && (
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
                <BookingFlow
                  helper={profile.helper}
                  offering={activeReservation.offering}
                  session={activeReservation.session}
                  onBackToProfile={() => setReservation(null)}
                  onBookingCreated={addBooking}
                  onViewBookings={handleViewBookings}
                  onDoneToServices={handleDoneToServices}
                />
              )}
            </View>
            <CurrencyPickerOverlay />
          </SafeAreaProvider>
        </Modal>
      )}
      {!profile && <CurrencyPickerOverlay />}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <PaperProvider theme={theme}>
        <CurrencyProvider>
          <Shell />
        </CurrencyProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  profileViewport: { flex: 1, backgroundColor: colors.cream },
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
    overflow: 'hidden',
  },
  contextPillFallback: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
  },
  currencyControl: { borderRadius: 999 },
  currencyPill: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 999,
    overflow: 'hidden',
  },
  currencyPillFallback: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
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
  tabBarPillWrap: {
    flex: 1,
  },
  tabBarWrapFallback: {
    borderRadius: 28,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  roleFabWrap: {
    width: 62,
    height: 62,
  },
  roleFabWrapFallback: {
    borderRadius: 31,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  roleFabSurface: {
    width: 62,
    height: 62,
    borderRadius: 31,
    overflow: 'hidden',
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
    flexDirection: 'row',
    borderRadius: 28,
    overflow: 'hidden',
    padding: 6,
    gap: 6,
  },
  tabBarFallback: {
    backgroundColor: '#F7F6F2F2',
    borderWidth: 1,
    borderColor: '#E8ECF2',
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
