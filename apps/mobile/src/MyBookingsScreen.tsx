import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  Landmark,
  MapPin,
  MessageCircle,
  Video,
} from 'lucide-react-native';
import { colors } from './data';
import { BANK_TRANSFER_DETAILS } from './lib/bankTransfer';
import type { BookingRecord, MeetingMode } from './lib/bookingApi';
import {
  formatApproxHomeCurrency,
  formatBookingStatus,
  formatKrw,
  formatKstFullDate,
  formatKstTimeRange,
  formatMeetingMode,
  formatPaymentStatus,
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
  onBrowseServices,
}: MyBookingsScreenProps) {
  const { currency } = useCurrency();
  const [expandedOverrides, setExpandedOverrides] = useState<Record<string, boolean>>({});
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const defaultExpandedId = useMemo(() => {
    if (highlightBookingId) {
      const highlighted = bookings.find(
        booking => booking.id === highlightBookingId && shouldShowBankTransfer(booking),
      );
      if (highlighted) {
        return highlighted.id;
      }
    }
    return bookings.find(shouldShowBankTransfer)?.id ?? null;
  }, [bookings, highlightBookingId]);

  const handleToggleTransfer = (bookingId: string, currentlyExpanded: boolean) => {
    setExpandedOverrides(prev => ({
      ...prev,
      [bookingId]: !currentlyExpanded,
    }));
  };

  const handleRequestCancel = (booking: BookingRecord) => {
    if (cancellingId === booking.id) {
      return;
    }
    Alert.alert(
      'Cancel booking?',
      'This will cancel your reservation and release the time slot.',
      [
        { text: 'Keep booking', style: 'cancel' },
        {
          text: 'Cancel reservation',
          style: 'destructive',
          onPress: () => {
            setCancellingId(booking.id);
            void onCancelBooking(booking)
              .catch(error => {
                Alert.alert(
                  'Couldn’t cancel booking',
                  error instanceof Error ? error.message : 'Please try again.',
                );
              })
              .finally(() => {
                setCancellingId(current => (current === booking.id ? null : current));
              });
          },
        },
      ],
    );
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
        <Text style={styles.eyebrow}>YOUR RESERVATIONS</Text>
        <Text style={styles.title}>My bookings</Text>
        <Text style={styles.subtitle}>
          Track your helper appointments and transfer details.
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
            Choose a service and reserve a time with a local helper in Busan.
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
          {bookings.map(booking => {
            const isHighlighted = highlightBookingId === booking.id;
            const statusInfo = formatBookingStatus(booking.status);
            const paymentInfo = formatPaymentStatus(booking.paymentStatus);
            const showTransfer = shouldShowBankTransfer(booking);
            const isTransferExpanded =
              expandedOverrides[booking.id] ?? booking.id === defaultExpandedId;
            const showCancel = canCancelBooking(booking);
            const isCancelling = cancellingId === booking.id;
            const meetingLabel = booking.meetingLocation
              ? `${formatMeetingMode(booking.meetingMode)} · ${booking.meetingLocation}`
              : formatMeetingMode(booking.meetingMode);
            const approxPrice = formatApproxHomeCurrency(booking.quotedPriceKrw, currency);

            return (
              <View
                key={booking.id}
                style={[styles.card, isHighlighted && styles.cardHighlighted]}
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
                      <Text style={styles.referenceCode} numberOfLines={1}>
                        {booking.referenceCode}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.priceWrap}>
                    <Text style={styles.price}>{formatKrw(booking.quotedPriceKrw)}</Text>
                    {approxPrice ? (
                      <Text style={styles.approxPrice}>{approxPrice}</Text>
                    ) : null}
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
                </View>

                <View style={styles.helperSection}>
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
                        {booking.helper.area}, Busan
                      </Text>
                    </View>
                  </View>

                  <View style={styles.scheduleList}>
                    <View style={styles.scheduleRow}>
                      <Calendar size={14} color={colors.muted} strokeWidth={1.8} />
                      <Text style={styles.scheduleText}>
                        {formatKstFullDate(booking.scheduledStart)} ·{' '}
                        {formatKstTimeRange(booking.scheduledStart, booking.scheduledEnd)}
                      </Text>
                    </View>
                    <View style={styles.scheduleRow}>
                      <MeetingModeIcon mode={booking.meetingMode} />
                      <Text style={styles.scheduleText}>{meetingLabel}</Text>
                    </View>
                  </View>
                </View>

                {showTransfer ? (
                  <View style={styles.transferSection}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded: isTransferExpanded }}
                      onPress={() => handleToggleTransfer(booking.id, isTransferExpanded)}
                      style={({ pressed }) => [
                        styles.transferToggle,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View style={styles.transferToggleLeft}>
                        <Landmark size={14} color={colors.blue} strokeWidth={1.8} />
                        <Text style={styles.transferToggleLabel}>Transfer details</Text>
                      </View>
                      {isTransferExpanded ? (
                        <ChevronUp size={16} color={colors.muted} strokeWidth={2} />
                      ) : (
                        <ChevronDown size={16} color={colors.muted} strokeWidth={2} />
                      )}
                    </Pressable>

                    {isTransferExpanded ? (
                      <View style={styles.transferBox}>
                        <View style={styles.transferRow}>
                          <Text style={styles.transferKey}>Bank</Text>
                          <Text style={styles.transferValue}>
                            {BANK_TRANSFER_DETAILS.bankName}
                          </Text>
                        </View>
                        <View style={styles.transferRow}>
                          <Text style={styles.transferKey}>Account</Text>
                          <Text style={styles.transferValue}>
                            {BANK_TRANSFER_DETAILS.accountNumber}
                          </Text>
                        </View>
                        <View style={styles.transferRow}>
                          <Text style={styles.transferKey}>Holder</Text>
                          <Text style={styles.transferValue}>
                            {BANK_TRANSFER_DETAILS.accountHolder}
                          </Text>
                        </View>
                        <View style={styles.transferRow}>
                          <Text style={styles.transferKey}>Memo</Text>
                          <Text style={[styles.transferValue, styles.transferMemo]}>
                            {booking.referenceCode}
                          </Text>
                        </View>
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {showCancel ? (
                  <View style={styles.actionsRow}>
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
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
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
    marginBottom: 24,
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
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  serviceLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
  referenceCode: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 15,
    fontFamily: 'Manrope_600SemiBold',
    letterSpacing: 0.3,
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
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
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
  helperSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEF1F6',
  },
  helperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  helperAvatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
  },
  helperMeta: {
    flex: 1,
    gap: 2,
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
  scheduleList: {
    gap: 6,
    marginTop: 10,
  },
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scheduleText: {
    flex: 1,
    color: colors.navy,
    fontSize: 12,
    lineHeight: 17,
    fontFamily: 'Manrope_500Medium',
  },
  transferSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEF1F6',
  },
  transferToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  transferToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  transferToggleLabel: {
    color: colors.navy,
    fontSize: 13,
    fontFamily: 'Manrope_700Bold',
  },
  transferBox: {
    marginTop: 10,
    backgroundColor: '#EFEDE7',
    borderRadius: 12,
    padding: 12,
    gap: 6,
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
  actionsRow: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEF1F6',
    flexDirection: 'row',
    justifyContent: 'flex-end',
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
