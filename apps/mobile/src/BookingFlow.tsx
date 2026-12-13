import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Landmark,
  Mail,
  MailCheck,
  MapPin,
  MessageCircle,
  RefreshCw,
  Search,
  Video,
} from 'lucide-react-native';
import { Calendar } from 'react-native-calendars';
import type { MarkedDates, Theme } from 'react-native-calendars/src/types';
import OperatingAreaMap from './components/OperatingAreaMap';
import { colors } from './data';
import { LiquidGlassGroup, LiquidGlassSurface } from './lib/liquidGlass';
import type { BankSettingsLoadResult } from './lib/bankTransfer';
import {
  createBooking,
  fetchAssistantAvailability,
  fetchPlatformBankSettings,
  sendBookingConfirmationEmail,
  type AssistantAvailabilityData,
  type BookingRecord,
  type EmailConfirmationResult,
  type HelperOffering,
  type HelperProfile,
  type MeetingMode,
} from './lib/bookingApi';
import {
  buildIsoRangeForKstSelection,
  calculateBookingPriceKrw,
  computeAvailableDays,
  DEFAULT_HORIZON_DAYS,
  findMatchingOrNearestStartOption,
  kstDateKeyFromDate,
  kstDateKeyToUtcMs,
  type AvailableDay,
  type StartTimeOption,
} from './lib/bookingSchedule';
import {
  formatApproxHomeCurrency,
  formatDuration,
  formatKrw,
  formatKstDateChip,
  formatKstFullDate,
  formatKstTimeRange,
  formatKstTimeShort,
  formatMeetingMode,
} from './lib/format';
import {
  searchKoreaAddresses,
  type KoreaAddressSuggestion,
} from './lib/operatingArea';
import { useCurrency } from './lib/currency';
import type { BookingSession } from './lib/supabase';

export type BookingFlowProps = {
  helper: HelperProfile;
  offering: HelperOffering;
  session: BookingSession | null;
  resumeSubmitToken?: number;
  onRequireAuth: () => void;
  onBackToProfile: () => void;
  onBookingCreated: (booking: BookingRecord) => void;
  onViewBookings: () => void;
  onDoneToServices: () => void;
};

type Step = 'slot' | 'confirm' | 'confirmed';

const meetingModeIcons = { in_person: MapPin, video: Video, chat: MessageCircle };

const DEFAULT_BUSAN_LAT = 35.1587;
const DEFAULT_BUSAN_LNG = 129.1003;

const calendarTheme: Theme = {
  backgroundColor: colors.white,
  calendarBackground: colors.white,
  monthTextColor: colors.navy,
  textMonthFontFamily: 'Manrope_700Bold',
  textMonthFontSize: 15,
  textSectionTitleColor: colors.muted,
  textDayHeaderFontFamily: 'Manrope_600SemiBold',
  textDayHeaderFontSize: 11,
  dayTextColor: colors.navy,
  textDayFontFamily: 'Manrope_600SemiBold',
  textDayFontSize: 14,
  textDisabledColor: '#CBD5E1',
  todayTextColor: colors.blue,
  selectedDayBackgroundColor: colors.blue,
  selectedDayTextColor: colors.white,
  dotColor: colors.blue,
  selectedDotColor: colors.white,
};

function minutesToLocalPickerDate(totalMinutes: number): Date {
  const safe = Math.max(0, Math.min(1410, Math.round(totalMinutes / 30) * 30));
  return new Date(2026, 0, 1, Math.floor(safe / 60), safe % 60, 0, 0);
}

function localPickerDateToMinutes(date: Date): number {
  const raw = date.getHours() * 60 + date.getMinutes();
  return Math.max(0, Math.min(1410, Math.round(raw / 30) * 30));
}

