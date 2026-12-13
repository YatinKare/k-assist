import { useEffect, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { colors } from '../data';
import { canCompleteBooking } from '../lib/assistantDashboard';
import {
  acceptBooking, cancelBookingAsAssistant, declineBooking, fetchAssistantBookings, markBookingCompleted,
  proposeAlternativeTime, type BookingRecord,
} from '../lib/bookingApi';
import {
  formatBookingStatus, formatKrw, formatKstDateChip, formatKstFullDate, formatKstTimeRange, formatMeetingMode,
  formatPaymentStatus, formatPayoutStatus,
} from '../lib/format';
import type { BookingSession } from '../lib/supabase';
import { ServiceIcon } from '../ui';
import {
  Action, Badge, DashboardModal, ErrorText, Field, LoadStatus, SectionScroll, errorMessage, styles,
  useDashboardData,
} from './DashboardControls';

type BookingAction = (booking: BookingRecord) => Promise<BookingRecord>;
type Edit = { booking: BookingRecord; type: 'propose' | 'cancel' | 'decline' };
const HALF_HOUR = 30 * 60_000;
const KOREA_TIMEZONE = 'Asia/Seoul';

export default function AssistantRequests({ session, onMessage }: {
  session: BookingSession;
  onMessage: (client: { id: string; name: string }) => void;
}) {
  const { data, setData, loading, error, refresh } = useDashboardData(fetchAssistantBookings, session);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const updateBooking = async (booking: BookingRecord, action: BookingAction) => {
    if (busy || loading) return;
    setBusy(true);
    setActionError('');
    try {
      const updated = await action(booking);
      if (!session.signal.aborted) {
        setData(rows => rows?.map(row => row.id === updated.id ? updated : row));
        setEdit(null);
      }
    } catch (err) {
      if (!session.signal.aborted) setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const submitEdit = (note: string, start: Date, duration: number) => {
    if (!edit) return;
    const { booking, type } = edit;
    const proposedEnd = new Date(start.getTime() + duration * 60_000);
    void updateBooking(booking, item => {
      if (type === 'cancel') return cancelBookingAsAssistant(item.id, session, note);
      if (type === 'decline') return declineBooking(item.id, session, note);
      return proposeAlternativeTime(item.id, start.toISOString(), proposedEnd.toISOString(), note, session);
    });
  };

  const sortPriority = { pending: 0, confirmed: 1, in_progress: 1, completed: 2, declined: 2, cancelled: 2 };
  const sorted = [...(data ?? [])].sort((a, b) => sortPriority[a.status] - sortPriority[b.status]);

  return (
    <SectionScroll refreshing={loading && !!data} onRefresh={() => { if (!busy && !edit) void refresh(); }}>
      <LoadStatus error={error} loading={loading && !data} refresh={refresh} />
      {data?.length === 0 && <Text style={styles.meta}>New requests and past bookings will appear here.</Text>}
      {sorted.map(booking => (
        <BookingCard
          key={booking.id}
          booking={booking}
          expanded={booking.id === expanded}
          disabled={loading || busy}
          error={edit ? '' : actionError}
          onExpand={() => {
            setActionError('');
            setExpanded(current => current === booking.id ? null : booking.id);
          }}
          onEdit={type => { setActionError(''); setEdit({ type, booking }); }}
          onAccept={() => void updateBooking(booking, item => acceptBooking(item.id, session))}
          onMessage={() => onMessage({ id: booking.seekerId, name: booking.seeker?.name || 'Client' })}
          onComplete={() => {
            if (canCompleteBooking(booking)) {
              void updateBooking(booking, item => markBookingCompleted(item.id, session));
            }
          }}
        />
      ))}
      {edit && (
        <BookingEdit
          edit={edit}
          busy={busy}
          error={actionError}
          close={() => { setEdit(null); setActionError(''); }}
          submit={submitEdit}
        />
      )}
    </SectionScroll>
  );
}

function useCompletionGate(booking: BookingRecord, expanded: boolean) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!expanded || (booking.status !== 'confirmed' && booking.status !== 'in_progress')) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      clearTimeout(timer);
      const current = Date.now();
      setNow(current);
      const remaining = Date.parse(booking.scheduledEnd) - current;
      if (remaining > 0) timer = setTimeout(update, Math.min(remaining, 2_147_483_647));
    };
    update();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') update();
    });
    return () => { clearTimeout(timer); subscription.remove(); };
  }, [booking.scheduledEnd, booking.status, expanded]);
  return canCompleteBooking(booking, now);
}

