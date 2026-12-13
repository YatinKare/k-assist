import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import WeeklyAvailabilityEditor from '../components/WeeklyAvailabilityEditor';
import { colors } from '../data';
import {
  fetchAssistantHours,
  fetchAssistantListings,
  fetchPendingAssistantChanges,
  setAssistantListingActive,
  submitAssistantChange,
  type AssistantListing,
} from '../lib/assistantDashboardApi';
import { formatKstFullDate, formatKrw } from '../lib/format';
import type { BookingSession } from '../lib/supabase';
import type { Json } from '../types/database.types';
import { ServiceIcon } from '../ui';
import {
  Action,
  Badge,
  DashboardModal,
  ErrorText,
  Field,
  LoadStatus,
  SectionScroll,
  errorMessage,
  styles,
  useDashboardData,
} from './DashboardControls';

type Hours = Awaited<ReturnType<typeof fetchAssistantHours>>;

function sortWindows(windows: Hours['windows']) {
  return [...windows].sort(
    (a, b) => a.day_of_week - b.day_of_week || a.start_minute - b.start_minute || a.end_minute - b.end_minute,
  );
}

function sortExclusions(exclusions: Hours['exclusions']) {
  return [...exclusions].sort((a, b) => a.excluded_date.localeCompare(b.excluded_date));
}