function ListingContext({
  helper,
  offering,
  hourlyRateKrw,
  durationMinutes,
  totalPriceKrw,
  approxTotalPrice,
  schedule,
}: {
  helper: HelperProfile;
  offering: HelperOffering;
  hourlyRateKrw: number;
  durationMinutes: number;
  totalPriceKrw: number;
  approxTotalPrice: string | null;
  schedule?: { date: string; time: string; mode: MeetingMode };
}) {
  const ModeIcon = schedule ? meetingModeIcons[schedule.mode] : null;
  const areaLabel = helper.publicAreaLabel || `${helper.area}, ${helper.city}`;

  return (
    <View style={styles.pinnedContext}>
      <View style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <Image
            source={helper.image}
            resizeMode="cover"
            style={[styles.summaryThumb, { backgroundColor: helper.color }]}
          />
          <View style={styles.summaryBody}>
            <Text style={styles.summaryService}>{offering.serviceName}</Text>
            <Text style={styles.summaryMeta}>
              {helper.name} · {formatKrw(hourlyRateKrw)}/hr · {formatDuration(durationMinutes)}
            </Text>
            <View style={styles.areaLabel}>
              <MapPin size={11} color={colors.blue} strokeWidth={2} />
              <Text style={styles.areaText} numberOfLines={1}>
                {areaLabel}
              </Text>
            </View>
          </View>
          <View style={styles.summaryPrice}>
            <Text style={styles.summaryAmount}>{formatKrw(totalPriceKrw)}</Text>
            {approxTotalPrice ? <Text style={styles.detailApprox}>{approxTotalPrice}</Text> : null}
          </View>
        </View>
        {schedule && ModeIcon ? (
          <View style={styles.scheduleRow}>
            <View style={styles.scheduleChip}>
              <CalendarDays size={13} color={colors.blue} />
              <Text style={styles.scheduleText}>{schedule.date}</Text>
            </View>
            <View style={styles.scheduleChip}>
              <Clock size={13} color={colors.blue} />
              <Text style={styles.scheduleText}>{schedule.time}</Text>
            </View>
            <View style={styles.scheduleChip}>
              <ModeIcon size={13} color={colors.blue} />
              <Text style={styles.scheduleText}>{formatMeetingMode(schedule.mode)}</Text>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

export default function BookingFlow({
  helper,
  offering,
  session,
  resumeSubmitToken = 0,
  onRequireAuth,
  onBackToProfile,
  onBookingCreated,
  onViewBookings,
  onDoneToServices,
}: BookingFlowProps) {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 16);
  const { currency } = useCurrency();
  const mountedRef = useRef(true);
  const meetingLocationInputRef = useRef<TextInput>(null);
  const handledResumeTokenRef = useRef(resumeSubmitToken);
  const addressAbortRef = useRef<AbortController | null>(null);

  const [step, setStep] = useState<Step>('slot');
  const [availabilityData, setAvailabilityData] = useState<AssistantAvailabilityData | null>(null);
  const [loadingAvailability, setLoadingAvailability] = useState(true);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);

  const [bankSettingsState, setBankSettingsState] = useState<'loading' | BankSettingsLoadResult>('loading');

  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [selectedStartMinute, setSelectedStartMinute] = useState<number | null>(null);
  const [selectedDurationMinutes, setSelectedDurationMinutes] = useState<number>(60);
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [iosPickerDraft, setIosPickerDraft] = useState<Date>(() => minutesToLocalPickerDate(600));
  const [timePickerHint, setTimePickerHint] = useState<string | null>(null);

  const [meetingMode, setMeetingMode] = useState<MeetingMode>(
    offering.meetingModes[0] ?? 'in_person',
  );
  const [meetingLocation, setMeetingLocation] = useState('');
  const [meetingLocationError, setMeetingLocationError] = useState<string | null>(null);
  const [addressQuery, setAddressQuery] = useState('');
  const [addressSuggestions, setAddressSuggestions] = useState<KoreaAddressSuggestion[]>([]);
  const [searchingAddress, setSearchingAddress] = useState(false);
  const [addressSearched, setAddressSearched] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);
  const [emailConfirmation, setEmailConfirmation] = useState<
    'idle' | 'sending' | EmailConfirmationResult
  >('idle');

  const availableModes = useMemo<MeetingMode[]>(
    () => (offering.meetingModes.length > 0 ? offering.meetingModes : ['in_person']),
    [offering.meetingModes],
  );

  const hourlyRateKrw = offering.priceKrw || helper.hourlyRateKrw;
  const helperFirstName = helper.name.trim().split(/\s+/)[0] || helper.name;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      addressAbortRef.current?.abort();
    };
  }, []);

  const loadBankSettings = useCallback(async () => {
    setBankSettingsState('loading');
    const result = await fetchPlatformBankSettings();
    if (mountedRef.current) {
      setBankSettingsState(result);
    }
  }, []);

  useEffect(() => {
    void loadBankSettings();
  }, [loadBankSettings]);

  const loadAvailability = useCallback(async () => {
    setLoadingAvailability(true);
    setAvailabilityError(null);
    setTimePickerHint(null);
    try {
      const loaded = await fetchAssistantAvailability(helper.id, DEFAULT_HORIZON_DAYS);
      if (!mountedRef.current) return;
      setAvailabilityData(loaded);
      const computed = computeAvailableDays({
        weeklyWindows: loaded.weeklyWindows,
        exclusions: loaded.exclusions,
        busyIntervals: loaded.busyIntervals,
        legacySlots: loaded.legacySlots,
        horizonDays: DEFAULT_HORIZON_DAYS,
      });
      const firstDay = computed[0] ?? null;
      const firstOption = firstDay?.startOptions[0] ?? null;
      setSelectedDateKey(firstDay?.dateKey ?? null);
      setSelectedStartMinute(firstOption?.startMinute ?? null);
      if (firstOption) {
        setSelectedDurationMinutes(
          firstOption.availableDurations.includes(60)
            ? 60
            : firstOption.availableDurations[0] ?? 30,
        );
      }
    } catch (error) {
      if (!mountedRef.current) return;
      const message =
        error instanceof Error ? error.message : 'Unable to load available times right now.';
      setAvailabilityError(message);
    } finally {
      if (mountedRef.current) {
        setLoadingAvailability(false);
      }
    }
  }, [helper.id]);

  useEffect(() => {
    void loadAvailability();
  }, [loadAvailability]);

  useEffect(() => {
    const announcement =
      step === 'slot'
        ? `Choose a time and duration with ${helper.name}`
        : step === 'confirm'
          ? 'Review booking details and meeting location'
          : 'Booking saved. Reservation requested.';
    AccessibilityInfo.announceForAccessibility(announcement);
  }, [helper.name, step]);

  const availableDays = useMemo<AvailableDay[]>(() => {
    if (!availabilityData) return [];
    return computeAvailableDays({
      weeklyWindows: availabilityData.weeklyWindows,
      exclusions: availabilityData.exclusions,
      busyIntervals: availabilityData.busyIntervals,
      legacySlots: availabilityData.legacySlots,
      horizonDays: DEFAULT_HORIZON_DAYS,
    });
  }, [availabilityData]);

  const activeDay = useMemo(
    () => availableDays.find((day) => day.dateKey === selectedDateKey) ?? availableDays[0] ?? null,
    [availableDays, selectedDateKey],
  );
  const activeDateKey = activeDay?.dateKey ?? null;

  const selectedStartOption = useMemo<StartTimeOption | null>(() => {
    if (!activeDay || selectedStartMinute === null) return null;
    return activeDay.startOptions.find((opt) => opt.startMinute === selectedStartMinute) ?? null;
  }, [activeDay, selectedStartMinute]);

  // Keep selectedDurationMinutes valid when switching start times.
  useEffect(() => {
    if (!selectedStartOption) return;
    if (!selectedStartOption.availableDurations.includes(selectedDurationMinutes)) {
      const nextDuration = selectedStartOption.availableDurations.includes(60)
        ? 60
        : selectedStartOption.availableDurations[selectedStartOption.availableDurations.length - 1] ?? 30;
      setSelectedDurationMinutes(nextDuration);
    }
  }, [selectedStartOption, selectedDurationMinutes]);

  const selectedRange = useMemo(() => {
    if (!activeDateKey || !selectedStartOption) return null;
    return buildIsoRangeForKstSelection(
      activeDateKey,
      selectedStartOption.startMinute,
      selectedDurationMinutes,
    );
  }, [activeDateKey, selectedStartOption, selectedDurationMinutes]);

  const totalPriceKrw = useMemo(
    () => calculateBookingPriceKrw(hourlyRateKrw, selectedDurationMinutes),
    [hourlyRateKrw, selectedDurationMinutes],
  );
  const approxTotalPrice = formatApproxHomeCurrency(totalPriceKrw, currency);
  const approxHourlyRate = formatApproxHomeCurrency(hourlyRateKrw, currency);

  const { markedDates, availableDateKeys } = useMemo(() => {
    const nextMarked: MarkedDates = {};
    const nextKeys = new Set<string>();
    for (const day of availableDays) {
      const isSelected = day.dateKey === activeDateKey;
      nextKeys.add(day.dateKey);
      nextMarked[day.dateKey] = {
        disabled: false,
        disableTouchEvent: false,
        marked: true,
        dotColor: isSelected ? colors.white : colors.blue,
        selected: isSelected,
        selectedColor: colors.blue,
        selectedTextColor: colors.white,
      };
    }

    const todayKey = kstDateKeyFromDate(new Date());
    if (!nextKeys.has(todayKey)) {
      nextMarked[todayKey] = { disabled: true, disableTouchEvent: true };
    }

    return { markedDates: nextMarked, availableDateKeys: nextKeys };
  }, [activeDateKey, availableDays]);

  const activeDateChip = useMemo(() => {
    if (!activeDateKey) return null;
    return formatKstDateChip(new Date(kstDateKeyToUtcMs(activeDateKey, 540)).toISOString());
  }, [activeDateKey]);

  const handleSelectDate = (dateKey: string) => {
    if (dateKey === selectedDateKey) return;
    void Haptics.selectionAsync();
    setSelectedDateKey(dateKey);
    setTimePickerHint(null);
    const nextDay = availableDays.find((day) => day.dateKey === dateKey);
    const firstOption = nextDay?.startOptions[0] ?? null;
    setSelectedStartMinute(firstOption?.startMinute ?? null);
    if (firstOption) {
      setSelectedDurationMinutes(
        firstOption.availableDurations.includes(60)
          ? 60
          : firstOption.availableDurations[0] ?? 30,
      );
    }
  };

  const handleSelectStartOption = (option: StartTimeOption) => {
    if (option.startMinute !== selectedStartMinute) {
      void Haptics.selectionAsync();
    }
    setSelectedStartMinute(option.startMinute);
    setTimePickerHint(null);
  };

  const handleSelectDuration = (minutes: number) => {
    if (minutes !== selectedDurationMinutes) {
      void Haptics.selectionAsync();
      setSelectedDurationMinutes(minutes);
    }
  };

  const applyPickedTimeDate = (pickedDate: Date) => {
    if (!activeDay || activeDay.startOptions.length === 0) return;
    const pickedMinutes = localPickerDateToMinutes(pickedDate);
    const { exact, nearest } = findMatchingOrNearestStartOption(
      activeDay.startOptions,
      pickedMinutes,
    );
    if (exact) {
      setSelectedStartMinute(exact.startMinute);
      setTimePickerHint(null);
    } else if (nearest) {
      setSelectedStartMinute(nearest.startMinute);
      setTimePickerHint(`Snapped to nearest open time (${nearest.label} KST).`);
    }
  };

  const openNativeTimePicker = () => {
    if (!activeDay || activeDay.startOptions.length === 0) return;
    void Haptics.selectionAsync();
    const initialMinutes = selectedStartMinute ?? activeDay.startOptions[0].startMinute;
    if (Platform.OS === 'web') {
      const currentIdx = activeDay.startOptions.findIndex(
        (opt) => opt.startMinute === initialMinutes,
      );
      const nextIdx = (currentIdx + 1) % activeDay.startOptions.length;
      handleSelectStartOption(activeDay.startOptions[nextIdx]);
      return;
    }
    setIosPickerDraft(minutesToLocalPickerDate(initialMinutes));
    setTimePickerOpen(true);
  };

  const handleNativePickerChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setTimePickerOpen(false);
      if (event.type === 'set' && selectedDate) {
        applyPickedTimeDate(selectedDate);
      }
      return;
    }
    if (selectedDate) {
      setIosPickerDraft(selectedDate);
    }
  };

  const handleConfirmIosPicker = () => {
    applyPickedTimeDate(iosPickerDraft);
    setTimePickerOpen(false);
  };

  const handleSelectMode = (mode: MeetingMode) => {
    if (mode !== meetingMode) {
      void Haptics.selectionAsync();
      setMeetingMode(mode);
      if (mode !== 'in_person') {
        setMeetingLocationError(null);
      }
    }
  };

  const handleContinue = () => {
    if (!selectedStartOption || !selectedRange) return;
    setSubmitError(null);
    setMeetingLocationError(null);
    setStep('confirm');
  };

  const runAddressSearch = useCallback(async (queryText: string) => {
    const trimmed = queryText.trim();
    addressAbortRef.current?.abort();
    const controller = new AbortController();
    addressAbortRef.current = controller;
    setSearchingAddress(true);
    try {
      const results = await searchKoreaAddresses(trimmed, { signal: controller.signal });
      if (!mountedRef.current || controller.signal.aborted) return;
      setAddressSuggestions(results);
      setAddressSearched(true);
    } catch {
      if (!mountedRef.current || controller.signal.aborted) return;
      setAddressSuggestions([]);
      setAddressSearched(true);
    } finally {
      if (mountedRef.current && !controller.signal.aborted) {
        setSearchingAddress(false);
      }
    }
  }, []);

  const handleSelectAddressSuggestion = (suggestion: KoreaAddressSuggestion) => {
    void Haptics.selectionAsync();
    const chosen = suggestion.fullAddress.trim() || suggestion.publicAreaLabel;
    setMeetingLocation(chosen);
    setAddressQuery(chosen);
    setAddressSuggestions([]);
    setAddressSearched(false);
    setMeetingLocationError(null);
    Keyboard.dismiss();
  };

  const handleSubmitBooking = async () => {
    if (!selectedStartOption || !selectedRange || submitting) return;
    const trimmedLocation = meetingLocation.trim();
    if (meetingMode === 'in_person' && !trimmedLocation) {
      setMeetingLocationError(
        'Please search or enter a proposed meeting address for your in-person session.',
      );
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      meetingLocationInputRef.current?.focus();
      return;
    }
    setMeetingLocationError(null);
    if (!session || session.isAnonymous || session.signal.aborted) {
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const created = await createBooking(
        {
          helperId: helper.id,
          serviceId: offering.serviceId,
          helperServiceId: offering.id,
          slotId: selectedStartOption.legacySlotId,
          startsAt: selectedRange.startsAt,
          endsAt: selectedRange.endsAt,
          durationMinutes: selectedDurationMinutes,
          priceKrw: totalPriceKrw,
          meetingMode,
          meetingLocation: meetingMode === 'in_person' ? trimmedLocation : undefined,
        },
        session,
      );
      if (!mountedRef.current || session.signal.aborted) return;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onBookingCreated(created);
      setConfirmedBooking(created);
      setStep('confirmed');
      if (!session.isAnonymous && session.email?.trim()) {
        setEmailConfirmation('sending');
        void sendBookingConfirmationEmail(created.id, session).then((result) => {
          if (mountedRef.current && !session.signal.aborted) {
            setEmailConfirmation(result);
          }
        });
      }
    } catch (error) {
      if (!mountedRef.current || session.signal.aborted) return;
      const message =
        error instanceof Error ? error.message : 'Could not save your booking. Please try again.';
      setSubmitError(message);
    } finally {
      if (mountedRef.current) {
        setSubmitting(false);
      }
    }
  };

  const submitBookingRef = useRef(handleSubmitBooking);
  submitBookingRef.current = handleSubmitBooking;

  useEffect(() => {
    if (
      resumeSubmitToken > handledResumeTokenRef.current &&
      session &&
      !session.isAnonymous &&
      !session.signal.aborted &&
      step === 'confirm'
    ) {
      handledResumeTokenRef.current = resumeSubmitToken;
      void submitBookingRef.current();
    }
  }, [resumeSubmitToken, session, step]);

  const handlePickAnotherTime = () => {
    setSubmitError(null);
    setMeetingLocationError(null);
    setSelectedStartMinute(null);
    setStep('slot');
    void loadAvailability();
  };

  const mapLat = helper.publicAreaLat ?? DEFAULT_BUSAN_LAT;
  const mapLng = helper.publicAreaLng ?? DEFAULT_BUSAN_LNG;
  const mapAreaLabel = helper.publicAreaLabel || `${helper.area}, ${helper.city}`;

  if (step === 'confirmed' && confirmedBooking) {
    const approxConfirmedPrice = formatApproxHomeCurrency(
      confirmedBooking.quotedPriceKrw,
      currency,
    );
    return (
      <View style={styles.screen} accessibilityViewIsModal>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.confirmedContent,
            {
              paddingTop: insets.top + 24,
              paddingBottom: bottomInset + 160,
            },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroBlock}>
            <View style={styles.heroIconCircle}>
              <CheckCircle2 size={32} color="#3C8768" strokeWidth={2} />
            </View>
            <Text style={styles.heroEyebrow}>BOOKING SAVED</Text>
            <Text style={styles.heroTitle}>Reservation requested</Text>
            <Text style={styles.heroSubtitle}>
              {bankSettingsState !== 'loading' && bankSettingsState.status === 'ready'
                ? 'Your booking is saved. Send the bank transfer below so K-Assist can verify your payment.'
                : 'Your booking is saved. Our team will follow up once bank transfer instructions are available.'}
            </Text>
            {session && !session.isAnonymous && session.email?.trim() && emailConfirmation !== 'idle' ? (
              <View
                testID="booking-email-confirmation-notice"
                style={[
                  styles.emailNotice,
                  emailConfirmation !== 'sending' && emailConfirmation.status === 'sent'
                    ? styles.emailNoticeSent
                    : styles.emailNoticeInfo,
                ]}
              >
                {emailConfirmation !== 'sending' && emailConfirmation.status === 'sent' ? (
                  <MailCheck size={15} color="#3C8768" strokeWidth={2} />
                ) : (
                  <Mail size={15} color={colors.blue} strokeWidth={2} />
                )}
                <Text
                  style={[
                    styles.emailNoticeText,
                    emailConfirmation !== 'sending' && emailConfirmation.status === 'sent'
                      ? styles.emailNoticeTextSent
                      : styles.emailNoticeTextInfo,
                  ]}
                >
                  {emailConfirmation === 'sending'
                    ? `Sending confirmation to ${session.email}…`
                    : emailConfirmation.status === 'sent'
                      ? `Confirmation email sent to ${emailConfirmation.email}`
                      : `Saved to ${emailConfirmation.email ?? session.email} · Email confirmation unavailable right now`}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.refLabel}>Booking reference</Text>
            <Text style={styles.refCode} selectable>
              {confirmedBooking.referenceCode}
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardHeading}>Booking summary</Text>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Service</Text>
              <Text style={styles.detailValue}>{confirmedBooking.service.name}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Assistant</Text>
              <Text style={styles.detailValue}>
                {helper.name} · {mapAreaLabel}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Date</Text>
              <Text style={styles.detailValue}>
                {formatKstFullDate(confirmedBooking.scheduledStart)}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Time & duration</Text>
              <Text style={styles.detailValue}>
                {formatKstTimeRange(
                  confirmedBooking.scheduledStart,
                  confirmedBooking.scheduledEnd,
                )}{' '}
                ({formatDuration(confirmedBooking.durationMinutes)})
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Hourly rate</Text>
              <Text style={styles.detailValue}>
                {formatKrw(confirmedBooking.hourlyRateKrw)} / hr
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Meeting mode</Text>
              <Text style={styles.detailValue}>
                {formatMeetingMode(confirmedBooking.meetingMode)}
              </Text>
            </View>
            {confirmedBooking.meetingMode === 'in_person' ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Meeting address</Text>
                <Text style={styles.detailValue}>
                  {confirmedBooking.meetingLocation?.trim() || meetingLocation.trim()}
                </Text>
              </View>
            ) : null}
            <View style={[styles.detailRow, styles.detailRowLast]}>
              <Text style={styles.detailLabel}>Total amount</Text>
              <View style={styles.priceStackRight}>
                <Text style={styles.detailValueStrong}>
                  {formatKrw(confirmedBooking.quotedPriceKrw)}
                </Text>
                {approxConfirmedPrice ? (
                  <Text style={styles.detailApprox}>{approxConfirmedPrice}</Text>
                ) : null}
              </View>
            </View>
          </View>

          <View style={styles.card} testID="booking-confirmed-bank-card">
            <View style={styles.bankHeaderRow}>
              <View style={styles.bankIconWrap}>
                <Landmark size={18} color={colors.blue} strokeWidth={1.8} />
              </View>
              <Text style={styles.cardHeadingInline}>K-Assist bank transfer instructions</Text>
            </View>
            {bankSettingsState === 'loading' ? (
              <View style={styles.detailRow}>
                <ActivityIndicator size="small" color={colors.blue} />
                <Text style={styles.detailLabel}>Loading verified bank transfer details…</Text>
              </View>
            ) : bankSettingsState.status === 'ready' ? (
              <>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Bank</Text>
                  <Text style={styles.detailValue}>{bankSettingsState.settings.bankName}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Account number</Text>
                  <Text style={styles.detailValue} selectable>
                    {bankSettingsState.settings.accountNumber}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Account holder</Text>
                  <Text style={styles.detailValue}>{bankSettingsState.settings.accountHolder}</Text>
                </View>
                <View style={[styles.detailRow, styles.detailRowLast]}>
                  <Text style={styles.detailLabel}>Exact amount</Text>
                  <View style={styles.priceStackRight}>
                    <Text style={styles.detailValueStrong}>
                      {formatKrw(confirmedBooking.quotedPriceKrw)}
                    </Text>
                    {approxConfirmedPrice ? (
                      <Text style={styles.detailApprox}>{approxConfirmedPrice}</Text>
                    ) : null}
                  </View>
                </View>
                <View style={styles.memoHighlight}>
                  <Text style={styles.memoLabel}>Transfer memo</Text>
                  <Text style={styles.memoCode} selectable>
                    {confirmedBooking.referenceCode}
                  </Text>
                  <Text style={styles.memoHint}>
                    {bankSettingsState.settings.note}
                  </Text>
                </View>
              </>
            ) : (
              <View style={{ gap: 8 }}>
                <Text style={styles.transferMemo}>
                  {bankSettingsState.reason === 'load_failed'
                    ? 'Could not load K-Assist bank transfer details right now. Your booking is saved — check My Bookings or retry below.'
                    : 'Bank transfer details are currently unavailable while payment setup is being finalized. Your booking is saved under reference ' +
                      confirmedBooking.referenceCode +
                      ' and our team will share payment instructions shortly.'}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Retry loading bank details"
                  onPress={() => void loadBankSettings()}
                  style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
                >
                  <RefreshCw size={14} color={colors.blue} strokeWidth={2} />
                  <Text style={styles.retryButtonText}>Check transfer details again</Text>
                </Pressable>
              </View>
            )}
          </View>
        </ScrollView>

        <LiquidGlassGroup
          pointerEvents="box-none"
          spacing={8}
          style={[styles.bottomStack, { bottom: bottomInset }]}
        >
          <LiquidGlassSurface
            glassEffectStyle="regular"
            isInteractive
            tintColor="#2E6FF229"
            style={styles.confirmedAction}
            fallbackStyle={styles.confirmedPrimaryFallback}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View My bookings"
              onPress={onViewBookings}
              style={({ pressed }) => [styles.confirmedButton, pressed && styles.pressed]}
            >
              <Text style={[styles.secondaryButtonText, styles.confirmedPrimaryText]}>
                View My bookings
              </Text>
            </Pressable>
          </LiquidGlassSurface>
          <LiquidGlassSurface
            glassEffectStyle="regular"
            isInteractive
            style={styles.confirmedAction}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to services"
              onPress={onDoneToServices}
              style={({ pressed }) => [styles.confirmedButton, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryButtonText}>Back to services</Text>
            </Pressable>
          </LiquidGlassSurface>
        </LiquidGlassGroup>
      </View>
    );
  }

  if (step === 'confirm' && selectedStartOption && selectedRange) {
    const date = formatKstFullDate(selectedRange.startsAt);
    const time = formatKstTimeRange(selectedRange.startsAt, selectedRange.endsAt);
    const location = meetingLocation.trim();
    const modeLabel = formatMeetingMode(meetingMode).toLowerCase();
    const meeting =
      meetingMode === 'in_person'
        ? location
          ? `in person at ${location}`
          : 'in person'
        : `online (${modeLabel})`;
    const proposalMessage = `Hi ${helperFirstName} — I'd like to book ${offering.serviceName} for ${formatDuration(selectedDurationMinutes)} on ${date} (${time}), ${meeting}.`;

    return (
      <View style={styles.screen} accessibilityViewIsModal>
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to time selection"
            onPress={() => {
              setSubmitError(null);
              setMeetingLocationError(null);
              setStep('slot');
            }}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <ArrowLeft size={20} color={colors.navy} />
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1}>
            Confirm booking
          </Text>
          <View style={styles.stepPill}>
            <Text style={styles.stepPillText}>Step 2 of 2</Text>
          </View>
        </View>

        <ListingContext
          helper={helper}
          offering={offering}
          hourlyRateKrw={hourlyRateKrw}
          durationMinutes={selectedDurationMinutes}
          totalPriceKrw={totalPriceKrw}
          approxTotalPrice={approxTotalPrice}
          schedule={{ date, time, mode: meetingMode }}
        />

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.flex}>
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 116 }]}
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {submitError ? (
                <View style={styles.errorBanner} accessibilityRole="alert">
                  <View style={styles.errorBannerTop}>
                    <AlertCircle size={18} color="#B91C1C" strokeWidth={2} />
                    <Text style={styles.errorBannerText}>{submitError}</Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Pick another time"
                    onPress={handlePickAnotherTime}
                    style={({ pressed }) => [styles.errorActionButton, pressed && styles.pressed]}
                  >
                    <Text style={styles.errorActionText}>Pick another time</Text>
                  </Pressable>
                </View>
              ) : null}

              {meetingMode === 'in_person' ? (
                <View style={[styles.card, styles.fieldCard]}>
                  <View style={styles.areaPreviewBlock}>
                    <Text style={styles.cardHeading}>Assistant operating area</Text>
                    <OperatingAreaMap
                      lat={mapLat}
                      lng={mapLng}
                      radiusKm={helper.operatingRadiusKm}
                      label={mapAreaLabel}
                      height={164}
                      privacyCaption="Approximate operating area. Exact home address is never shown."
                      testID="booking-operating-area-map"
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <View style={styles.inputHeaderRow}>
                      <Text style={styles.inputLabel}>Meeting address</Text>
                      <View style={styles.requiredBadge}>
                        <Text style={styles.requiredBadgeText}>Required</Text>
                      </View>
                    </View>
                    <Text style={styles.addressHelperText}>
                      Search a station, landmark, or Korean address inside {helperFirstName}’s
                      operating zone, or enter your exact meeting spot below.
                    </Text>

                    <View style={styles.addressSearchRow}>
                      <TextInput
                        ref={meetingLocationInputRef}
                        testID="booking-meeting-spot-input"
                        value={meetingLocation}
                        onChangeText={(text) => {
                          setMeetingLocation(text);
                          setAddressQuery(text);
                          if (meetingLocationError && text.trim()) {
                            setMeetingLocationError(null);
                          }
                          if (!text.trim()) {
                            setAddressSuggestions([]);
                            setAddressSearched(false);
                          }
                        }}
                        placeholder={`Search Korean address near ${mapAreaLabel}`}
                        placeholderTextColor="#94A3B8"
                        accessibilityLabel="Meeting address"
                        returnKeyType="search"
                        onSubmitEditing={() => void runAddressSearch(meetingLocation)}
                        style={[
                          styles.textInput,
                          styles.addressSearchInput,
                          meetingLocationError ? styles.textInputError : null,
                        ]}
                      />
                      <Pressable
                        testID="booking-address-search-button"
                        accessibilityRole="button"
                        accessibilityLabel="Search Korean address"
                        onPress={() => void runAddressSearch(addressQuery || meetingLocation)}
                        style={({ pressed }) => [
                          styles.searchAddressBtn,
                          pressed && styles.pressed,
                        ]}
                      >
                        {searchingAddress ? (
                          <ActivityIndicator size="small" color={colors.white} />
                        ) : (
                          <Search size={16} color={colors.white} strokeWidth={2.2} />
                        )}
                      </Pressable>
                    </View>

                    {addressSuggestions.length > 0 ? (
                      <View style={styles.addressResultsList} testID="booking-address-results">
                        {addressSuggestions.map((item) => {
                          const selected =
                            location.toLowerCase() === item.fullAddress.trim().toLowerCase();
                          return (
                            <Pressable
                              key={item.id}
                              accessibilityRole="button"
                              onPress={() => handleSelectAddressSuggestion(item)}
                              style={({ pressed }) => [
                                styles.addressResultItem,
                                selected && styles.addressResultItemSelected,
                                pressed && styles.pressed,
                              ]}
                            >
                              <MapPin
                                size={14}
                                color={selected ? colors.white : colors.blue}
                                strokeWidth={2}
                              />
                              <View style={styles.addressResultCopy}>
                                <Text
                                  style={[
                                    styles.addressResultPrimary,
                                    selected && styles.addressResultTextSelected,
                                  ]}
                                  numberOfLines={2}
                                >
                                  {item.fullAddress}
                                </Text>
                                <Text
                                  style={[
                                    styles.addressResultMeta,
                                    selected && styles.addressResultMetaSelected,
                                  ]}
                                  numberOfLines={1}
                                >
                                  {item.publicAreaLabel}
                                  {item.source === 'preset' ? ' · District fallback' : ' · OpenStreetMap'}
                                </Text>
                              </View>
                              {selected ? <Check size={15} color={colors.white} /> : null}
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : addressSearched && !searchingAddress ? (
                      <Text style={styles.addressEmptyHint}>
                        No geocoder match found. Your typed meeting spot will be sent to{' '}
                        {helperFirstName} directly.
                      </Text>
                    ) : null}

                    {meetingLocationError ? (
                      <Text style={styles.inputErrorText} accessibilityRole="alert">
                        {meetingLocationError}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ) : null}

              <View style={styles.card}>
                <Text style={styles.cardHeading}>Price summary</Text>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Hourly rate</Text>
                  <View style={styles.priceStackRight}>
                    <Text style={styles.detailValue}>{formatKrw(hourlyRateKrw)} / hr</Text>
                    {approxHourlyRate ? (
                      <Text style={styles.detailApprox}>{approxHourlyRate} / hr</Text>
                    ) : null}
                  </View>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Selected duration</Text>
                  <Text style={styles.detailValue}>
                    {formatDuration(selectedDurationMinutes)}
                  </Text>
                </View>
                <View style={[styles.detailRow, styles.detailRowLast]}>
                  <Text style={styles.detailLabel}>Estimated total</Text>
                  <View style={styles.priceStackRight}>
                    <Text style={styles.detailValueStrong}>{formatKrw(totalPriceKrw)}</Text>
                    {approxTotalPrice ? (
                      <Text style={styles.detailApprox}>{approxTotalPrice}</Text>
                    ) : null}
                  </View>
                </View>
              </View>

              <View style={styles.proposalCard} testID="booking-proposal-preview">
                <View style={styles.proposalHeader}>
                  <MessageCircle size={17} color={colors.blue} />
                  <Text style={styles.cardHeadingInline}>Message to {helperFirstName}</Text>
                </View>
                <View style={styles.proposalBubble}>
                  <Text style={styles.proposalText}>{proposalMessage}</Text>
                </View>
              </View>

              <View style={styles.card}>
                <View style={styles.bankHeaderRow}>
                  <View style={styles.bankIconWrap}>
                    <Landmark size={18} color={colors.blue} strokeWidth={1.8} />
                  </View>
                  <Text style={styles.cardHeadingInline}>Bank transfer (K-Assist)</Text>
                </View>
                {bankSettingsState === 'loading' ? (
                  <Text style={styles.transferMemo}>Loading verified bank transfer details…</Text>
                ) : bankSettingsState.status === 'ready' ? (
                  <>
                    <Text style={styles.transferAccount} selectable>
                      {bankSettingsState.settings.bankName} · {bankSettingsState.settings.accountNumber}
                    </Text>
                    <Text style={styles.transferHolder}>{bankSettingsState.settings.accountHolder}</Text>
                    <Text style={styles.transferMemo}>
                      After requesting, transfer{' '}
                      <Text style={styles.transferMemoCode}>{formatKrw(totalPriceKrw)}</Text> using
                      your booking reference code as the memo.
                    </Text>
                  </>
                ) : (
                  <View style={{ gap: 8 }}>
                    <Text style={styles.transferMemo}>
                      {bankSettingsState.reason === 'load_failed'
                        ? 'Bank transfer details could not be loaded right now. You can still reserve your time — transfer details will be available in My Bookings once loaded.'
                        : 'Manual bank transfer details are currently unavailable while payment setup is being finalized. You can still request this booking now.'}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Retry loading bank details"
                      onPress={() => void loadBankSettings()}
                      style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
                    >
                      <RefreshCw size={14} color={colors.blue} strokeWidth={2} />
                      <Text style={styles.retryButtonText}>Retry</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            </ScrollView>

            <LiquidGlassSurface
              glassEffectStyle="regular"
              isInteractive
              style={[styles.bottomBar, { bottom: bottomInset }]}
            >
              <View style={styles.bottomLeft}>
                <Text style={styles.bottomPrice} numberOfLines={1}>
                  {formatKrw(totalPriceKrw)}
                  {approxTotalPrice ? (
                    <Text style={styles.bottomPriceApprox}> {approxTotalPrice}</Text>
                  ) : null}
                </Text>
                <Text style={styles.bottomSubtext} numberOfLines={1}>
                  {formatDuration(selectedDurationMinutes)} · Bank transfer
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={submitting ? 'Saving booking' : 'Confirm and reserve'}
                accessibilityState={{ disabled: submitting, busy: submitting }}
                disabled={submitting}
                onPress={() => void handleSubmitBooking()}
                style={({ pressed }) => [
                  styles.primaryButton,
                  submitting && styles.buttonDisabled,
                  pressed && !submitting && styles.pressed,
                ]}
              >
                {submitting ? (
                  <>
                    <ActivityIndicator size="small" color={colors.white} />
                    <Text style={styles.primaryButtonText}>Saving...</Text>
                  </>
                ) : (
                  <Text style={styles.primaryButtonText}>Confirm & reserve</Text>
                )}
              </Pressable>
            </LiquidGlassSurface>
          </View>
        </KeyboardAvoidingView>
      </View>
    );
  }

  return (
    <View style={styles.screen} accessibilityViewIsModal>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to profile"
          onPress={onBackToProfile}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <ArrowLeft size={20} color={colors.navy} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          Choose a time
        </Text>
        <View style={styles.stepPill}>
          <Text style={styles.stepPillText}>Step 1 of 2</Text>
        </View>
      </View>

      <ListingContext
        helper={helper}
        offering={offering}
        hourlyRateKrw={hourlyRateKrw}
        durationMinutes={selectedDurationMinutes}
        totalPriceKrw={totalPriceKrw}
        approxTotalPrice={approxTotalPrice}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: bottomInset + 116 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {loadingAvailability ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="small" color={colors.blue} />
            <Text style={styles.stateTitle}>Loading available times...</Text>
          </View>
        ) : availabilityError ? (
          <View style={styles.stateCard}>
            <AlertCircle size={22} color="#B91C1C" strokeWidth={1.8} />
            <Text style={styles.stateTitle}>Couldn’t load times</Text>
            <Text style={styles.stateCopy}>{availabilityError}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Try again"
              onPress={() => void loadAvailability()}
              style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
            >
              <RefreshCw size={14} color={colors.blue} strokeWidth={2} />
              <Text style={styles.retryButtonText}>Try again</Text>
            </Pressable>
          </View>
        ) : !activeDay ? (
          <View style={styles.compactEmptyCard} testID="booking-empty-availability">
            <CalendarDays size={22} color={colors.blue} strokeWidth={1.8} />
            <Text style={styles.stateTitle}>No open times available</Text>
            <Text style={styles.stateCopy}>
              {helperFirstName} has no open windows in the next 3 weeks. Refresh or choose another
              assistant.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Refresh times"
              onPress={() => void loadAvailability()}
              style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
            >
              <RefreshCw size={14} color={colors.blue} strokeWidth={2} />
              <Text style={styles.retryButtonText}>Refresh times</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeadingRow}>
                <Text style={styles.sectionTitle}>Select a date</Text>
                <Text style={styles.captionText}>KST (Korea)</Text>
              </View>
              <Calendar
                testID="booking-date-calendar"
                style={styles.calendarCard}
                theme={calendarTheme}
                current={activeDay.dateKey}
                minDate={availableDays[0]?.dateKey}
                maxDate={availableDays[availableDays.length - 1]?.dateKey}
                markedDates={markedDates}
                disabledByDefault
                disableAllTouchEventsForDisabledDays
                hideExtraDays
                enableSwipeMonths
                onDayPress={(day) => {
                  if (availableDateKeys.has(day.dateString)) handleSelectDate(day.dateString);
                }}
                renderArrow={(direction) =>
                  direction === 'left' ? (
                    <ChevronLeft size={18} color={colors.navy} />
                  ) : (
                    <ChevronRight size={18} color={colors.navy} />
                  )
                }
              />
            </View>

            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeadingRow}>
                <Text style={styles.sectionTitle}>Start time</Text>
                <Pressable
                  testID="booking-time-picker"
                  accessibilityRole="button"
                  accessibilityLabel="Open time wheel picker"
                  onPress={openNativeTimePicker}
                  style={({ pressed }) => [styles.timeWheelButton, pressed && styles.pressed]}
                >
                  <Clock size={13} color={colors.blue} strokeWidth={2} />
                  <Text style={styles.timeWheelButtonText}>
                    {selectedStartOption ? `${selectedStartOption.label} KST` : 'Pick time'}
                  </Text>
                </Pressable>
              </View>

              {activeDay.startOptions.length === 0 ? (
                <View style={styles.compactEmptyCard}>
                  <Text style={styles.stateCopy}>
                    No open times on this date. Choose another highlighted day above.
                  </Text>
                </View>
              ) : (
                <>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.pillScrollRow}
                  >
                    {activeDay.startOptions.map((option, index) => {
                      const active = selectedStartMinute === option.startMinute;
                      return (
                        <Pressable
                          key={option.startsAt}
                          testID={`booking-slot-${index}`}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: active }}
                          accessibilityLabel={`Start at ${option.label} KST`}
                          onPress={() => handleSelectStartOption(option)}
                          style={({ pressed }) => [
                            styles.timeChip,
                            active && styles.timeChipActive,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Text
                            style={[styles.timeChipText, active && styles.timeChipTextActive]}
                          >
                            {option.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                  {timePickerHint ? (
                    <Text style={styles.pickerHintText}>{timePickerHint}</Text>
                  ) : null}
                </>
              )}
            </View>

            {selectedStartOption ? (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeadingRow}>
                  <Text style={styles.sectionTitle}>Duration</Text>
                  <Text style={styles.captionText}>
                    {formatKrw(hourlyRateKrw)}/hr · {formatKrw(totalPriceKrw)} total
                  </Text>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.pillScrollRow}
                >
                  {selectedStartOption.availableDurations.map((duration) => {
                    const active = selectedDurationMinutes === duration;
                    const durPrice = calculateBookingPriceKrw(hourlyRateKrw, duration);
                    return (
                      <Pressable
                        key={duration}
                        testID={`booking-duration-${duration}`}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: active }}
                        accessibilityLabel={`${formatDuration(duration)}, ${formatKrw(durPrice)}`}
                        onPress={() => handleSelectDuration(duration)}
                        style={({ pressed }) => [
                          styles.durationChip,
                          active && styles.durationChipActive,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text
                          style={[
                            styles.durationChipTitle,
                            active && styles.durationChipTitleActive,
                          ]}
                        >
                          {formatDuration(duration)}
                        </Text>
                        <Text
                          style={[
                            styles.durationChipPrice,
                            active && styles.durationChipPriceActive,
                          ]}
                        >
                          {formatKrw(durPrice)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}

            <View style={[styles.sectionBlock, styles.howToMeetBlock]}>
              <View style={styles.sectionHeadingRow}>
                <Text style={styles.sectionTitle}>How to meet</Text>
              </View>
              <View style={styles.modeRow}>
                {availableModes.map((mode) => {
                  const active = meetingMode === mode;
                  const label = formatMeetingMode(mode);
                  return (
                    <Pressable
                      key={mode}
                      testID={`booking-mode-${mode}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`Meet ${label}`}
                      onPress={() => handleSelectMode(mode)}
                      style={({ pressed }) => [
                        styles.modePill,
                        active && styles.modePillActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.modePillText, active && styles.modePillTextActive]}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </>
        )}
      </ScrollView>

      <LiquidGlassSurface
        glassEffectStyle="regular"
        isInteractive
        style={[styles.bottomBar, { bottom: bottomInset }]}
      >
        <View style={styles.bottomLeft}>
          <Text
            style={selectedRange ? styles.bottomPreview : styles.bottomPrompt}
            numberOfLines={1}
          >
            {selectedRange && activeDateChip
              ? `${activeDateChip.label} · ${formatKstTimeShort(
                  selectedRange.startsAt,
                  selectedRange.endsAt,
                )} (${formatDuration(selectedDurationMinutes)})`
              : 'Pick a start time'}
          </Text>
          <Text style={styles.bottomPrice} numberOfLines={1}>
            {formatKrw(totalPriceKrw)}
            {approxTotalPrice ? (
              <Text style={styles.bottomPriceApprox}> {approxTotalPrice}</Text>
            ) : null}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continue"
          accessibilityState={{ disabled: !selectedRange }}
          disabled={!selectedRange}
          onPress={handleContinue}
          style={({ pressed }) => [
            styles.primaryButton,
            !selectedRange && styles.buttonDisabled,
            pressed && !!selectedRange && styles.pressed,
          ]}
        >
          <Text style={styles.primaryButtonText}>Continue</Text>
        </Pressable>
      </LiquidGlassSurface>

      {timePickerOpen && Platform.OS === 'android' ? (
        <DateTimePicker
          value={iosPickerDraft}
          mode="time"
          is24Hour
          minuteInterval={30}
          onChange={handleNativePickerChange}
        />
      ) : null}

      {timePickerOpen && Platform.OS === 'ios' ? (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={() => setTimePickerOpen(false)}
        >
          <View style={styles.iosModalBackdrop}>
            <View style={styles.iosModalSheet}>
              <View style={styles.iosModalHeader}>
                <Pressable
                  onPress={() => setTimePickerOpen(false)}
                  style={styles.iosHeaderBtn}
                >
                  <Text style={styles.iosCancelText}>Cancel</Text>
                </Pressable>
                <Text style={styles.iosModalTitle}>Start time (KST)</Text>
                <Pressable onPress={handleConfirmIosPicker} style={styles.iosHeaderBtn}>
                  <Text style={styles.iosDoneText}>Done</Text>
                </Pressable>
              </View>
              <DateTimePicker
                value={iosPickerDraft}
                mode="time"
                display="spinner"
                is24Hour
                minuteInterval={30}
                themeVariant="light"
                onChange={handleNativePickerChange}
                style={styles.iosPicker}
              />
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.cream,
    zIndex: 30,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 12,
    backgroundColor: colors.cream,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    color: colors.navy,
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.3,
  },
  stepPill: {
    backgroundColor: colors.pale,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  stepPillText: {
    color: colors.blue,
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 14,
    gap: 18,
  },
  pinnedContext: {
    paddingHorizontal: 20,
    paddingTop: 10,
    backgroundColor: colors.cream,
  },
  summaryCard: {
    gap: 10,
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  summaryThumb: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  summaryBody: {
    flex: 1,
    gap: 2,
  },
  summaryService: {
    color: colors.navy,
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 15,
    lineHeight: 19,
  },
  summaryMeta: {
    color: colors.muted,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    lineHeight: 16,
  },
  areaLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  areaText: {
    flexShrink: 1,
    color: colors.blue,
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    lineHeight: 15,
  },
  summaryPrice: {
    flexShrink: 1,
    alignItems: 'flex-end',
  },
  summaryAmount: {
    color: colors.navy,
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 15,
  },
  scheduleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 10,
  },
  scheduleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: 5,
    borderRadius: 8,
    backgroundColor: colors.pale,
    paddingHorizontal: 7,
    paddingVertical: 5,
  },
  scheduleText: {
    flexShrink: 1,
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    lineHeight: 15,
  },
  stateCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  compactEmptyCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    padding: 18,
    alignItems: 'center',
    gap: 8,
  },
  stateTitle: {
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    textAlign: 'center',
  },
  stateCopy: {
    color: colors.muted,
    fontFamily: 'Manrope_400Regular',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.pale,
  },
  retryButtonText: {
    color: colors.blue,
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
  },
  sectionBlock: {
    gap: 10,
  },
  howToMeetBlock: {
    paddingBottom: 12,
  },
  sectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sectionTitle: {
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    letterSpacing: -0.2,
  },
  captionText: {
    color: colors.muted,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    flexShrink: 1,
    textAlign: 'right',
  },
  calendarCard: {
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
  },
  timeWheelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.pale,
    borderWidth: 1,
    borderColor: '#D6E0F5',
  },
  timeWheelButtonText: {
    color: colors.blue,
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
  },
  pillScrollRow: {
    gap: 8,
    paddingRight: 4,
  },
  timeChip: {
    minWidth: 68,
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeChipActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  timeChipText: {
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
  },
  timeChipTextActive: {
    color: colors.white,
  },
  pickerHintText: {
    color: colors.blue,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
  },
  durationChip: {
    minWidth: 88,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  durationChipActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  durationChipTitle: {
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
  },
  durationChipTitleActive: {
    color: colors.white,
  },
  durationChipPrice: {
    color: colors.muted,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
  },
  durationChipPriceActive: {
    color: 'rgba(255,255,255,0.88)',
  },
  modeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  modePill: {
    borderRadius: 999,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  modePillActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  modePillText: {
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
  },
  modePillTextActive: {
    color: colors.white,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    padding: 16,
  },
  cardHeading: {
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    marginBottom: 8,
  },
  cardHeadingInline: {
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
  },
  areaPreviewBlock: {
    gap: 6,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF1F6',
  },
  detailRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  detailLabel: {
    color: colors.muted,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 18,
  },
  detailValue: {
    flex: 1,
    textAlign: 'right',
    color: colors.navy,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    lineHeight: 18,
  },
  detailValueStrong: {
    textAlign: 'right',
    color: colors.navy,
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 15,
    lineHeight: 20,
  },
  inputGroup: {
    gap: 8,
  },
  inputHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  inputLabel: {
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
  },
  requiredBadge: {
    backgroundColor: colors.pale,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  requiredBadgeText: {
    color: colors.blue,
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
  },
  addressHelperText: {
    color: colors.muted,
    fontFamily: 'Manrope_400Regular',
    fontSize: 12,
    lineHeight: 17,
  },
  addressSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addressSearchInput: {
    flex: 1,
  },
  searchAddressBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addressResultsList: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
    backgroundColor: colors.cream,
  },
  addressResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    backgroundColor: colors.white,
  },
  addressResultItemSelected: {
    backgroundColor: colors.blue,
  },
  addressResultCopy: {
    flex: 1,
    gap: 2,
  },
  addressResultPrimary: {
    color: colors.navy,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    lineHeight: 17,
  },
  addressResultMeta: {
    color: colors.muted,
    fontFamily: 'Manrope_500Medium',
    fontSize: 11,
  },
  addressResultTextSelected: {
    color: colors.white,
  },
  addressResultMetaSelected: {
    color: 'rgba(255,255,255,0.85)',
  },
  addressEmptyHint: {
    color: colors.muted,
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    lineHeight: 17,
  },
  textInput: {
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    color: colors.navy,
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
  },
  textInputError: {
    borderColor: '#DC2626',
    backgroundColor: '#FEF2F2',
  },
  inputErrorText: {
    color: '#DC2626',
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    lineHeight: 17,
  },
  fieldCard: {
    gap: 16,
  },
  proposalCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 10,
  },
  proposalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  proposalBubble: {
    backgroundColor: colors.pale,
    borderRadius: 16,
    borderTopLeftRadius: 4,
    padding: 12,
    gap: 8,
  },
  proposalText: {
    color: colors.navy,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 20,
  },
  transferAccount: {
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    lineHeight: 18,
  },
  transferHolder: {
    color: colors.muted,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    lineHeight: 18,
  },
  transferMemo: {
    color: colors.muted,
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 8,
  },
  transferMemoCode: {
    color: colors.navy,
    fontFamily: 'Manrope_800ExtraBold',
  },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 14,
    gap: 10,
  },
  errorBannerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  errorBannerText: {
    flex: 1,
    color: '#991B1B',
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    lineHeight: 18,
  },
  errorActionButton: {
    alignSelf: 'flex-start',
    backgroundColor: colors.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  errorActionText: {
    color: '#991B1B',
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
  },
  confirmedContent: {
    paddingHorizontal: 20,
    gap: 16,
  },
  heroBlock: {
    alignItems: 'center',
    paddingBottom: 8,
  },
  heroIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E9F4EF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  heroEyebrow: {
    color: '#3C8768',
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 11,
    letterSpacing: 1.2,
  },
  heroTitle: {
    color: colors.navy,
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.6,
    marginTop: 4,
    textAlign: 'center',
  },
  heroSubtitle: {
    color: colors.muted,
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 6,
  },
  emailNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    maxWidth: '100%',
  },
  emailNoticeInfo: {
    backgroundColor: '#F0F7FF',
    borderColor: '#D6E6FA',
  },
  emailNoticeSent: {
    backgroundColor: '#EEF6F1',
    borderColor: '#CDE5D8',
  },
  emailNoticeText: {
    flexShrink: 1,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    lineHeight: 17,
  },
  emailNoticeTextInfo: {
    color: colors.navy,
  },
  emailNoticeTextSent: {
    color: '#2B684F',
  },
  refLabel: {
    color: colors.muted,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
  },
  refCode: {
    color: colors.navy,
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: 0.8,
    marginTop: 4,
  },
  bankHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  bankIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memoHighlight: {
    marginTop: 12,
    borderRadius: 12,
    backgroundColor: colors.pale,
    padding: 12,
    gap: 4,
  },
  memoLabel: {
    color: colors.blue,
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  memoCode: {
    color: colors.navy,
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 18,
    letterSpacing: 0.6,
  },
  memoHint: {
    color: colors.muted,
    fontFamily: 'Manrope_400Regular',
    fontSize: 12,
    lineHeight: 17,
  },
  bottomBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 8,
    paddingLeft: 14,
  },
  bottomLeft: {
    flex: 1,
    gap: 2,
  },
  bottomPrompt: {
    color: colors.muted,
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
  },
  bottomPreview: {
    color: colors.blue,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
  },
  bottomPrice: {
    color: colors.navy,
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 18,
    lineHeight: 22,
  },
  bottomPriceApprox: {
    color: colors.muted,
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
  },
  priceStackRight: {
    alignItems: 'flex-end',
  },
  detailApprox: {
    color: colors.muted,
    fontFamily: 'Manrope_500Medium',
    fontSize: 11,
    lineHeight: 15,
    marginTop: 1,
  },
  bottomSubtext: {
    color: colors.muted,
    fontFamily: 'Manrope_500Medium',
    fontSize: 11,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    paddingHorizontal: 20,
    borderRadius: 16,
    backgroundColor: colors.blue,
  },
  primaryButtonText: {
    color: colors.white,
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  bottomStack: {
    position: 'absolute',
    left: 16,
    right: 16,
    gap: 8,
  },
  confirmedAction: {
    borderRadius: 24,
  },
  confirmedPrimaryFallback: {
    backgroundColor: 'rgba(221, 233, 254, 0.88)',
  },
  confirmedButton: {
    minHeight: 46,
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmedPrimaryText: {
    color: '#1B50B5',
  },
  secondaryButtonText: {
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
  },
  iosModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 49, 91, 0.35)',
    justifyContent: 'flex-end',
  },
  iosModalSheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingBottom: 24,
  },
  iosModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  iosHeaderBtn: {
    minWidth: 56,
    minHeight: 32,
    justifyContent: 'center',
  },
  iosModalTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: colors.navy,
  },
  iosCancelText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: colors.muted,
  },
  iosDoneText: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 14,
    color: colors.blue,
    textAlign: 'right',
  },
  iosPicker: {
    height: 180,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
});