function BookingCard({
  booking, expanded, disabled, error, onExpand, onEdit, onAccept, onMessage, onComplete,
}: {
  booking: BookingRecord;
  expanded: boolean;
  disabled: boolean;
  error: string;
  onExpand: () => void;
  onEdit: (type: Edit['type']) => void;
  onAccept: () => void;
  onMessage: () => void;
  onComplete: () => void;
}) {
  const canComplete = useCompletionGate(booking, expanded);
  const pending = booking.status === 'pending';
  const confirmed = booking.status === 'confirmed';
  const completable = confirmed || booking.status === 'in_progress';
  const Chevron = expanded ? ChevronUp : ChevronDown;

  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} style={[styles.row, localStyles.summary]} onPress={onExpand}>
        <View style={styles.icon}><ServiceIcon name={booking.service.icon} size={18} color={colors.blue} /></View>
        <View style={styles.fill}>
          <Text style={styles.label}>{booking.service.name}</Text>
          <Text style={styles.meta}>{booking.seeker?.name || 'Client'} · {formatKstDateChip(booking.scheduledStart).label}</Text>
        </View>
        <Badge {...formatBookingStatus(booking.status)} />
        <Chevron size={15} color={colors.muted} />
      </Pressable>
      {expanded && (
        <View style={[styles.divider, localStyles.details]}>
          <Text style={styles.detail}>
            {formatKstFullDate(booking.scheduledStart)} · {formatKstTimeRange(booking.scheduledStart, booking.scheduledEnd)} · {booking.durationMinutes} min
          </Text>
          <Text style={styles.detail}>
            {[formatMeetingMode(booking.meetingMode), booking.meetingLocation].filter(Boolean).join(' · ')}
          </Text>
          {booking.seekerNotes && <Text style={styles.meta}>Client note · {booking.seekerNotes}</Text>}
          <View style={styles.actions}>
            <Text style={styles.detail}>Total {formatKrw(booking.quotedPriceKrw)}</Text>
            <Text style={styles.label}>Your payout {formatKrw(booking.assistantPayoutKrw)} ({100 - booking.commissionRateBps / 100}%)</Text>
          </View>
          <View style={styles.actions}>
            <Badge {...formatPaymentStatus(booking.paymentStatus)} />
            <Badge {...formatPayoutStatus(booking.payoutStatus)} />
          </View>
          {booking.proposedStart && booking.proposedEnd && (
            <View style={localStyles.proposal}>
              <Text style={styles.label}>{booking.proposedBy === 'assistant' ? 'Awaiting client response' : 'Client time proposal'}</Text>
              <Text style={styles.detail}>
                {formatKstFullDate(booking.proposedStart)} · {formatKstTimeRange(booking.proposedStart, booking.proposedEnd)}
              </Text>
              {booking.proposalNote && <Text style={styles.meta}>{booking.proposalNote}</Text>}
            </View>
          )}
          {booking.cancellationReason && <Text style={styles.meta}>Reason · {booking.cancellationReason}</Text>}
          <ErrorText message={error} />
          <View style={styles.actions}>
            {pending && <Action label="Accept" primary onPress={onAccept} disabled={disabled} />}
            {pending && <Action label="Decline" onPress={() => onEdit('decline')} disabled={disabled} />}
            {(pending || confirmed) && <Action label="Propose time" onPress={() => onEdit('propose')} disabled={disabled} />}
            <Action label="Message" onPress={onMessage} disabled={disabled} />
            {confirmed && <Action label="Cancel booking" destructive onPress={() => onEdit('cancel')} disabled={disabled} />}
            {completable && <Action label="Mark completed" primary onPress={onComplete} disabled={disabled || !canComplete} />}
          </View>
          {completable && !canComplete && <Text style={styles.meta}>Available after session ends</Text>}
        </View>
      )}
    </View>
  );
}

