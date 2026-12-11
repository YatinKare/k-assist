import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  Plus,
  RefreshCw,
  Video,
} from 'lucide-react-native';
import { Calendar } from 'react-native-calendars';
import type { MarkedDates, Theme } from 'react-native-calendars/src/types';
import { colors } from './data';
import { BANK_TRANSFER_DETAILS } from './lib/bankTransfer';
import {
  createBooking,
  fetchAvailableSlots,
  sendBookingConfirmationEmail,
  type AvailabilitySlot,
  type BookingRecord,
  type EmailConfirmationResult,
  type HelperOffering,
  type HelperProfile,
  type MeetingMode,
} from './lib/bookingApi';
import {
  formatApproxHomeCurrency,
  formatKrw,
  formatKstDateChip,
  formatKstFullDate,
  formatKstTimeRange,
  formatKstTimeShort,
  formatMeetingMode,
} from './lib/format';
import { useCurrency } from './lib/currency';
import type { BookingSession } from './lib/supabase';

export type BookingFlowProps = {
  helper: HelperProfile;
  offering: HelperOffering;
  session: BookingSession;
  onBackToProfile: () => void;
  onBookingCreated: (booking: BookingRecord) => void;
  onViewBookings: () => void;
  onDoneToServices: () => void;
};

type Step = 'slot' | 'confirm' | 'confirmed';

type DateGroup = {
  dateKey: string;
  chip: ReturnType<typeof formatKstDateChip>;
  slots: AvailabilitySlot[];
};

const starterMessages = [
  'First time in Busan',
  "I'll bring my documents",
  'Happy to meet 5 min early',
  'Need counter translation',
];

const meetingModeIcons = { in_person: MapPin, video: Video, chat: MessageCircle };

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

