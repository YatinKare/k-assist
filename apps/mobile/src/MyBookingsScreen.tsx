import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Calendar,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Landmark,
  MapPin,
  MessageCircle,
  Video,
} from 'lucide-react-native';
import { colors } from './data';
import type { BankSettingsLoadResult } from './lib/bankTransfer';
import {
  fetchPlatformBankSettings,
  type BookingRecord,
  type MeetingMode,
} from './lib/bookingApi';
import {
  formatApproxHomeCurrency,
  formatBookingStatus,
  formatDuration,
  formatKrw,
  formatKstFullDate,
  formatKstTimeRange,
  formatKstTimeShort,
  formatMeetingMode,
  formatPaymentStatus,
  formatRefundStatus,
} from './lib/format';
import { useCurrency } from './lib/currency';
import { ServiceIcon } from './ui';

export type MyBookingsScreenProps = {
  bookings: BookingRecord[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  highlightBookingId?: string | null;
  onRefresh: () => void;
  onCancelBooking: (booking: BookingRecord) => Promise<void>;
  onAcceptProposal?: (booking: BookingRecord) => Promise<void>;
  onDeclineProposal?: (booking: BookingRecord) => Promise<void>;
  onMessageAssistant?: (booking: BookingRecord) => void;
  onBrowseServices: () => void;
};

function shouldShowBankTransfer(booking: BookingRecord): boolean {
  return (
    booking.paymentMethod === 'bank_transfer' &&
    booking.paymentStatus === 'pending' &&
    booking.status !== 'cancelled' &&
    booking.status !== 'declined'
  );
}

function canCancelBooking(booking: BookingRecord): boolean {
  return booking.status === 'pending' || booking.status === 'confirmed';
}

function hasAssistantProposal(booking: BookingRecord): boolean {
  return (
    booking.proposedBy === 'assistant' &&
    Boolean(booking.proposedStart) &&
    Boolean(booking.proposedEnd) &&
    (booking.status === 'pending' || booking.status === 'confirmed')
  );
}

function computeProposalDurationMinutes(startIso: string, endIso: string): number {
  const diffMs = Date.parse(endIso) - Date.parse(startIso);
  if (!Number.isFinite(diffMs) || diffMs <= 0) return 60;
  return Math.max(30, Math.round(diffMs / (30 * 60_000)) * 30);
}

function MeetingModeIcon({ mode }: { mode: MeetingMode }) {
  switch (mode) {
    case 'in_person':
      return <MapPin size={14} color={colors.muted} strokeWidth={1.8} />;
    case 'video':
      return <Video size={14} color={colors.muted} strokeWidth={1.8} />;
    case 'chat':
      return <MessageCircle size={14} color={colors.muted} strokeWidth={1.8} />;
  }
}

export default function MyBookingsScreen({
  bookings,
  loading,
  refreshing,
  error,
  highlightBookingId,
  onRefresh,
  onCancelBooking,
  onAcceptProposal,
  onDeclineProposal,
  onMessageAssistant,
  onBrowseServices,
}: MyBookingsScreenProps) {
  const { currency } = useCurrency();
  const [bankSettingsState, setBankSettingsState] = useState<'loading' | BankSettingsLoadResult>('loading');
  const [expandedOverrides, setExpandedOverrides] = useState<Record<string, boolean>>({});
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelConfirmBooking, setCancelConfirmBooking] = useState<BookingRecord | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [proposalActionId, setProposalActionId] = useState<string | null>(null);

  const loadBankSettings = useCallback(async () => {
    setBankSettingsState('loading');
    const result = await fetchPlatformBankSettings();
    setBankSettingsState(result);
  }, []);

  useEffect(() => {
    let active = true;
    void fetchPlatformBankSettings().then((result) => {
      if (active) {
        setBankSettingsState(result);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const defaultExpandedId = useMemo(() => {
    if (highlightBookingId && bookings.some((booking) => booking.id === highlightBookingId)) {
      return highlightBookingId;
    }
    const proposed = bookings.find(hasAssistantProposal);
    if (proposed) return proposed.id;
    return null;
  }, [bookings, highlightBookingId]);

  const handleToggleCard = (bookingId: string, currentlyExpanded: boolean) => {
    setExpandedOverrides((prev) => ({
      ...prev,
      [bookingId]: !currentlyExpanded,
    }));
  };

  const runCancelBooking = (booking: BookingRecord) => {
    setActionError(null);
    setCancellingId(booking.id);
    void onCancelBooking(booking)
      .catch((err) => {
        const message = err instanceof Error ? err.message : 'Please try again.';
        if (Platform.OS === 'web') {
          setActionError(`Couldn’t cancel booking: ${message}`);
        } else {
          Alert.alert('Couldn’t cancel booking', message);
        }
      })
      .finally(() => {
        setCancellingId((current) => (current === booking.id ? null : current));
      });
  };

  const handleRequestCancel = (booking: BookingRecord) => {
    if (cancellingId === booking.id) {
      return;
    }
    if (Platform.OS === 'web') {
      setCancelConfirmBooking(booking);
      return;
    }
    const paidWarning =
      booking.paymentStatus === 'confirmed'
        ? ' Your payment is already verified; cancelling will flag this booking for manual refund review.'
        : '';
    Alert.alert(
      'Cancel booking?',
      `This will cancel your reservation with ${booking.helper.name} and release the time.${paidWarning}`,
      [
        { text: 'Keep booking', style: 'cancel' },
        {
          text: 'Cancel booking',
          style: 'destructive',
          onPress: () => runCancelBooking(booking),
        },
      ],
    );
  };

  const handleAcceptProposal = (booking: BookingRecord) => {
    if (!onAcceptProposal || proposalActionId === booking.id) return;
    setActionError(null);
    setProposalActionId(booking.id);
    void onAcceptProposal(booking)
      .catch((err) => {
        const message = err instanceof Error ? err.message : 'Please try again.';
        if (Platform.OS === 'web') {
          setActionError(`Couldn’t accept proposed time: ${message}`);
        } else {
          Alert.alert('Couldn’t accept proposed time', message);
        }
      })
      .finally(() => {
        setProposalActionId((current) => (current === booking.id ? null : current));
      });
  };

  const handleDeclineProposal = (booking: BookingRecord) => {
    if (!onDeclineProposal || proposalActionId === booking.id) return;
    setActionError(null);
    setProposalActionId(booking.id);
    void onDeclineProposal(booking)
      .catch((err) => {
        const message = err instanceof Error ? err.message : 'Please try again.';
        if (Platform.OS === 'web') {
          setActionError(`Couldn’t decline proposal: ${message}`);
        } else {
          Alert.alert('Couldn’t decline proposal', message);
        }
      })
      .finally(() => {
        setProposalActionId((current) => (current === booking.id ? null : current));
      });
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.blue}
        />
      }
    >
      <View style={styles.headingBlock}>
        <Text style={styles.eyebrow}>CLIENT RESERVATIONS</Text>
        <Text style={styles.title}>My bookings</Text>
        <Text style={styles.subtitle}>
          Track your assistant appointments, proposed times, and transfer details.
        </Text>
      </View>

      {loading && bookings.length === 0 ? (
        <View style={styles.loadingState}>
          <ActivityIndicator size="small" color={colors.blue} />
          <Text style={styles.loadingText}>Loading your bookings...</Text>
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Couldn’t load bookings</Text>
          <Text style={styles.errorCopy}>{error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={onRefresh}
            style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
          >
            <Text style={styles.retryButtonText}>Try again</Text>
          </Pressable>
        </View>
      ) : null}

      {!loading && !error && bookings.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconWrap}>
            <Calendar size={22} color={colors.blue} strokeWidth={1.8} />
          </View>
          <Text style={styles.emptyTitle}>No bookings yet</Text>
          <Text style={styles.emptyCopy}>
            Choose a service and reserve a time with a local assistant in Korea.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onBrowseServices}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
          >
            <Text style={styles.primaryButtonText}>Browse services</Text>
          </Pressable>
        </View>
      ) : null}

      {bookings.length > 0 ? (
        <View style={styles.list}>
          {bookings.map((booking) => {
            const isHighlighted = highlightBookingId === booking.id;
            const statusInfo = formatBookingStatus(booking.status);
            const paymentInfo = formatPaymentStatus(booking.paymentStatus);
            const refundInfo = formatRefundStatus(booking.refundStatus);
            const showTransfer = shouldShowBankTransfer(booking);
            const showProposal = hasAssistantProposal(booking);
            const isExpanded =
              expandedOverrides[booking.id] ?? booking.id === defaultExpandedId;
            const showCancel = canCancelBooking(booking);
            const isCancelling = cancellingId === booking.id;
            const isUpdatingProposal = proposalActionId === booking.id;
            const meetingLabel = booking.meetingLocation
              ? `${formatMeetingMode(booking.meetingMode)} · ${booking.meetingLocation}`
              : formatMeetingMode(booking.meetingMode);
            const approxPrice = formatApproxHomeCurrency(booking.quotedPriceKrw, currency);
            const showRefundPill =
              refundInfo !== null &&
              !(booking.paymentStatus === 'refunded' && booking.refundStatus === 'refunded');

            return (
              <View
                key={booking.id}
                testID={`booking-card-${booking.referenceCode}`}
                style={[styles.card, isHighlighted && styles.cardHighlighted]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isExpanded }}
                  accessibilityLabel={`${booking.service.name} with ${booking.helper.name}. ${isExpanded ? 'Collapse' : 'Expand'} booking details`}
                  onPress={() => handleToggleCard(booking.id, isExpanded)}
                  style={({ pressed }) => [styles.summaryPressable, pressed && styles.pressed]}
                >
                  <View style={styles.topRow}>
                    <View style={styles.serviceLeft}>
                      <View style={styles.serviceIconWrap}>
                        <ServiceIcon name={booking.service.icon} size={18} color={colors.blue} />
                      </View>
                      <View style={styles.serviceMeta}>
                        <Text style={styles.serviceName} numberOfLines={1}>
                          {booking.service.name}
                        </Text>
                        <Text style={styles.assistantSubtitle} numberOfLines={1}>
                          {booking.helper.name} · {booking.helper.publicAreaLabel}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.priceWrap}>
                      <Text style={styles.price}>{formatKrw(booking.quotedPriceKrw)}</Text>
                      {approxPrice ? (
                        <Text style={styles.approxPrice}>{approxPrice}</Text>
                      ) : null}
                    </View>
                    <View style={styles.chevronWrap}>
                      {isExpanded ? (
                        <ChevronUp size={18} color={colors.muted} strokeWidth={2} />
                      ) : (
                        <ChevronDown size={18} color={colors.muted} strokeWidth={2} />
                      )}
                    </View>
                  </View>

                  <View style={styles.pillsRow}>
                    <View style={[styles.pill, { backgroundColor: statusInfo.bg }]}>
                      <View style={[styles.statusDot, { backgroundColor: statusInfo.dot }]} />
                      <Text style={[styles.pillText, { color: statusInfo.fg }]}>
                        {statusInfo.label}
                      </Text>
                    </View>
                    <View style={[styles.pill, { backgroundColor: paymentInfo.bg }]}>
                      <Text style={[styles.pillText, { color: paymentInfo.fg }]}>
                        {paymentInfo.label}
                      </Text>
                    </View>
                    {showRefundPill && refundInfo ? (
                      <View style={[styles.pill, { backgroundColor: refundInfo.bg }]}>
                        <Text style={[styles.pillText, { color: refundInfo.fg }]}>
                          {refundInfo.label}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.summaryScheduleRow}>
                    <Calendar size={14} color={colors.muted} strokeWidth={1.8} />
                    <Text style={styles.scheduleText} numberOfLines={1}>
                      {formatKstFullDate(booking.scheduledStart)} ·{' '}
                      {formatKstTimeShort(booking.scheduledStart, booking.scheduledEnd)} KST (
                      {formatDuration(booking.durationMinutes)})
                    </Text>
                  </View>
                </Pressable>

                {showProposal && booking.proposedStart && booking.proposedEnd ? (
                  <View style={styles.proposalBox} testID={`booking-proposal-${booking.referenceCode}`}>
                    <View style={styles.proposalHeaderRow}>
                      <CalendarClock size={15} color={colors.blue} strokeWidth={2} />
                      <Text style={styles.proposalTitle}>
                        {booking.helper.name} proposed a new time
                      </Text>
                    </View>
                    <Text style={styles.proposalTime}>
                      {formatKstFullDate(booking.proposedStart)} ·{' '}
                      {formatKstTimeRange(booking.proposedStart, booking.proposedEnd)} (
                      {formatDuration(
                        computeProposalDurationMinutes(
                          booking.proposedStart,
                          booking.proposedEnd,
                        ),
                      )}
                      )
                    </Text>
                    {booking.proposalNote ? (
                      <Text style={styles.proposalNote}>“{booking.proposalNote}”</Text>
                    ) : null}
                    <View style={styles.proposalActionsRow}>
                      <Pressable
                        accessibilityRole="button"
                        disabled={isUpdatingProposal || !onAcceptProposal}
                        onPress={() => handleAcceptProposal(booking)}
                        style={({ pressed }) => [
                          styles.acceptProposalBtn,
                          (isUpdatingProposal || !onAcceptProposal) && styles.actionDisabled,
                          pressed && !isUpdatingProposal && styles.pressed,
                        ]}
                      >
                        <Text style={styles.acceptProposalBtnText}>
                          {isUpdatingProposal ? 'Updating...' : 'Accept new time'}
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        disabled={isUpdatingProposal || !onDeclineProposal}
                        onPress={() => handleDeclineProposal(booking)}
                        style={({ pressed }) => [
                          styles.declineProposalBtn,
                          (isUpdatingProposal || !onDeclineProposal) && styles.actionDisabled,
                          pressed && !isUpdatingProposal && styles.pressed,
                        ]}
                      >
                        <Text style={styles.declineProposalBtnText}>Decline proposal</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}

                {isExpanded ? (
                  <View style={styles.expandedSection} testID={`booking-expanded-${booking.referenceCode}`}>
                    <View style={styles.helperRow}>
                      <Image
                        source={booking.helper.image}
                        resizeMode="cover"
                        style={[
                          styles.helperAvatar,
                          { backgroundColor: booking.helper.color },
                        ]}
                        accessibilityLabel={`${booking.helper.name} portrait`}
                      />
                      <View style={styles.helperMeta}>
                        <Text style={styles.helperName} numberOfLines={1}>
                          {booking.helper.name}
                        </Text>
                        <Text style={styles.helperArea} numberOfLines={1}>
                          Assistant · {booking.helper.publicAreaLabel}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.detailsGrid}>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailKey}>Reference</Text>
                        <Text style={styles.detailVal} selectable>
                          {booking.referenceCode}
                        </Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailKey}>Meeting</Text>
                        <View style={styles.detailValWithIcon}>
                          <MeetingModeIcon mode={booking.meetingMode} />
                          <Text style={styles.detailVal}>{meetingLabel}</Text>
                        </View>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailKey}>Rate & duration</Text>
                        <Text style={styles.detailVal}>
                          {formatKrw(booking.hourlyRateKrw)}/hr ×{' '}
                          {formatDuration(booking.durationMinutes)}
                        </Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailKey}>Payment</Text>
                        <Text style={styles.detailVal}>
                          {paymentInfo.label}
                          {booking.refundStatus === 'requested'
                            ? ' · Refund requested'
                            : booking.refundStatus === 'refunded' &&
                                booking.paymentStatus !== 'refunded'
                              ? ' · Refunded'
                              : ''}
                        </Text>
                      </View>
                      {booking.cancellationReason ? (
                        <View style={styles.detailRow}>
                          <Text style={styles.detailKey}>Note</Text>
                          <Text style={styles.detailVal}>{booking.cancellationReason}</Text>
                        </View>
                      ) : null}
                    </View>

                    {showTransfer ? (
                      <View style={styles.transferBox}>
                        <View style={styles.transferHeaderRow}>
                          <Landmark size={14} color={colors.blue} strokeWidth={1.8} />
                          <Text style={styles.transferHeaderLabel}>
                            K-Assist bank transfer instructions
                          </Text>
                        </View>
                        {bankSettingsState === 'loading' ? (
                          <Text style={styles.transferNote}>Loading verified bank transfer details…</Text>
                        ) : bankSettingsState.status === 'ready' ? (
                          <>
                            <View style={styles.transferRow}>
                              <Text style={styles.transferKey}>Bank</Text>
                              <Text style={styles.transferValue}>{bankSettingsState.settings.bankName}</Text>
                            </View>
                            <View style={styles.transferRow}>
                              <Text style={styles.transferKey}>Account</Text>
                              <Text style={styles.transferValue} selectable>
                                {bankSettingsState.settings.accountNumber}
                              </Text>
                            </View>
                            <View style={styles.transferRow}>
                              <Text style={styles.transferKey}>Holder</Text>
                              <Text style={styles.transferValue}>{bankSettingsState.settings.accountHolder}</Text>
                            </View>
                            <View style={styles.transferRow}>
                              <Text style={styles.transferKey}>Amount</Text>
                              <Text style={styles.transferValue}>
                                {formatKrw(booking.quotedPriceKrw)}
                              </Text>
                            </View>
                            <View style={styles.transferRow}>
                              <Text style={styles.transferKey}>Transfer memo</Text>
                              <Text style={[styles.transferValue, styles.transferMemo]} selectable>
                                {booking.referenceCode}
                              </Text>
                            </View>
                            <Text style={styles.transferNote}>{bankSettingsState.settings.note}</Text>
                          </>
                        ) : (
                          <>
                            <Text style={styles.transferNote}>
                              {bankSettingsState.reason === 'load_failed'
                                ? 'Bank transfer details could not be loaded right now. Your booking is saved — tap Retry below.'
                                : 'Bank transfer instructions are currently unavailable while payment details are being configured. Your booking is preserved.'}
                            </Text>
                            <Pressable
                              accessibilityRole="button"
                              onPress={() => void loadBankSettings()}
                              style={({ pressed }) => [styles.transferRetryBtn, pressed && styles.pressed]}
                            >
                              <Text style={styles.transferRetryBtnText}>Retry</Text>
                            </Pressable>
                          </>
                        )}
                      </View>
                    ) : null}

                    {showCancel || onMessageAssistant ? (
                      <View style={styles.actionsRow}>
                        {onMessageAssistant ? (
                          <Pressable
                            testID={`booking-message-btn-${booking.referenceCode}`}
                            accessibilityRole="button"
                            accessibilityLabel={`Message ${booking.helper.name}`}
                            onPress={() => onMessageAssistant(booking)}
                            style={({ pressed }) => [styles.messageButton, pressed && styles.pressed]}
                          >
                            <MessageCircle size={14} color={colors.blue} strokeWidth={2} />
                            <Text style={styles.messageButtonText}>Message assistant</Text>
                          </Pressable>
                        ) : null}
                        {showCancel ? (
                          <Pressable
                            accessibilityRole="button"
                            disabled={isCancelling}
                            onPress={() => handleRequestCancel(booking)}
                            style={({ pressed }) => [
                              styles.cancelButton,
                              isCancelling && styles.cancelButtonDisabled,
                              pressed && !isCancelling && styles.pressed,
                            ]}
                          >
                            <Text style={styles.cancelButtonText}>
                              {isCancelling ? 'Cancelling...' : 'Cancel booking'}
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
      {actionError ? (
        <View style={{ marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' }}>
          <Text style={{ color: '#991B1B', fontFamily: 'Manrope_600SemiBold', fontSize: 13 }}>{actionError}</Text>
        </View>
      ) : null}
      {cancelConfirmBooking ? (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={() => setCancelConfirmBooking(null)}
        >
          <View style={{ flex: 1, backgroundColor: 'rgba(24,49,91,0.45)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
            <View style={{ width: '100%', maxWidth: 380, backgroundColor: colors.white, borderRadius: 18, padding: 20, gap: 12 }}>
              <Text style={{ fontFamily: 'Manrope_800ExtraBold', fontSize: 18, color: colors.navy }}>Cancel booking?</Text>
              <Text style={{ fontFamily: 'Manrope_500Medium', fontSize: 14, lineHeight: 20, color: colors.muted }}>
                {`This will cancel your reservation with ${cancelConfirmBooking.helper.name} and release the time.${cancelConfirmBooking.paymentStatus === 'confirmed' ? ' Your payment is already verified; cancelling will flag this booking for manual refund review.' : ''}`}
              </Text>
              <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end', marginTop: 4 }}>
                <Pressable
                  testID="cancel-booking-keep-btn"
                  accessibilityRole="button"
                  onPress={() => setCancelConfirmBooking(null)}
                  style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.line }}
                >
                  <Text style={{ fontFamily: 'Manrope_700Bold', fontSize: 13, color: colors.navy }}>Keep booking</Text>
                </Pressable>
                <Pressable
                  testID="cancel-booking-confirm-btn"
                  accessibilityRole="button"
                  onPress={() => {
                    const target = cancelConfirmBooking;
                    setCancelConfirmBooking(null);
                    runCancelBooking(target);
                  }}
                  style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, backgroundColor: '#DC2626' }}
                >
                  <Text style={{ fontFamily: 'Manrope_700Bold', fontSize: 13, color: colors.white }}>Cancel booking</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 108,
  },
  headingBlock: {
    marginBottom: 20,
  },
  eyebrow: {
    color: colors.blue,
    fontSize: 11,
    letterSpacing: 1.2,
    fontFamily: 'Manrope_800ExtraBold',
  },
  title: {
    color: colors.navy,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.7,
    fontFamily: 'Manrope_800ExtraBold',
    marginTop: 4,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: 'Manrope_500Medium',
    marginTop: 8,
  },
  loadingState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 12,
  },
  loadingText: {
    color: colors.muted,
    fontSize: 13,
    fontFamily: 'Manrope_500Medium',
  },
  errorCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    padding: 20,
    marginBottom: 12,
  },
  errorTitle: {
    color: colors.navy,
    fontSize: 15,
    fontFamily: 'Manrope_700Bold',
  },
  errorCopy: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'Manrope_500Medium',
    marginTop: 4,
  },
  retryButton: {
    marginTop: 16,
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonText: {
    color: colors.blue,
    fontSize: 13,
    fontFamily: 'Manrope_700Bold',
  },
  emptyCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    padding: 20,
    alignItems: 'center',
  },
  emptyIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.pale,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    color: colors.navy,
    fontSize: 16,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: -0.2,
  },
  emptyCopy: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'Manrope_500Medium',
    textAlign: 'center',
    marginTop: 6,
  },
  primaryButton: {
    marginTop: 20,
    width: '100%',
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: colors.white,
    fontSize: 14,
    fontFamily: 'Manrope_700Bold',
  },
  list: {
    gap: 12,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    padding: 16,
  },
  cardHighlighted: {
    borderColor: colors.blue,
  },
  summaryPressable: {
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  serviceLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  serviceIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceMeta: {
    flex: 1,
    gap: 2,
  },
  serviceName: {
    color: colors.navy,
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Manrope_700Bold',
  },
  assistantSubtitle: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Manrope_500Medium',
  },
  priceWrap: {
    alignItems: 'flex-end',
  },
  price: {
    color: colors.navy,
    fontSize: 15,
    fontFamily: 'Manrope_800ExtraBold',
  },
  approxPrice: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 15,
    fontFamily: 'Manrope_500Medium',
    marginTop: 1,
  },
  chevronWrap: {
    marginLeft: 2,
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  pillText: {
    fontSize: 11,
    fontFamily: 'Manrope_700Bold',
  },
  summaryScheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  scheduleText: {
    flex: 1,
    color: colors.navy,
    fontSize: 12,
    lineHeight: 17,
    fontFamily: 'Manrope_600SemiBold',
  },
  proposalBox: {
    marginTop: 12,
    backgroundColor: '#EFF5FF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#C7DCFE',
    padding: 12,
    gap: 8,
  },
  proposalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  proposalTitle: {
    color: '#1E40AF',
    fontSize: 13,
    fontFamily: 'Manrope_700Bold',
    flex: 1,
  },
  proposalTime: {
    color: colors.navy,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Manrope_700Bold',
  },
  proposalNote: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    fontFamily: 'Manrope_500Medium',
  },
  proposalActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  acceptProposalBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  acceptProposalBtnText: {
    color: colors.white,
    fontSize: 12,
    fontFamily: 'Manrope_700Bold',
  },
  declineProposalBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  declineProposalBtnText: {
    color: colors.navy,
    fontSize: 12,
    fontFamily: 'Manrope_700Bold',
  },
  actionDisabled: {
    opacity: 0.55,
  },
  expandedSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEF1F6',
    gap: 12,
  },
  helperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  helperAvatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
  },
  helperMeta: {
    flex: 1,
    gap: 1,
  },
  helperName: {
    color: colors.navy,
    fontSize: 14,
    lineHeight: 18,
    fontFamily: 'Manrope_700Bold',
  },
  helperArea: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Manrope_500Medium',
  },
  detailsGrid: {
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  detailKey: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    fontFamily: 'Manrope_500Medium',
  },
  detailValWithIcon: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
  },
  detailVal: {
    flexShrink: 1,
    color: colors.navy,
    fontSize: 12,
    lineHeight: 17,
    fontFamily: 'Manrope_600SemiBold',
    textAlign: 'right',
  },
  transferBox: {
    backgroundColor: '#EFEDE7',
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  transferHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  transferHeaderLabel: {
    color: colors.navy,
    fontSize: 12,
    fontFamily: 'Manrope_700Bold',
  },
  transferRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  transferKey: {
    color: colors.muted,
    fontSize: 12,
    fontFamily: 'Manrope_500Medium',
  },
  transferValue: {
    color: colors.navy,
    fontSize: 12,
    fontFamily: 'Manrope_700Bold',
    textAlign: 'right',
    flexShrink: 1,
  },
  transferMemo: {
    color: colors.blue,
  },
  transferNote: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    fontFamily: 'Manrope_400Regular',
    marginTop: 4,
  },
  transferRetryBtn: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#D6E0F5',
  },
  transferRetryBtnText: {
    color: colors.blue,
    fontSize: 12,
    fontFamily: 'Manrope_700Bold',
  },
  actionsRow: {
    paddingTop: 4,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
  },
  messageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C7DCFE',
    backgroundColor: colors.pale,
    justifyContent: 'center',
  },
  messageButtonText: {
    color: colors.blue,
    fontSize: 12,
    fontFamily: 'Manrope_700Bold',
  },
  cancelButton: {
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonDisabled: {
    opacity: 0.6,
  },
  cancelButtonText: {
    color: '#991B1B',
    fontSize: 12,
    fontFamily: 'Manrope_700Bold',
  },
  pressed: {
    opacity: 0.85,
  },
});