function BookingEdit({ edit, busy, error, close, submit }: {
  edit: Edit;
  busy: boolean;
  error: string;
  close: () => void;
  submit: (note: string, start: Date, duration: number) => void;
}) {
  const { booking, type } = edit;
  const [note, setNote] = useState(type === 'propose' ? booking.proposalNote ?? '' : '');
  const [start, setStart] = useState(() => new Date(HALF_HOUR * Math.ceil(
    Math.max(Date.now(), Date.parse(booking.proposedStart ?? booking.scheduledStart)) / HALF_HOUR,
  )));
  const [duration, setDuration] = useState(Math.max(30, Math.round(booking.durationMinutes / 30) * 30));
  const [picker, setPicker] = useState<'date' | 'time' | null>(null);
  const [validation, setValidation] = useState('');
  const isProposal = type === 'propose';
  const title = isProposal ? 'Propose a new time' : type === 'cancel' ? 'Cancel booking?' : 'Decline request?';

  const updateStart = (selected: Date) => {
    setValidation('');
    setStart(new Date(Math.floor(selected.getTime() / 60_000) * 60_000));
  };
  const renderPicker = (mode: 'date' | 'time') => (
    <DateTimePicker
      value={start}
      mode={mode}
      display={Platform.OS === 'ios' ? 'compact' : 'default'}
      timeZoneName={KOREA_TIMEZONE}
      minuteInterval={mode === 'time' ? 30 : undefined}
      minimumDate={mode === 'date' ? new Date() : undefined}
      onChange={(event, selection) => {
        if (Platform.OS === 'android') setPicker(null);
        if (event.type === 'set' && selection) updateStart(selection);
      }}
    />
  );

  return (
    <DashboardModal title={title} onClose={close} busy={busy}>
      {!isProposal && (
        <Text style={styles.detail}>
          {booking.seeker?.name || 'The client'} will see this booking as {type === 'cancel' ? 'cancelled' : 'declined'}.
        </Text>
      )}
      {isProposal && (
        <>
          <Text style={styles.detail}>New start time (KST, on the hour or half hour)</Text>
          {Platform.OS === 'ios' && <View style={styles.actions}>{renderPicker('date')}{renderPicker('time')}</View>}
          {Platform.OS === 'android' && (
            <View style={styles.actions}>
              <Action label={formatKstFullDate(start.toISOString())} onPress={() => setPicker('date')} disabled={busy} />
              <Action label={new Intl.DateTimeFormat('en-GB', { timeZone: KOREA_TIMEZONE, hour: '2-digit', minute: '2-digit' }).format(start)} onPress={() => setPicker('time')} disabled={busy} />
              {picker && renderPicker(picker)}
            </View>
          )}
          {Platform.OS === 'web' && (
            <View style={styles.actions}>
              <Text style={styles.detail}>{formatKstFullDate(start.toISOString())}</Text>
              <Action label="Start 30 min earlier" onPress={() => updateStart(new Date(start.getTime() - HALF_HOUR))} disabled={busy} />
              <Action label="Start 30 min later" onPress={() => updateStart(new Date(start.getTime() + HALF_HOUR))} disabled={busy} />
              <Text style={styles.detail}>{formatKstTimeRange(start.toISOString(), new Date(start.getTime() + duration * 60_000).toISOString())}</Text>
            </View>
          )}
          <View style={styles.actions}>
            <Action label="−30 min" onPress={() => setDuration(value => value - 30)} disabled={busy || duration === 30} />
            <Text style={styles.label} accessibilityLiveRegion="polite">{duration} min duration</Text>
            <Action label="+30 min" onPress={() => setDuration(value => value + 30)} disabled={busy} />
          </View>
        </>
      )}
      <Field label={isProposal ? 'Note (optional)' : 'Reason (optional)'} value={note} onChangeText={setNote} multiline editable={!busy} />
      <ErrorText message={validation || error} />
      <Action
        primary={isProposal}
        destructive={!isProposal}
        disabled={busy}
        label={busy ? 'Saving…' : isProposal ? 'Send proposal' : type === 'cancel' ? 'Confirm cancellation' : 'Confirm decline'}
        onPress={() => {
          if (isProposal && start.getTime() <= Date.now()) {
            setValidation('Choose a start time in the future.');
            return;
          }
          if (isProposal && start.getTime() % HALF_HOUR !== 0) {
            setValidation('Choose a time ending in :00 or :30.');
            return;
          }
          submit(note, start, duration);
        }}
      />
    </DashboardModal>
  );
}

const localStyles = StyleSheet.create({
  summary: { minHeight: 44 },
  details: { gap: 6 },
  proposal: { backgroundColor: colors.pale, borderRadius: 9, padding: 8, gap: 3 },
});
