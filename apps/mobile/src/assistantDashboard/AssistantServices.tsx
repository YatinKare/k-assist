import { useState } from 'react';
import { Switch, Text, View } from 'react-native';
import WeeklyAvailabilityEditor from '../components/WeeklyAvailabilityEditor';
import { colors } from '../data';
import {
  fetchAssistantHours, fetchAssistantListings, saveAssistantHours, setAssistantListingActive,
  type AssistantListing,
} from '../lib/assistantDashboardApi';
import { formatKrw } from '../lib/format';
import type { BookingSession } from '../lib/supabase';
import { ServiceIcon } from '../ui';
import { Action, ErrorText, LoadStatus, SectionScroll, errorMessage, styles, useDashboardData } from './DashboardControls';

type Hours = Awaited<ReturnType<typeof fetchAssistantHours>>;

export default function AssistantServices({ session, onRefreshCatalog }: {
  session: BookingSession;
  onRefreshCatalog?: () => Promise<void> | void;
}) {
  const listings = useDashboardData(fetchAssistantListings, session);
  const hours = useDashboardData(fetchAssistantHours, session);
  const [draft, setDraft] = useState<Hours>();
  const [savingListings, setSavingListings] = useState<string | null>(null);
  const [listingError, setListingError] = useState('');
  const [savingHours, setSavingHours] = useState(false);
  const [hoursError, setHoursError] = useState('');
  const [hoursSaved, setHoursSaved] = useState(false);
  const schedule = draft ?? hours.data;

  const toggle = async (listing: AssistantListing, next: boolean) => {
    setSavingListings(listing.id);
    setListingError('');
    try {
      const is_active = await setAssistantListingActive(listing.id, next, session);
      if (!session.signal.aborted) {
        listings.setData(rows => rows?.map(row => row.id === listing.id ? { ...row, is_active } : row));
        await onRefreshCatalog?.();
      }
    } catch (err) {
      if (!session.signal.aborted) setListingError(errorMessage(err));
    } finally {
      setSavingListings(null);
    }
  };

  const save = async () => {
    if (!draft || savingHours) return;
    setHoursError('');
    setSavingHours(true);
    try {
      await saveAssistantHours(draft.windows, draft.exclusions, session);
      if (!session.signal.aborted) {
        hours.setData(draft);
        setDraft(undefined);
        setHoursSaved(true);
      }
    } catch (err) {
      if (!session.signal.aborted) setHoursError(errorMessage(err));
    } finally {
      setSavingHours(false);
    }
  };

  const changeSchedule = (next: Hours) => {
    setHoursSaved(false);
    setDraft(next);
  };

  return (
    <SectionScroll
      refreshing={(listings.loading && !!listings.data) || (hours.loading && !!hours.data)}
      onRefresh={() => {
        if (!savingListings) void listings.refresh();
        if (!savingHours && !draft) void hours.refresh();
      }}
    >
      <Text accessibilityRole="header" style={styles.heading}>Services</Text>
      <LoadStatus loading={listings.loading && !listings.data} error={listings.error} refresh={listings.refresh} />
      <ErrorText message={listingError} />
      {listings.data?.length === 0 && <Text style={styles.meta}>You have no approved services yet.</Text>}
      {listings.data?.map(listing => {
        const modes = [
          listing.meeting_modes.includes('in_person') ? 'In person' : '',
          listing.meeting_modes.some(mode => mode !== 'in_person') ? 'Online' : '',
        ].filter(Boolean).join(' · ');
        return (
          <View key={listing.id} style={[styles.card, styles.row]}>
            <View style={styles.icon}><ServiceIcon name={listing.services?.icon_name ?? ''} size={18} color={colors.blue} /></View>
            <View style={styles.fill}>
              <Text style={styles.label}>{listing.services?.name ?? 'Service'}</Text>
              <Text style={styles.meta}>{formatKrw(listing.price_krw)}/hr · {modes}</Text>
            </View>
            <Text style={styles.meta}>{listing.is_active ? 'Active' : 'Paused'}</Text>
            <Switch
              value={listing.is_active}
              accessibilityLabel={`${listing.services?.name ?? 'Service'} active`}
              disabled={!!savingListings || listings.loading}
              onValueChange={next => void toggle(listing, next)}
              trackColor={{ true: colors.blue }}
            />
          </View>
        );
      })}
      <Text accessibilityRole="header" style={styles.heading}>Weekly availability</Text>
      <LoadStatus loading={hours.loading && !schedule} error={hours.error} refresh={hours.refresh} />
      {schedule && (
        <View style={styles.card}>
          <WeeklyAvailabilityEditor
            windows={schedule.windows}
            exclusions={schedule.exclusions}
            onChangeWindows={windows => { if (!savingHours) changeSchedule({ ...schedule, windows }); }}
            onChangeExclusions={exclusions => { if (!savingHours) changeSchedule({ ...schedule, exclusions }); }}
            showExclusionReason={false}
          />
          <ErrorText message={hoursError} />
          {hoursSaved && <Text accessibilityLiveRegion="polite" style={styles.meta}>Hours and date exclusions saved.</Text>}
          <Action label={savingHours ? 'Saving…' : 'Save hours'} disabled={!draft || savingHours || hours.loading} primary onPress={() => void save()} />
        </View>
      )}
    </SectionScroll>
  );
}
