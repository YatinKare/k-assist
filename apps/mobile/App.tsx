import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { CalendarCheck, ChevronDown, Compass, Globe2, MapPin } from 'lucide-react-native';
import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import { colors, onboardingProfile } from './src/data';
import { cancelBooking, fetchCatalog, fetchMyBookings } from './src/lib/bookingApi';
import { CurrencyPickerOverlay, CurrencyProvider, useCurrency } from './src/lib/currency';
import { isSupabaseConfigured } from './src/lib/supabase';
import type {
  AppTab,
  BookingRecord,
  HelperOffering,
  HelperProfile,
  OpenHelper,
  ServiceItem,
} from './src/types';
import ServicesHome from './src/homes/ServicesHome';
import MyBookingsScreen from './src/MyBookingsScreen';
import Profile from './src/Profile';
import BookingFlow from './src/BookingFlow';

const MISSING_SUPABASE_MESSAGE =
  'Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in apps/mobile/.env.';

function Shell() {
  const insets = useSafeAreaInsets();
  const { currency, pickerVisible, openPicker, closePicker } = useCurrency();
  const [activeTab, setActiveTab] = useState<AppTab>('services');

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [helpers, setHelpers] = useState<HelperProfile[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingsRefreshing, setBookingsRefreshing] = useState(false);
  const [bookingsError, setBookingsError] = useState<string | null>(null);
  const [highlightBookingId, setHighlightBookingId] = useState<string | null>(null);

  const [profile, setProfile] = useState<{
    helper: HelperProfile;
    service: ServiceItem;
  } | null>(null);
  const profileOpenRef = useRef(false);
  const [bookingOffering, setBookingOffering] = useState<HelperOffering | null>(null);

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

  const loadBookings = useCallback(async (isRefresh = false) => {
    if (!isSupabaseConfigured) {
      setBookingsError(MISSING_SUPABASE_MESSAGE);
      setBookingsLoading(false);
      setBookingsRefreshing(false);
      return;
    }
    if (isRefresh) {
      setBookingsRefreshing(true);
    } else {
      setBookingsLoading(true);
    }
    setBookingsError(null);
    try {
      const result = await fetchMyBookings();
      setBookings(result);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to load your bookings right now.';
      setBookingsError(message);
    } finally {
      setBookingsLoading(false);
      setBookingsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
    void loadBookings(false);
  }, [loadCatalog, loadBookings]);

  const closeProfile = useCallback(() => {
    profileOpenRef.current = false;
    setBookingOffering(null);
    setProfile(null);
  }, []);

  const open: OpenHelper = useCallback((helper, service) => {
    if (profileOpenRef.current) return;
    profileOpenRef.current = true;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setProfile({ helper, service });
  }, []);

  const handleSelectTab = useCallback(
    (tab: AppTab) => {
      if (tab === activeTab) return;
      void Haptics.selectionAsync();
      setActiveTab(tab);
      if (tab === 'bookings') {
        void loadBookings(false);
      }
    },
    [activeTab, loadBookings],
  );

  const handleBookingCreated = useCallback(
    (created: BookingRecord) => {
      setBookings(prev => [created, ...prev.filter(item => item.id !== created.id)]);
      setHighlightBookingId(created.id);
      void loadBookings(false);
    },
    [loadBookings],
  );

  const handleViewBookings = useCallback(() => {
    profileOpenRef.current = false;
    setBookingOffering(null);
    setProfile(null);
    setActiveTab('bookings');
    void loadBookings(false);
  }, [loadBookings]);

  const handleDoneToServices = useCallback(() => {
    profileOpenRef.current = false;
    setBookingOffering(null);
    setProfile(null);
    setActiveTab('services');
  }, []);

  const handleCancelBooking = useCallback(
    async (bookingId: string) => {
      await cancelBooking(bookingId);
      await loadBookings(false);
    },
    [loadBookings],
  );

  const handleModalRequestClose = useCallback(() => {
    if (pickerVisible) {
      closePicker();
    } else if (bookingOffering) {
      setBookingOffering(null);
    } else {
      closeProfile();
    }
  }, [pickerVisible, closePicker, bookingOffering, closeProfile]);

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
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.brand}>
          <View style={styles.mark}>
            <Text style={styles.markText}>K</Text>
          </View>
          <Text style={styles.wordmark}>
            K-Assist<Text style={styles.wordmarkDot}>.</Text>
          </Text>
        </View>
        <View style={styles.headerRight}>
          <View
            accessible
            style={styles.contextPill}
            accessibilityLabel={`${onboardingProfile.city}. Your onboarding language: ${onboardingProfile.language}`}
          >
            <MapPin size={13} color={colors.blue} strokeWidth={2.2} />
            <Text style={styles.cityText}>{onboardingProfile.city}</Text>
            <View style={styles.contextDivider} />
            <Globe2 size={13} color={colors.blue} strokeWidth={2} />
            <Text style={styles.languageText}>{onboardingProfile.language}</Text>
          </View>
          <Pressable
            testID="currency-selector-button"
            accessibilityRole="button"
            accessibilityLabel={`Home currency: ${currency}. Tap to change`}
            onPress={() => {
              void Haptics.selectionAsync();
              openPicker();
            }}
            style={({ pressed }) => [styles.currencyPill, pressed && styles.tabPressed]}
          >
            <Text style={styles.currencyText}>{currency}</Text>
            <ChevronDown size={12} color={colors.muted} strokeWidth={2.2} />
          </Pressable>
        </View>
      </View>
      <View
        style={styles.content}
        accessibilityElementsHidden={!!profile || pickerVisible}
        importantForAccessibility={profile || pickerVisible ? 'no-hide-descendants' : 'auto'}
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
        ) : (
          <MyBookingsScreen
            bookings={bookings}
            loading={bookingsLoading}
            refreshing={bookingsRefreshing}
            error={bookingsError}
            highlightBookingId={highlightBookingId}
            onRefresh={() => void loadBookings(true)}
            onCancelBooking={handleCancelBooking}
            onBrowseServices={() => handleSelectTab('services')}
          />
        )}
      </View>
      <View
        accessibilityRole="tablist"
        accessibilityElementsHidden={!!profile || pickerVisible}
        importantForAccessibility={profile || pickerVisible ? 'no-hide-descendants' : 'auto'}
        style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 12) }]}
      >
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'services' }}
          accessibilityLabel="Services"
          onPress={() => handleSelectTab('services')}
          style={({ pressed }) => [styles.tabItem, pressed && styles.tabPressed]}
        >
          <Compass
            size={20}
            color={activeTab === 'services' ? colors.blue : colors.muted}
            strokeWidth={activeTab === 'services' ? 2.2 : 1.8}
          />
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'services' && styles.tabLabelActive,
            ]}
          >
            Services
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'bookings' }}
          accessibilityLabel={
            bookings.length > 0 ? `My bookings, ${bookings.length}` : 'My bookings'
          }
          onPress={() => handleSelectTab('bookings')}
          style={({ pressed }) => [styles.tabItem, pressed && styles.tabPressed]}
        >
          <View style={styles.tabIconRow}>
            <CalendarCheck
              size={20}
              color={activeTab === 'bookings' ? colors.blue : colors.muted}
              strokeWidth={activeTab === 'bookings' ? 2.2 : 1.8}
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
              activeTab === 'bookings' && styles.tabLabelActive,
            ]}
          >
            My bookings
          </Text>
        </Pressable>
      </View>
      {profile && (
        <Modal
          transparent
          visible
          animationType="none"
          onRequestClose={handleModalRequestClose}
        >
          <View
            style={StyleSheet.absoluteFill}
            accessibilityElementsHidden={pickerVisible}
            importantForAccessibility={pickerVisible ? 'no-hide-descendants' : 'auto'}
          >
            <Profile
              helper={profile.helper}
              initialServiceId={profile.service.id}
              onClose={closeProfile}
              onReserve={setBookingOffering}
            />
            {bookingOffering && (
              <BookingFlow
                helper={profile.helper}
                offering={bookingOffering}
                onBackToProfile={() => setBookingOffering(null)}
                onBookingCreated={handleBookingCreated}
                onViewBookings={handleViewBookings}
                onDoneToServices={handleDoneToServices}
              />
            )}
          </View>
          <CurrencyPickerOverlay />
        </Modal>
      )}
      {!profile && <CurrencyPickerOverlay />}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <CurrencyProvider>
        <Shell />
      </CurrencyProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cream },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  contextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
  },
  currencyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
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
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#F7F6F2FA',
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 8,
    paddingHorizontal: 20,
    gap: 12,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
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
