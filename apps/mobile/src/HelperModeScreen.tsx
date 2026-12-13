import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  ArrowLeft,
  CalendarDays,
  CalendarPlus,
  Check,
  FlaskConical,
  Inbox,
  Info,
  MapPin,
  MessageCircle,
  RefreshCw,
  Store,
  Video,
} from 'lucide-react-native';
import AssistantStatusView from './AssistantStatusView';
import { colors } from './data';
import {
  fetchAssistantAccountState,
  type AssistantAccountState,
} from './lib/assistantApplicationApi';
import { formatBookingStatus, formatKstFullDate, formatKstTimeRange, formatMeetingMode } from './lib/format';
import type { BookingSession } from './lib/supabase';
import type { BookingRecord, HelperOffering, HelperProfile, ServiceItem } from './types';
import { ServiceIcon } from './ui';

type HelperModeScreenProps = {
  session: BookingSession | null;
  bookings: BookingRecord[];
  services: ServiceItem[];
  helpers: HelperProfile[];
  bookingsLoading: boolean;
  catalogLoading: boolean;
  bookingsUnavailable: boolean;
  catalogUnavailable: boolean;
  onProfilePublished?: () => Promise<void> | void;
  onRefreshCatalog?: () => Promise<void> | void;
  onSwitchToSeeker: () => void;
};

const requestActions = [
  { label: 'Accept', Icon: Check, feedback: 'Acceptance previewed' },
  { label: 'Propose time', Icon: CalendarPlus, feedback: 'Time proposal previewed' },
  { label: 'Message', Icon: MessageCircle, feedback: 'Messaging previewed' },
] as const;

const meetingModeIcons = { in_person: MapPin, video: Video, chat: MessageCircle };

function RequestCard({ booking }: { booking: BookingRecord }) {
  const [action, setAction] = useState<(typeof requestActions)[number] | null>(null);
  const status = formatBookingStatus(booking.status);
  const MeetingIcon = meetingModeIcons[booking.meetingMode];
  const note = booking.seekerNotes?.trim();
  const meeting = [formatMeetingMode(booking.meetingMode), booking.meetingLocation?.trim()]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.card}>
      <View style={styles.requestHeader}>
        <View style={styles.iconTile}>
          <ServiceIcon name={booking.service.icon} size={19} color={colors.blue} />
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.cardTitle}>{booking.service.name}</Text>
          <Text style={styles.metaText}>With {booking.helper.name}</Text>
        </View>
        <View style={[styles.statusPill, { backgroundColor: status.bg }]}>
          <View style={[styles.statusDot, { backgroundColor: status.dot }]} />
          <Text style={[styles.pillText, { color: status.fg }]}>{status.label}</Text>
        </View>
      </View>

      <View style={styles.requestDetails}>
        <View style={styles.detailRow}>
          <CalendarDays size={15} color={colors.blue} />
          <Text style={styles.detailText}>
            {formatKstFullDate(booking.scheduledStart)} ·{' '}
            {formatKstTimeRange(booking.scheduledStart, booking.scheduledEnd)}
          </Text>
        </View>
        <View style={styles.detailRow}>
          <MeetingIcon size={15} color={colors.blue} />
          <Text style={styles.detailText}>{meeting}</Text>
        </View>
      </View>

      {note ? (
        <View style={styles.note}>
          <MessageCircle size={15} color={colors.blue} />
          <Text style={styles.detailText}>{note}</Text>
        </View>
      ) : null}

      <View style={styles.actionRow}>
        {requestActions.map(option => {
          const { label, Icon } = option;
          const selected = action === option;
          return (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                void Haptics.selectionAsync();
                setAction(option);
              }}
              style={({ pressed }) => [
                styles.actionPill,
                selected && styles.actionPillSelected,
                pressed && styles.pressed,
              ]}
            >
              <Icon size={14} color={selected ? colors.white : colors.blue} />
              <Text style={[styles.pillText, selected && styles.selectedText]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {action ? (
        <Text accessibilityLiveRegion="polite" style={styles.feedback}>
          Preview only · {action.feedback}
        </Text>
      ) : null}
    </View>
  );
}

function ListingCard({
  service,
  offerings,
}: {
  service: ServiceItem;
  offerings: HelperOffering[];
}) {
  const [active, setActive] = useState(true);
  const durations = offerings.length > 0
    ? offerings.map(offering => offering.durationMinutes)
    : [service.defaultDurationMinutes];
  const minDuration = Math.min(...durations);
  const maxDuration = Math.max(...durations);
  const duration = minDuration === maxDuration ? minDuration : `${minDuration}–${maxDuration}`;
  const modes = [...new Set(offerings.flatMap(offering => offering.meetingModes))];
  const subtitle = [`${duration} min`, ...modes.map(formatMeetingMode)].join(' · ');

  return (
    <View style={[styles.card, styles.listingCard]}>
      <View style={styles.iconTile}>
        <ServiceIcon name={service.icon} size={19} color={colors.blue} />
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle}>{service.name}</Text>
        <Text style={styles.metaText}>{subtitle}</Text>
      </View>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={`${service.name} availability preview`}
        accessibilityState={{ checked: active }}
        onPress={() => {
          void Haptics.selectionAsync();
          setActive(current => !current);
        }}
        style={({ pressed }) => [
          styles.availabilityPill,
          active && styles.availabilityPillActive,
          pressed && styles.pressed,
        ]}
      >
        <View style={[styles.statusDot, active ? styles.activeDot : styles.pausedDot]} />
        <Text style={[styles.pillText, !active && styles.pausedText]}>
          {active ? 'Active' : 'Paused'}
        </Text>
      </Pressable>
    </View>
  );
}