export default function AssistantServices({
  session,
  onRefreshCatalog,
}: {
  session: BookingSession;
  onRefreshCatalog?: () => Promise<void> | void;
}) {
  const listings = useDashboardData(fetchAssistantListings, session);
  const hours = useDashboardData(fetchAssistantHours, session);
  const pendingChanges = useDashboardData(fetchPendingAssistantChanges, session);
  const [draft, setDraft] = useState<Hours>();
  const [savingListings, setSavingListings] = useState<string | null>(null);
  const [listingError, setListingError] = useState('');

  // Admin review confirmation modal for availability changes
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [explanation, setExplanation] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [submittingHours, setSubmittingHours] = useState(false);
  const [hoursError, setHoursError] = useState('');
  const [hoursSubmittedMsg, setHoursSubmittedMsg] = useState('');

  const schedule = draft ?? hours.data;
  const pendingAvailabilityRequests = (pendingChanges.data ?? []).filter(
    (req) => req.change_type === 'availability',
  );

  const toggle = async (listing: AssistantListing, next: boolean) => {
    setSavingListings(listing.id);
    setListingError('');
    try {
      const is_active = await setAssistantListingActive(listing.id, next, session);
      if (!session.signal.aborted) {
        listings.setData((rows) =>
          rows?.map((row) => (row.id === listing.id ? { ...row, is_active } : row)),
        );
        await onRefreshCatalog?.();
      }
    } catch (err) {
      if (!session.signal.aborted) setListingError(errorMessage(err));
    } finally {
      setSavingListings(null);
    }
  };

  const openSubmitHoursModal = () => {
    if (!draft || !hours.data) return;
    setHoursError('');
    setHoursSubmittedMsg('');
    setExplanation('');
    setConfirmed(false);
    setReviewModalOpen(true);
  };

  const submitHoursForReview = async () => {
    if (!draft || !hours.data || submittingHours) return;
    setHoursError('');
    setSubmittingHours(true);
    try {
      const previous = {
        weekly_availability: sortWindows(hours.data.windows) as unknown as Json,
        date_exclusions: sortExclusions(hours.data.exclusions) as unknown as Json,
      };
      const proposed = {
        weekly_availability: sortWindows(draft.windows) as unknown as Json,
        date_exclusions: sortExclusions(draft.exclusions) as unknown as Json,
      };
      const created = await submitAssistantChange(
        {
          type: 'availability',
          explanation,
          confirmed,
          previous,
          proposed,
        },
        session,
      );
      if (!session.signal.aborted) {
        pendingChanges.setData((current) => [created, ...(current ?? [])]);
        setDraft(undefined);
        setReviewModalOpen(false);
        setHoursSubmittedMsg(
          'Availability update submitted for admin review. Your previously approved schedule remains active until approved.',
        );
        void pendingChanges.refresh();
      }
    } catch (err) {
      if (!session.signal.aborted) setHoursError(errorMessage(err));
    } finally {
      setSubmittingHours(false);
    }
  };

  const changeSchedule = (next: Hours) => {
    setHoursSubmittedMsg('');
    setDraft(next);
  };

  return (
    <SectionScroll
      refreshing={
        (listings.loading && !!listings.data) ||
        (hours.loading && !!hours.data) ||
        (pendingChanges.loading && !!pendingChanges.data)
      }
      onRefresh={() => {
        if (!savingListings) void listings.refresh();
        if (!submittingHours && !draft) void hours.refresh();
        void pendingChanges.refresh();
      }}
    >
      <Text accessibilityRole="header" style={styles.heading}>Services</Text>
      <Text style={styles.meta}>
        Pause or reactivate approved listings immediately. Hourly rates are set by K-Assist admin.
      </Text>
      <LoadStatus loading={listings.loading && !listings.data} error={listings.error} refresh={listings.refresh} />
      <ErrorText message={listingError} />
      {listings.data?.length === 0 && <Text style={styles.meta}>You have no approved services yet.</Text>}
      {listings.data?.map((listing) => {
        const modes = [
          listing.meeting_modes.includes('in_person') ? 'In person' : '',
          listing.meeting_modes.some((mode) => mode !== 'in_person') ? 'Online' : '',
        ]
          .filter(Boolean)
          .join(' · ');
        return (
          <View key={listing.id} style={[styles.card, styles.row]}>
            <View style={styles.icon}>
              <ServiceIcon name={listing.services?.icon_name ?? ''} size={18} color={colors.blue} />
            </View>
            <View style={styles.fill}>
              <Text style={styles.label}>{listing.services?.name ?? 'Service'}</Text>
              <Text style={styles.meta}>
                {formatKrw(listing.price_krw)}/hr · {modes}
              </Text>
            </View>
            <Text style={styles.meta}>{listing.is_active ? 'Active' : 'Paused'}</Text>
            <Switch
              value={listing.is_active}
              accessibilityLabel={`${listing.services?.name ?? 'Service'} active`}
              disabled={!!savingListings || listings.loading}
              onValueChange={(next) => void toggle(listing, next)}
              trackColor={{ true: colors.blue }}
            />
          </View>
        );
      })}

      <Text accessibilityRole="header" style={styles.heading}>Weekly availability</Text>
      <Text style={styles.meta}>
        Schedule edits require admin review. Your previously approved hours stay live for bookings until approved.
      </Text>

      {pendingAvailabilityRequests.length > 0 && (
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.fill}>
              <Text style={styles.label}>Availability update pending review</Text>
              <Text style={styles.meta}>
                Submitted {formatKstFullDate(pendingAvailabilityRequests[0].created_at)} · Current approved schedule stays active.
              </Text>
            </View>
            <Badge label="Pending review" bg="#FEF3C7" fg="#92400E" />
          </View>
        </View>
      )}

      <LoadStatus loading={hours.loading && !schedule} error={hours.error} refresh={hours.refresh} />
      {schedule && (
        <View style={styles.card}>
          <WeeklyAvailabilityEditor
            windows={schedule.windows}
            exclusions={schedule.exclusions}
            onChangeWindows={(windows) => {
              if (!submittingHours) changeSchedule({ ...schedule, windows });
            }}
            onChangeExclusions={(exclusions) => {
              if (!submittingHours) changeSchedule({ ...schedule, exclusions });
            }}
            showExclusionReason={false}
          />
          {!!hoursSubmittedMsg && (
            <Text accessibilityLiveRegion="polite" style={styles.meta}>
              {hoursSubmittedMsg}
            </Text>
          )}
          <View style={styles.actions}>
            <Action
              label="Request availability update"
              disabled={!draft || submittingHours || hours.loading}
              primary
              onPress={openSubmitHoursModal}
            />
            {draft ? (
              <Action
                label="Discard edits"
                disabled={submittingHours}
                onPress={() => setDraft(undefined)}
              />
            ) : null}
          </View>
        </View>
      )}

      {reviewModalOpen && (
        <DashboardModal
          title="Request availability update"
          onClose={() => {
            setReviewModalOpen(false);
            setHoursError('');
          }}
          busy={submittingHours}
        >
          <Text style={styles.detail}>
            Your proposed weekly hours and date exclusions will be reviewed by K-Assist admin.
            Your current approved schedule stays live until approval.
          </Text>
          <Field
            label="Reason for change (required)"
            value={explanation}
            onChangeText={setExplanation}
            multiline
            editable={!submittingHours}
          />
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: confirmed }}
            disabled={submittingHours}
            onPress={() => setConfirmed((current) => !current)}
            style={[styles.card, styles.row]}
          >
            <Text style={localStyles.checkbox}>{confirmed ? '☑' : '☐'}</Text>
            <Text style={[styles.detail, styles.fill]}>
              I understand admin review is required and my approved schedule stays active until approval.
            </Text>
          </Pressable>
          <ErrorText message={hoursError} />
          <Action
            label={submittingHours ? 'Submitting…' : 'Submit for review'}
            primary
            onPress={() => void submitHoursForReview()}
            disabled={submittingHours}
          />
        </DashboardModal>
      )}
    </SectionScroll>
  );
}

const localStyles = StyleSheet.create({
  checkbox: { fontSize: 22, color: colors.blue },
});