function ListingContext({
  helper,
  offering,
  approxPrice,
  schedule,
}: {
  helper: HelperProfile;
  offering: HelperOffering;
  approxPrice: string | null;
  schedule?: { date: string; time: string; mode: MeetingMode };
}) {
  const ModeIcon = schedule ? meetingModeIcons[schedule.mode] : null;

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
            <Text style={styles.summaryMeta}>{helper.name} · {offering.durationMinutes} min</Text>
            <View style={styles.areaLabel}>
              <MapPin size={11} color={colors.blue} strokeWidth={2} />
              <Text style={styles.areaText}>{helper.area}, Busan</Text>
            </View>
          </View>
          <View style={styles.summaryPrice}>
            <Text style={styles.summaryAmount}>{formatKrw(offering.priceKrw)}</Text>
            {approxPrice ? <Text style={styles.detailApprox}>{approxPrice}</Text> : null}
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

function SuggestionChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const Icon = selected ? Check : Plus;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.suggestionChip,
        selected && styles.suggestionChipSelected,
        pressed && styles.pressed,
      ]}
    >
      <Icon size={13} color={selected ? colors.white : colors.blue} />
      <Text style={[styles.suggestionText, selected && styles.suggestionTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export default function BookingFlow({
  helper,
  offering,
  session,
  onBackToProfile,
  onBookingCreated,
  onViewBookings,
  onDoneToServices,
}: BookingFlowProps) {
  const insets = useSafeAreaInsets();
  const { currency } = useCurrency();
  const mountedRef = useRef(true);
  const meetingLocationInputRef = useRef<TextInput>(null);

  const [step, setStep] = useState<Step>('slot');
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [meetingMode, setMeetingMode] = useState<MeetingMode>(
    offering.meetingModes[0] ?? 'in_person',
  );
  const [meetingLocation, setMeetingLocation] = useState('');
  const [meetingLocationError, setMeetingLocationError] = useState<string | null>(null);
  const [seekerNotes, setSeekerNotes] = useState('');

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

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadSlots = useCallback(async () => {
    setLoadingSlots(true);
    setSlotsError(null);
    try {
      const loaded = await fetchAvailableSlots(helper.id);
      if (!mountedRef.current) return;
      setSlots(loaded);
      setSelectedSlotId(null);
      setSelectedDateKey(loaded[0]?.dateKey ?? null);
    } catch (error) {
      if (!mountedRef.current) return;
      const message =
        error instanceof Error ? error.message : 'Unable to load available times right now.';
      setSlotsError(message);
    } finally {
      if (mountedRef.current) {
        setLoadingSlots(false);
      }
    }
  }, [helper.id]);

  useEffect(() => {
    void loadSlots();
  }, [loadSlots]);

  useEffect(() => {
    const announcement =
      step === 'slot'
        ? `Choose a time with ${helper.name}`
        : step === 'confirm'
          ? 'Confirm booking and bank transfer details'
          : 'Booking saved. Reservation requested.';
    AccessibilityInfo.announceForAccessibility(announcement);
  }, [helper.name, step]);

  const dateGroups = useMemo<DateGroup[]>(() => {
    const map = new Map<string, AvailabilitySlot[]>();
    for (const slot of slots) {
      const list = map.get(slot.dateKey);
      if (list) {
        list.push(slot);
      } else {
        map.set(slot.dateKey, [slot]);
      }
    }
    return Array.from(map.entries()).map(([dateKey, groupSlots]) => ({
      dateKey,
      chip: formatKstDateChip(groupSlots[0].startsAt),
      slots: groupSlots,
    }));
  }, [slots]);

  const activeDateGroup = useMemo(
    () => dateGroups.find((group) => group.dateKey === selectedDateKey) ?? dateGroups[0] ?? null,
    [dateGroups, selectedDateKey],
  );
  const activeDateKey = activeDateGroup?.dateKey;
  const slotCount = activeDateGroup?.slots.length ?? 0;

  const { markedDates, availableDateKeys } = useMemo(() => {
    const markedDates: MarkedDates = {};
    const availableDateKeys = new Set<string>();
    for (const { dateKey } of dateGroups) {
      const isSelected = dateKey === activeDateKey;
      availableDateKeys.add(dateKey);
      markedDates[dateKey] = {
        disabled: false,
        disableTouchEvent: false,
        marked: true,
        dotColor: isSelected ? colors.white : colors.blue,
        selected: isSelected,
        selectedColor: colors.blue,
        selectedTextColor: colors.white,
      };
    }

    // The calendar gives today's local date priority over disabledByDefault.
    const today = new Date();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const todayKey = `${today.getFullYear()}-${month}-${day}`;
    if (!availableDateKeys.has(todayKey)) {
      markedDates[todayKey] = { disabled: true, disableTouchEvent: true };
    }

    return { markedDates, availableDateKeys };
  }, [activeDateKey, dateGroups]);

  const slotRows = useMemo<AvailabilitySlot[][]>(() => {
    const activeSlots = activeDateGroup?.slots ?? [];
    const rows: AvailabilitySlot[][] = [];
    for (let i = 0; i < activeSlots.length; i += 2) {
      rows.push(activeSlots.slice(i, i + 2));
    }
    return rows;
  }, [activeDateGroup]);

  const selectedSlot = useMemo(
    () => slots.find((slot) => slot.id === selectedSlotId) ?? null,
    [slots, selectedSlotId],
  );

  const helperFirstName = helper.name.trim().split(/\s+/)[0] || helper.name;
  const approxOfferingPrice = formatApproxHomeCurrency(offering.priceKrw, currency);

  const handleSelectDate = (dateKey: string) => {
    if (dateKey === selectedDateKey) return;
    void Haptics.selectionAsync();
    setSelectedDateKey(dateKey);
    setSelectedSlotId(null);
  };

  const handleSelectSlot = (slotId: string) => {
    if (slotId !== selectedSlotId) {
      void Haptics.selectionAsync();
    }
    setSelectedSlotId(slotId);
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
    if (!selectedSlot) return;
    setSubmitError(null);
    setMeetingLocationError(null);
    setStep('confirm');
  };

  const handleSelectMeetingLocation = (spot: string) => {
    void Haptics.selectionAsync();
    setMeetingLocation(spot);
    setMeetingLocationError(null);
  };

  const handleToggleStarter = (message: string) => {
    void Haptics.selectionAsync();
    setSeekerNotes(current => {
      const lines = current.split('\n');
      const otherLines = lines.filter(line => line.trim().toLowerCase() !== message.toLowerCase());
      if (otherLines.length !== lines.length) return otherLines.join('\n').trimEnd();
      return current.trim() ? `${current.trimEnd()}\n${message}` : message;
    });
  };

  const handleSubmitBooking = async () => {
    if (!selectedSlot || submitting) return;
    const trimmedLocation = meetingLocation.trim();
    if (meetingMode === 'in_person' && !trimmedLocation) {
      setMeetingLocationError('Please enter a proposed meeting spot for your in-person session.');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      meetingLocationInputRef.current?.focus();
      return;
    }
    setMeetingLocationError(null);
    setSubmitting(true);
    setSubmitError(null);
    try {
      const created = await createBooking({
        helperId: helper.id,
        serviceId: offering.serviceId,
        helperServiceId: offering.id,
        slotId: selectedSlot.id,
        startsAt: selectedSlot.startsAt,
        endsAt: selectedSlot.endsAt,
        priceKrw: offering.priceKrw,
        meetingMode,
        meetingLocation: meetingMode === 'in_person' ? trimmedLocation : undefined,
        seekerNotes,
      }, session);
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

  const handlePickAnotherTime = () => {
    setSubmitError(null);
    setMeetingLocationError(null);
    setSelectedSlotId(null);
    setStep('slot');
    void loadSlots();
  };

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
              paddingBottom: Math.max(insets.bottom, 16) + 144,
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
              Your booking is saved. Send the bank transfer below to complete payment.
            </Text>
            {!session.isAnonymous && session.email?.trim() && emailConfirmation !== 'idle' ? (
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
              <Text style={styles.detailLabel}>Helper</Text>
              <Text style={styles.detailValue}>
                {helper.name} · {helper.area}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Date</Text>
              <Text style={styles.detailValue}>
                {formatKstFullDate(confirmedBooking.scheduledStart)}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Time</Text>
              <Text style={styles.detailValue}>
                {formatKstTimeRange(confirmedBooking.scheduledStart, confirmedBooking.scheduledEnd)}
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
                <Text style={styles.detailLabel}>Meeting spot</Text>
                <Text style={styles.detailValue}>
                  {confirmedBooking.meetingLocation?.trim() || meetingLocation.trim()}
                </Text>
              </View>
            ) : null}
            <View style={[styles.detailRow, styles.detailRowLast]}>
              <Text style={styles.detailLabel}>Amount</Text>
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

          <View style={styles.card}>
            <View style={styles.bankHeaderRow}>
              <View style={styles.bankIconWrap}>
                <Landmark size={18} color={colors.blue} strokeWidth={1.8} />
              </View>
              <Text style={styles.cardHeadingInline}>Bank transfer instructions</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Bank</Text>
              <Text style={styles.detailValue}>{BANK_TRANSFER_DETAILS.bankName}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Account number</Text>
              <Text style={styles.detailValue} selectable>
                {BANK_TRANSFER_DETAILS.accountNumber}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Account holder</Text>
              <Text style={styles.detailValue}>{BANK_TRANSFER_DETAILS.accountHolder}</Text>
            </View>
            <View style={[styles.detailRow, styles.detailRowLast]}>
              <Text style={styles.detailLabel}>Amount</Text>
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
                Enter this exact code as your bank transfer memo so we can match your payment.
              </Text>
            </View>
          </View>
        </ScrollView>

        <View
          style={[
            styles.bottomStack,
            { paddingBottom: Math.max(insets.bottom, 16) },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View My bookings"
            onPress={onViewBookings}
            style={({ pressed }) => [styles.primaryFullButton, pressed && styles.pressed]}
          >
            <Text style={styles.primaryButtonText}>View My bookings</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to services"
            onPress={onDoneToServices}
            style={({ pressed }) => [styles.secondaryFullButton, pressed && styles.pressed]}
          >
            <Text style={styles.secondaryButtonText}>Back to services</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (step === 'confirm' && selectedSlot) {
    const date = formatKstFullDate(selectedSlot.startsAt);
    const time = formatKstTimeRange(selectedSlot.startsAt, selectedSlot.endsAt);
    const location = meetingLocation.trim();
    const modeLabel = formatMeetingMode(meetingMode).toLowerCase();
    const meeting = meetingMode === 'in_person'
      ? (location ? `in person at ${location}` : 'in person')
      : `by ${modeLabel}`;
    const proposalMessage =
      `Hi ${helperFirstName} — I'd like to book ${offering.serviceName} on ${date} (${time}), ${meeting}.`;
    const area = helper.area.trim();
    const suggestedSpots = [...new Set([
      'Seomyeon Station',
      'Haeundae Station',
      ...(area ? [`Cafe near ${area}`] : []),
      'Gwangan Station',
    ])];
    const noteLines = seekerNotes.split('\n').map(line => line.trim().toLowerCase());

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
          approxPrice={approxOfferingPrice}
          schedule={{ date, time, mode: meetingMode }}
        />

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={[styles.content, styles.confirmContent]}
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

            <View style={[styles.card, styles.fieldCard]}>
              {meetingMode === 'in_person' ? (
                <View style={styles.inputGroup}>
                  <View style={styles.inputHeaderRow}>
                    <Text style={styles.inputLabel}>Meeting spot</Text>
                    <View style={styles.requiredBadge}>
                      <Text style={styles.requiredBadgeText}>Required</Text>
                    </View>
                  </View>
                  <View style={styles.suggestionRow}>
                    {suggestedSpots.map(spot => (
                      <SuggestionChip
                        key={spot}
                        label={spot}
                        selected={location.toLowerCase() === spot.toLowerCase()}
                        onPress={() => handleSelectMeetingLocation(spot)}
                      />
                    ))}
                  </View>
                  <TextInput
                    ref={meetingLocationInputRef}
                    testID="booking-meeting-spot-input"
                    value={meetingLocation}
                    onChangeText={(text) => {
                      setMeetingLocation(text);
                      if (meetingLocationError && text.trim()) {
                        setMeetingLocationError(null);
                      }
                    }}
                    placeholder={`e.g. Seomyeon Station or ${helper.area}`}
                    placeholderTextColor="#94A3B8"
                    accessibilityLabel="Meeting spot"
                    returnKeyType="done"
                    onSubmitEditing={Keyboard.dismiss}
                    style={[
                      styles.textInput,
                      meetingLocationError ? styles.textInputError : null,
                    ]}
                  />
                  {meetingLocationError ? (
                    <Text style={styles.inputErrorText} accessibilityRole="alert">
                      {meetingLocationError}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              <View style={styles.inputGroup}>
                <View style={styles.inputHeaderRow}>
                  <Text style={styles.inputLabel}>Note for {helperFirstName}</Text>
                  <Text style={styles.optionalTag}>Optional</Text>
                </View>
                <View style={styles.suggestionRow}>
                  {starterMessages.map(message => (
                    <SuggestionChip
                      key={message}
                      label={message}
                      selected={noteLines.includes(message.toLowerCase())}
                      onPress={() => handleToggleStarter(message)}
                    />
                  ))}
                </View>
                <TextInput
                  testID="booking-note-input"
                  value={seekerNotes}
                  onChangeText={setSeekerNotes}
                  placeholder="Share what you need help with"
                  placeholderTextColor="#94A3B8"
                  accessibilityLabel={`Note for ${helperFirstName} (optional)`}
                  multiline
                  numberOfLines={3}
                  returnKeyType="done"
                  submitBehavior="blurAndSubmit"
                  textAlignVertical="top"
                  style={[styles.textInput, styles.multilineInput]}
                />
              </View>
            </View>

            <View style={styles.proposalCard} testID="booking-proposal-preview">
              <View style={styles.proposalHeader}>
                <MessageCircle size={17} color={colors.blue} />
                <Text style={styles.cardHeadingInline}>Message to {helperFirstName}</Text>
              </View>
              <View style={styles.proposalBubble}>
                <Text style={styles.proposalText}>{proposalMessage}</Text>
                {seekerNotes.trim() ? (
                  <Text style={styles.proposalText}>{seekerNotes.trim()}</Text>
                ) : null}
              </View>
            </View>

            <View style={styles.card}>
              <View style={styles.bankHeaderRow}>
                <View style={styles.bankIconWrap}>
                  <Landmark size={18} color={colors.blue} strokeWidth={1.8} />
                </View>
                <Text style={styles.cardHeadingInline}>Bank transfer</Text>
              </View>
              <Text style={styles.transferAccount} selectable>
                {BANK_TRANSFER_DETAILS.bankName} · {BANK_TRANSFER_DETAILS.accountNumber}
              </Text>
              <Text style={styles.transferHolder}>{BANK_TRANSFER_DETAILS.accountHolder}</Text>
              <Text style={styles.transferMemo}>
                After reserving, use your <Text style={styles.transferMemoCode}>KA-XXXXXX</Text>{' '}
                booking reference as the transfer memo.
              </Text>
            </View>
          </ScrollView>

          <View
            style={[
              styles.bottomBar,
              styles.confirmBottomBar,
              { paddingBottom: Math.max(insets.bottom, 16) },
            ]}
          >
            <View style={styles.bottomLeft}>
              <Text style={styles.bottomPrice} numberOfLines={1}>
                {formatKrw(offering.priceKrw)}
                {approxOfferingPrice ? (
                  <Text style={styles.bottomPriceApprox}> {approxOfferingPrice}</Text>
                ) : null}
              </Text>
              <Text style={styles.bottomSubtext} numberOfLines={1}>
                Bank transfer · Pending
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

      <ListingContext helper={helper} offering={offering} approxPrice={approxOfferingPrice} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 104 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {loadingSlots ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="small" color={colors.blue} />
            <Text style={styles.stateTitle}>Loading available times...</Text>
          </View>
        ) : slotsError ? (
          <View style={styles.stateCard}>
            <AlertCircle size={22} color="#B91C1C" strokeWidth={1.8} />
            <Text style={styles.stateTitle}>Couldn’t load times</Text>
            <Text style={styles.stateCopy}>{slotsError}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Try again"
              onPress={() => void loadSlots()}
              style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
            >
              <RefreshCw size={14} color={colors.blue} strokeWidth={2} />
              <Text style={styles.retryButtonText}>Try again</Text>
            </Pressable>
          </View>
        ) : !activeDateGroup ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>No open times available</Text>
            <Text style={styles.stateCopy}>
              {helperFirstName} doesn’t have any open slots right now. Check back soon or browse
              another helper.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Try again"
              onPress={() => void loadSlots()}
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
                <Text style={styles.captionText}>KST (Busan)</Text>
              </View>
              <Calendar
                testID="booking-date-calendar"
                style={styles.calendarCard}
                theme={calendarTheme}
                current={activeDateGroup.dateKey}
                minDate={dateGroups[0]?.dateKey}
                maxDate={dateGroups[dateGroups.length - 1]?.dateKey}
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
                <Text style={styles.sectionTitle}>Available times</Text>
                <Text style={styles.captionText}>
                  {`${activeDateGroup.chip.label} · ${slotCount} ${slotCount === 1 ? 'slot' : 'slots'}`}
                </Text>
              </View>
              <View style={styles.slotGrid}>
                {slotRows.map((row, rowIndex) => (
                  <View key={rowIndex} style={styles.slotRow}>
                    {row.map((slot, slotIndex) => {
                      const index = rowIndex * 2 + slotIndex;
                      const active = selectedSlotId === slot.id;
                      const rangeLabel = formatKstTimeShort(slot.startsAt, slot.endsAt);
                      return (
                        <Pressable
                          key={slot.id}
                          testID={`booking-slot-${index}`}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          accessibilityLabel={`${rangeLabel} KST`}
                          onPress={() => handleSelectSlot(slot.id)}
                          style={({ pressed }) => [
                            styles.slotTile,
                            active && styles.slotTileActive,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Clock size={14} color={active ? colors.white : colors.muted} />
                          <Text style={[styles.slotTime, active && styles.slotTimeActive]}>
                            {rangeLabel}{' '}
                            <Text style={[styles.slotSub, active && styles.slotSubActive]}>KST</Text>
                          </Text>
                        </Pressable>
                      );
                    })}
                    {row.length === 1 ? <View style={styles.slotSpacer} /> : null}
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.sectionBlock}>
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

      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <View style={styles.bottomLeft}>
          <Text
            style={selectedSlot ? styles.bottomPreview : styles.bottomPrompt}
            numberOfLines={1}
          >
            {selectedSlot && activeDateGroup
              ? `${activeDateGroup.chip.label} · ${formatKstTimeShort(
                  selectedSlot.startsAt,
                  selectedSlot.endsAt,
                )}`
              : 'Pick a time slot'}
          </Text>
          <Text style={styles.bottomPrice} numberOfLines={1}>
            {formatKrw(offering.priceKrw)}
            {approxOfferingPrice ? (
              <Text style={styles.bottomPriceApprox}> {approxOfferingPrice}</Text>
            ) : null}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continue"
          accessibilityState={{ disabled: !selectedSlot }}
          disabled={!selectedSlot}
          onPress={handleContinue}
          style={({ pressed }) => [
            styles.primaryButton,
            !selectedSlot && styles.buttonDisabled,
            pressed && selectedSlot && styles.pressed,
          ]}
        >
          <Text style={styles.primaryButtonText}>Continue</Text>
        </Pressable>
      </View>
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
    paddingTop: 16,
    gap: 20,
  },
  confirmContent: { paddingBottom: 16 },
  pinnedContext: {
    paddingHorizontal: 20,
    paddingTop: 12,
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
    marginTop: 8,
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
    gap: 12,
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
  slotGrid: {
    gap: 12,
  },
  slotRow: {
    flexDirection: 'row',
    gap: 12,
  },
  slotTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 8,
  },
  slotTileActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  slotSpacer: {
    flex: 1,
  },
  slotTime: {
    flexShrink: 1,
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    lineHeight: 19,
  },
  slotTimeActive: {
    color: colors.white,
  },
  slotSub: {
    color: colors.muted,
    fontFamily: 'Manrope_500Medium',
    fontSize: 11,
  },
  slotSubActive: {
    color: 'rgba(255,255,255,0.8)',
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
    paddingHorizontal: 16,
    paddingVertical: 10,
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
    flex: 1,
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
    fontFamily: 'Manrope_600SemiBold',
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
  optionalTag: {
    color: colors.muted,
    fontFamily: 'Manrope_500Medium',
    fontSize: 11,
  },
  textInput: {
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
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
  suggestionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  suggestionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: 5,
    minHeight: 36,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 999,
    backgroundColor: colors.pale,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  suggestionChipSelected: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  suggestionText: {
    flexShrink: 1,
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    lineHeight: 15,
  },
  suggestionTextSelected: {
    color: colors.white,
  },
  multilineInput: {
    minHeight: 84,
    paddingTop: 10,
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
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#F7F6F2FA',
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  confirmBottomBar: { position: 'relative' },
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
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#F7F6F2FA',
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 8,
  },
  primaryFullButton: {
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryFullButton: {
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
});