export default function HelperModeScreen({
  session,
  bookings,
  services,
  helpers,
  bookingsLoading,
  catalogLoading,
  bookingsUnavailable,
  catalogUnavailable,
  onProfilePublished,
  onRefreshCatalog,
  onSwitchToSeeker,
}: HelperModeScreenProps) {
  const insets = useSafeAreaInsets();
  const [accountState, setAccountState] = useState<AssistantAccountState | null>(null);
  const [stateLoading, setStateLoading] = useState<boolean>(Boolean(session && !session.isAnonymous));
  const [stateRefreshing, setStateRefreshing] = useState(false);
  const [stateError, setStateError] = useState<string | null>(null);

  const loadAccountState = useCallback(
    async (isRefresh = false) => {
      if (!session || session.isAnonymous || session.signal.aborted) {
        setAccountState(null);
        setStateLoading(false);
        setStateRefreshing(false);
        return;
      }
      if (isRefresh) {
        setStateRefreshing(true);
      } else {
        setStateLoading(true);
      }
      setStateError(null);
      try {
        const result = await fetchAssistantAccountState(session);
        if (!session.signal.aborted) {
          setAccountState(result);
        }
      } catch (error) {
        if (!session.signal.aborted) {
          setStateError(
            error instanceof Error
              ? error.message
              : 'Unable to load your Assistant status right now.',
          );
        }
      } finally {
        if (!session.signal.aborted) {
          setStateLoading(false);
          setStateRefreshing(false);
        }
      }
    },
    [session],
  );

  useEffect(() => {
    void loadAccountState(false);
  }, [loadAccountState]);

  const handleProfilePublished = useCallback(async () => {
    await Promise.all([
      loadAccountState(true),
      Promise.resolve(onRefreshCatalog?.()),
      Promise.resolve(onProfilePublished?.()),
    ]);
  }, [loadAccountState, onProfilePublished, onRefreshCatalog]);

  if (session && !session.isAnonymous) {
    if (stateLoading && !accountState) {
      return (
        <View style={styles.stateCenter}>
          <ActivityIndicator color={colors.blue} />
          <Text style={styles.metaText}>Loading Assistant status…</Text>
        </View>
      );
    }

    if (stateError && !accountState) {
      return (
        <ScrollView
          style={styles.screen}
          contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 92 }]}
        >
          <Text accessibilityRole="header" style={styles.title}>Assistant mode</Text>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Couldn’t load Assistant status</Text>
            <Text style={styles.metaText}>{stateError}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void loadAccountState(false)}
              style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
            >
              <RefreshCw size={15} color={colors.blue} />
              <Text style={styles.switchButtonText}>Try again</Text>
            </Pressable>
          </View>
          <Pressable
            testID="helper-switch-to-seeker"
            accessibilityRole="button"
            onPress={onSwitchToSeeker}
            style={({ pressed }) => [styles.switchButton, pressed && styles.pressed]}
          >
            <ArrowLeft size={16} color={colors.blue} />
            <Text style={styles.switchButtonText}>Switch back to Client mode</Text>
          </Pressable>
        </ScrollView>
      );
    }

    if (accountState && accountState.assistantStatus !== 'active') {
      return (
        <AssistantStatusView
          accountState={accountState}
          session={session}
          services={services}
          refreshing={stateRefreshing}
          onRefresh={() => loadAccountState(true)}
          onStateUpdated={setAccountState}
          onProfilePublished={handleProfilePublished}
          onSwitchToClient={onSwitchToSeeker}
        />
      );
    }
  }

  const requests = bookings.filter(({ status }) => status === 'pending' || status === 'confirmed');
  const offerings = helpers.flatMap(helper => helper.offerings);
  const metrics = [
    {
      label: 'Incoming requests',
      value: bookings.length === 0 && (bookingsLoading || bookingsUnavailable) ? '—' : requests.length,
      Icon: Inbox,
    },
    {
      label: 'Service listings',
      value: services.length === 0 && (catalogLoading || catalogUnavailable) ? '—' : services.length,
      Icon: Store,
    },
    { label: 'Mode status', value: 'Preview', Icon: FlaskConical },
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 92 }]}
    >
      <Text accessibilityRole="header" style={styles.title}>Helper dashboard</Text>

      <View style={styles.banner}>
        <Info size={19} color={colors.blue} strokeWidth={2} />
        <View style={styles.cardBody}>
          <Text style={styles.bannerTitle}>Helper mode preview</Text>
          <Text style={styles.bannerText}>
            Try the controls with your app’s bookings and service catalog. Helper sign-in will
            unlock live request management and listing controls.
          </Text>
        </View>
      </View>

      <View style={styles.metrics}>
        {metrics.map(({ label, value, Icon }) => (
          <View key={label} style={styles.metricCard}>
            <Icon size={17} color={colors.blue} strokeWidth={2} />
            <Text style={styles.metricValue}>{value}</Text>
            <Text style={styles.metricLabel}>{label}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Incoming requests</Text>
        {requests.length > 0 ? (
          requests.map(booking => <RequestCard key={booking.id} booking={booking} />)
        ) : (
          <View style={[styles.card, styles.emptyCard]}>
            <View style={styles.iconTile}>
              <Inbox size={19} color={colors.blue} />
            </View>
            <View style={styles.cardBody}>
              <Text style={styles.cardTitle}>
                {bookingsLoading ? 'Loading requests…' : bookingsUnavailable
                  ? 'Couldn’t load requests' : 'No requests to preview'}
              </Text>
              {!bookingsLoading && !bookingsUnavailable ? (
                <Text style={styles.metaText}>
                  Seeker proposals will appear here with a time, meeting spot and note once helpers
                  can sign in.
                </Text>
              ) : null}
            </View>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Listings & availability</Text>
        {services.length > 0 ? (
          services.map(service => (
            <ListingCard
              key={service.id}
              service={service}
              offerings={offerings.filter(offering => offering.serviceId === service.id)}
            />
          ))
        ) : (
          <View style={styles.card}>
            <Text style={styles.metaText}>
              {catalogLoading ? 'Loading listings…' : catalogUnavailable
                ? 'Couldn’t load listings' : 'No service listings available to preview.'}
            </Text>
          </View>
        )}
      </View>

      <Pressable
        testID="helper-switch-to-seeker"
        accessibilityRole="button"
        onPress={onSwitchToSeeker}
        style={({ pressed }) => [styles.switchButton, pressed && styles.pressed]}
      >
        <ArrowLeft size={16} color={colors.blue} />
        <Text style={styles.switchButtonText}>Switch back to Seeker mode</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  content: { paddingHorizontal: 20, paddingTop: 16, gap: 16 },
  title: {
    color: colors.navy,
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.7,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE6FF',
    backgroundColor: colors.pale,
    padding: 14,
  },
  bannerTitle: { color: colors.navy, fontFamily: 'Manrope_800ExtraBold', fontSize: 14 },
  bannerText: { color: colors.navy, fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 19 },
  metrics: { flexDirection: 'row', gap: 8 },
  metricCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 10,
    gap: 4,
  },
  metricValue: { color: colors.navy, fontFamily: 'Manrope_800ExtraBold', fontSize: 17 },
  metricLabel: { color: colors.muted, fontFamily: 'Manrope_700Bold', fontSize: 11, lineHeight: 15 },
  section: { gap: 8 },
  sectionTitle: { color: colors.navy, fontFamily: 'Manrope_800ExtraBold', fontSize: 17, lineHeight: 23 },
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    gap: 10,
  },
  requestHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  emptyCard: { flexDirection: 'row', alignItems: 'flex-start' },
  listingCard: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9 },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { flex: 1, gap: 3 },
  cardTitle: { color: colors.navy, fontFamily: 'Manrope_800ExtraBold', fontSize: 14, lineHeight: 19 },
  metaText: { color: colors.muted, fontFamily: 'Manrope_600SemiBold', fontSize: 12, lineHeight: 17 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  activeDot: { backgroundColor: colors.blue },
  pausedDot: { backgroundColor: colors.muted },
  pillText: { color: colors.blue, fontFamily: 'Manrope_700Bold', fontSize: 11, lineHeight: 15 },
  requestDetails: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, gap: 6 },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  detailText: { flex: 1, color: colors.navy, fontFamily: 'Manrope_500Medium', fontSize: 12, lineHeight: 17 },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.pale,
    borderRadius: 12,
    borderTopLeftRadius: 4,
    padding: 9,
  },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 40,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  actionPillSelected: { backgroundColor: colors.blue, borderColor: colors.blue },
  selectedText: { color: colors.white },
  feedback: {
    alignSelf: 'flex-start',
    color: colors.blue,
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    backgroundColor: colors.pale,
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  availabilityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 40,
    backgroundColor: colors.cream,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  availabilityPillActive: { backgroundColor: colors.pale },
  pausedText: { color: colors.muted },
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
  switchButtonText: { color: colors.blue, fontFamily: 'Manrope_800ExtraBold', fontSize: 13 },
  stateCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cream,
    gap: 10,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: colors.pale,
    paddingHorizontal: 14,
  },
  pressed: { opacity: 0.78 },
});
