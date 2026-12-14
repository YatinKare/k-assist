import { useState } from 'react';
import { Image, Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import OperatingAreaMap from '../components/OperatingAreaMap';
import { CountryMultiSelector, LanguageMultiSelector } from '../components/PreferenceSelectors';
import { colors } from '../data';
import {
  countBioWords,
  deletePrivateAssistantHeadshot,
  isPrivateAvatarRef,
  isValidUploadedAvatarUrl,
  normalizeNationalityList,
  uploadAssistantHeadshot,
  type AssistantAccountState,
} from '../lib/assistantApplicationApi';
import { useResolvedAvatarUri } from '../lib/useResolvedAvatarUri';
import { CHANGE_REQUEST_LABELS, maskBankAccount, type AssistantChangeType } from '../lib/assistantDashboard';
import { fetchAssistantListings, fetchPendingAssistantChanges, submitAssistantChange } from '../lib/assistantDashboardApi';
import { formatKstFullDate, formatKrw } from '../lib/format';
import {
  computeApproximateCenter, OPERATING_RADII_KM, searchKoreaAddresses,
  type KoreaAddressSuggestion, type OperatingRadiusKm,
} from '../lib/operatingArea';
import type { BookingSession } from '../lib/supabase';
import type { MeetingMode, ServiceItem } from '../types';
import {
  Action, Badge, DashboardModal, ErrorText, Field, LoadStatus, SectionScroll, errorMessage, styles,
  useDashboardData,
} from './DashboardControls';

type ActiveAccount = AssistantAccountState & { profile: NonNullable<AssistantAccountState['profile']> };
type ChangeInput = Parameters<typeof submitAssistantChange>[0];
type ServiceChange = { service_id: string; meeting_modes: MeetingMode[] };

export default function AssistantProfile({ account, session, services, refreshAccount, accountError, accountLoading }: {
  account: AssistantAccountState;
  session: BookingSession;
  services: ServiceItem[];
  refreshAccount: () => Promise<void>;
  accountError: string;
  accountLoading: boolean;
}) {
  const requests = useDashboardData(fetchPendingAssistantChanges, session);
  const [editing, setEditing] = useState<AssistantChangeType | null>(null);
  const profile = account.profile;
  const payout = account.privateDetails;
  const maskedAccount = maskBankAccount(payout?.payoutAccountNumber);
  const pendingLabel = { label: 'Pending review', bg: '#FEF3C7', fg: '#92400E' };

  return (
    <SectionScroll
      refreshing={accountLoading || (requests.loading && !!requests.data)}
      onRefresh={() => { void refreshAccount(); void requests.refresh(); }}
    >
      <LoadStatus error={accountError} refresh={refreshAccount} />
      <LoadStatus error={requests.error} loading={requests.loading && !requests.data} refresh={requests.refresh} />
      {!!requests.data?.length && (
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>Change requests</Text>
          {requests.data.map(request => (
            <View key={request.id} style={styles.row}>
              <View style={styles.fill}>
                <Text style={styles.label}>{CHANGE_REQUEST_LABELS[request.change_type as AssistantChangeType]}</Text>
                <Text style={styles.meta}>{formatKstFullDate(request.created_at)}</Text>
              </View>
              <Badge {...pendingLabel} />
            </View>
          ))}
          <Text style={styles.meta}>Your approved profile remains live during review.</Text>
        </View>
      )}
      {profile && (
        <>
          <View style={styles.card}>
            <View style={styles.row}>
              <Text accessibilityRole="header" style={[styles.heading, styles.fill]}>Public profile</Text>
              <Action label="Request edit" onPress={() => setEditing('profile')} />
            </View>
            <Text style={styles.label}>{profile.displayName}</Text>
            {!!profile.tagline && <Text style={styles.detail}>{profile.tagline}</Text>}
            {!!profile.bio && <Text style={styles.detail}>{profile.bio}</Text>}
            {!!profile.nationalities.length && (
              <Text style={styles.meta}>Nationalities: {profile.nationalities.join(', ')}</Text>
            )}
            {!!profile.languages.length && <Text style={styles.meta}>{profile.languages.join(' · ')}</Text>}
          </View>
          <View style={styles.card}>
            <View style={styles.row}>
              <Text accessibilityRole="header" style={[styles.heading, styles.fill]}>Operating area</Text>
              <Action label="Request area change" onPress={() => setEditing('area')} />
            </View>
            <Text style={styles.meta}>{profile.publicAreaLabel || profile.area} · {profile.operatingRadiusKm} km radius</Text>
            {profile.publicAreaLat !== null && profile.publicAreaLng !== null && (
              <OperatingAreaMap
                lat={profile.publicAreaLat}
                lng={profile.publicAreaLng}
                label={profile.publicAreaLabel || profile.area}
                radiusKm={profile.operatingRadiusKm}
                height={126}
                showPrivacyCaption={false}
              />
            )}
          </View>
          <View style={styles.card}>
            <View style={styles.row}>
              <Text accessibilityRole="header" style={[styles.heading, styles.fill]}>Payout account</Text>
              <Action label="Request bank change" onPress={() => setEditing('payout')} />
            </View>
            <Text style={styles.detail}>
              {[payout?.payoutBankName, maskedAccount].filter(Boolean).join(' · ') || 'No payout account on file'}
            </Text>
          </View>
          <View style={[styles.card, styles.row]}>
            <Text accessibilityRole="header" style={[styles.heading, styles.fill]}>Services</Text>
            <Action label="Request service changes" onPress={() => setEditing('services')} />
          </View>
          {editing && (
            <ChangeForm
              type={editing}
              account={{ ...account, profile }}
              session={session}
              services={services}
              close={() => setEditing(null)}
              submitted={request => {
                requests.setData(current => [request, ...(current ?? [])]);
                setEditing(null);
                void requests.refresh();
              }}
            />
          )}
        </>
      )}
    </SectionScroll>
  );
}

function ChangeForm({ type, account, session, services, close, submitted }: {
  type: AssistantChangeType;
  account: ActiveAccount;
  session: BookingSession;
  services: ServiceItem[];
  close: () => void;
  submitted: (request: Awaited<ReturnType<typeof submitAssistantChange>>) => void;
}) {
  const [explanation, setExplanation] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { profile, privateDetails } = account;
  const [tagline, setTagline] = useState(profile.tagline);
  const [bio, setBio] = useState(profile.bio);
  const [proposedAvatarRef, setProposedAvatarRef] = useState<string>(profile.avatarUrl);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const resolvedProposedAvatar = useResolvedAvatarUri(proposedAvatarRef, session);
  const [selectedNationalities, setSelectedNationalities] = useState<string[]>(() =>
    normalizeNationalityList(profile.nationalities, profile.country),
  );
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(profile.languages);
  const [bank, setBank] = useState(privateDetails?.payoutBankName ?? '');
  const [holder, setHolder] = useState(privateDetails?.payoutAccountHolder ?? '');
  const [accountNumber, setAccountNumber] = useState('');
  const [radius, setRadius] = useState(profile.operatingRadiusKm);
  const [address, setAddress] = useState<KoreaAddressSuggestion>();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<KoreaAddressSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchMessage, setSearchMessage] = useState('');
  const listings = useDashboardData(fetchAssistantListings, session, type === 'services');
  const previousServices = listings.data?.map(row => ({
    service_id: row.service_id, meeting_modes: row.meeting_modes,
  }));
  const [serviceEdits, setServiceEdits] = useState<ServiceChange[]>();
  const serviceRows = serviceEdits ?? previousServices ?? [];
  const [addingService, setAddingService] = useState(false);

  const search = async () => {
    setSearching(true);
    setSearchMessage('');
    setResults([]);
    try {
      const matches = await searchKoreaAddresses(query, { signal: session.signal });
      if (session.signal.aborted) return;
      setResults(matches);
      if (!matches.length) setSearchMessage('No matches. Try a road name or district in Korea.');
    } catch {
      if (!session.signal.aborted) setSearchMessage('Address search failed. Please try again.');
    } finally {
      setSearching(false);
    }
  };

  const handlePickReplacementPhoto = async () => {
    if (uploadingPhoto || busy) return;
    setError('');
    Keyboard.dismiss();
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setError('Photo library access is required to upload a new headshot.');
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.82,
      });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      setUploadingPhoto(true);
      const uploadedRef = await uploadAssistantHeadshot(
        { uri: asset.uri, mimeType: asset.mimeType, fileSize: asset.fileSize },
        session,
        {
          previousAvatarRef: isPrivateAvatarRef(proposedAvatarRef) ? proposedAvatarRef : null,
          keepPrevious: false,
        },
      );
      setProposedAvatarRef(uploadedRef);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleClose = () => {
    if (isPrivateAvatarRef(proposedAvatarRef) && proposedAvatarRef !== profile.avatarUrl) {
      void deletePrivateAssistantHeadshot(proposedAvatarRef, session).catch(() => {});
    }
    close();
  };

  const collectChanges = (): Pick<ChangeInput, 'previous' | 'proposed'> => {
    if (type === 'profile') {
      const words = countBioWords(bio);
      if (words < 1 || words > 200) throw new Error('Enter a bio between 1 and 200 words.');
      if (!selectedNationalities.length) throw new Error('Select at least one nationality.');
      if (!selectedLanguages.length) throw new Error('Select at least one native or fluent language.');
      const prevNationalities = normalizeNationalityList(profile.nationalities, profile.country);
      const photoChanged =
        isValidUploadedAvatarUrl(proposedAvatarRef) && proposedAvatarRef !== profile.avatarUrl;
      return {
        previous: {
          tagline: profile.tagline,
          bio: profile.bio,
          nationalities: prevNationalities,
          languages: profile.languages,
          ...(photoChanged ? { avatar_url: profile.avatarUrl || null } : {}),
        },
        proposed: {
          tagline: tagline.trim(),
          bio: bio.trim(),
          nationalities: selectedNationalities,
          languages: selectedLanguages,
          ...(photoChanged ? { avatar_url: proposedAvatarRef } : {}),
        },
      };
    }
    if (type === 'payout') {
      const number = accountNumber.trim() || privateDetails?.payoutAccountNumber || '';
      if (!bank.trim() || !holder.trim() || !/^[\d -]+$/.test(number) || number.replace(/\D/g, '').length < 6) {
        throw new Error('Enter the bank, account holder, and a valid account number.');
      }
      return {
        previous: {
          payout_bank_name: privateDetails?.payoutBankName ?? null,
          payout_account_holder: privateDetails?.payoutAccountHolder ?? null,
          payout_account_number: privateDetails?.payoutAccountNumber ?? null,
        },
        proposed: {
          payout_bank_name: bank.trim(),
          payout_account_holder: holder.trim(),
          payout_account_number: number,
        },
      };
    }
    if (type === 'area') {
      const lat = address?.lat ?? privateDetails?.baseLat;
      const lng = address?.lng ?? privateDetails?.baseLng;
      const exact = address?.fullAddress ?? privateDetails?.privateKoreanAddress;
      if ((query.trim() && !address) || lat == null || lng == null || !exact) {
        throw new Error('Search for and select your address.');
      }
      const label = address?.publicAreaLabel ?? (profile.publicAreaLabel || profile.area);
      const previous = {
        private_korean_address: privateDetails?.privateKoreanAddress ?? null,
        base_lat: privateDetails?.baseLat ?? null,
        base_lng: privateDetails?.baseLng ?? null,
        area: profile.area,
        city: profile.city,
        public_area_label: profile.publicAreaLabel,
        public_area_lat: profile.publicAreaLat,
        public_area_lng: profile.publicAreaLng,
        operating_radius_km: profile.operatingRadiusKm,
      };
      if (!address && radius === profile.operatingRadiusKm) return { previous, proposed: previous };
      const approximate = computeApproximateCenter(lat, lng, label, radius, address?.city ?? profile.city);
      return {
        previous,
        proposed: {
          private_korean_address: exact,
          base_lat: lat,
          base_lng: lng,
          area: address ? label : profile.area,
          city: address?.city ?? profile.city,
          public_area_label: label,
          public_area_lat: approximate.lat,
          public_area_lng: approximate.lng,
          operating_radius_km: radius,
        },
      };
    }

    if (!previousServices) throw new Error('Load your approved services before requesting changes.');
    if (serviceRows.length === 0) {
      throw new Error('Keep at least one service selected.');
    }
    if (serviceRows.some(row => !row.meeting_modes.length)) {
      throw new Error('Choose at least one meeting mode for each service.');
    }
    const snapshot = (rows: ServiceChange[]) => [...rows]
      .sort((a, b) => a.service_id.localeCompare(b.service_id))
      .map(row => ({ service_id: row.service_id, meeting_modes: [...row.meeting_modes].sort() }));
    return { previous: { services: snapshot(previousServices) }, proposed: { services: snapshot(serviceRows) } };
  };

  const submit = async () => {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const changes = collectChanges();
      const request = await submitAssistantChange({ ...changes, type, explanation, confirmed }, session);
      if (!session.signal.aborted) submitted(request);
    } catch (err) {
      if (!session.signal.aborted) setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const updateService = (id: string, changes: Partial<ServiceChange>) =>
    setServiceEdits(serviceRows.map(row => row.service_id === id ? { ...row, ...changes } : row));
  const availableServices = services.filter(service => !serviceRows.some(row => row.service_id === service.id));

  return (
    <DashboardModal title={`Change ${CHANGE_REQUEST_LABELS[type].toLowerCase()}`} onClose={handleClose} busy={busy || uploadingPhoto}>
      {type === 'profile' && (
        <>
          <View style={styles.field}>
            <Text style={styles.detail}>Profile headshot (stays private until admin approves)</Text>
            <View style={styles.row}>
              {resolvedProposedAvatar ? (
                <Image
                  source={{ uri: resolvedProposedAvatar }}
                  style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#EAF0FF' }}
                  accessibilityLabel="Profile headshot preview"
                />
              ) : null}
              <Action
                label={uploadingPhoto ? 'Uploading…' : 'Upload new photo'}
                onPress={() => void handlePickReplacementPhoto()}
                disabled={busy || uploadingPhoto}
              />
            </View>
          </View>
          <Field label="Tagline" value={tagline} onChangeText={setTagline} editable={!busy} />
          <Field label="Bio" value={bio} multiline onChangeText={setBio} editable={!busy} />
          <View style={styles.field}>
            <Text style={styles.detail}>Nationalities</Text>
            <CountryMultiSelector
              selected={selectedNationalities}
              onChange={setSelectedNationalities}
              disabled={busy}
              testIdPrefix="profile-change-nationality"
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.detail}>Languages (native or fluent only)</Text>
            <LanguageMultiSelector
              selected={selectedLanguages}
              onChange={setSelectedLanguages}
              disabled={busy}
              testIdPrefix="profile-change-language"
            />
          </View>
        </>
      )}
      {type === 'payout' && (
        <>
          <Field label="Bank name" value={bank} onChangeText={setBank} editable={!busy} />
          <Field label="Account holder" value={holder} onChangeText={setHolder} editable={!busy} />
          <Field
            label="Account number"
            placeholder={maskBankAccount(privateDetails?.payoutAccountNumber) ?? undefined}
            value={accountNumber}
            onChangeText={setAccountNumber}
            keyboardType="number-pad"
            editable={!busy}
          />
        </>
      )}
      {type === 'area' && (
        <>
          <Field
            label="Private Korean address"
            value={query}
            editable={!busy && !searching}
            placeholder="Road name or district"
            onChangeText={value => {
              setQuery(value);
              setAddress(undefined);
              setResults([]);
              setSearchMessage('');
            }}
          />
          <Action label={searching ? 'Searching…' : 'Search address'} onPress={() => void search()} disabled={searching || busy || query.trim().length < 2} />
          {!!searchMessage && <Text style={styles.meta}>{searchMessage}</Text>}
          {results.map(match => (
            <Pressable
              key={match.id}
              style={styles.card}
              accessibilityRole="button"
              onPress={() => {
                setAddress(match);
                setQuery(match.fullAddress);
                setResults([]);
              }}
            >
              <Text style={styles.detail}>{match.fullAddress}</Text>
            </Pressable>
          ))}
          <Text style={styles.label}>Operating radius</Text>
          <View style={styles.actions}>
            {OPERATING_RADII_KM.map((value: OperatingRadiusKm) => (
              <Action key={value} label={`${value} km`} selected={radius === value} onPress={() => setRadius(value)} disabled={busy} />
            ))}
          </View>
        </>
      )}
      {type === 'services' && (
        <>
          <Text style={styles.meta}>
            Choose which services and meeting modes you offer. Hourly rates are assigned by K-Assist admin.
          </Text>
          <LoadStatus loading={listings.loading && !listings.data} error={listings.error} refresh={listings.refresh} />
          {serviceRows.map(row => {
            const service = services.find(item => item.id === row.service_id);
            const listing = listings.data?.find(item => item.service_id === row.service_id);
            return (
              <View key={row.service_id} style={styles.card}>
                <View style={styles.row}>
                  <View style={styles.fill}>
                    <Text style={styles.label}>{service?.name ?? listing?.services?.name ?? 'Service'}</Text>
                    <Text style={styles.meta}>
                      {listing
                        ? `${formatKrw(listing.price_krw)}/hr · Set by K-Assist admin`
                        : service
                          ? `Rate set by admin during review · Illustrative ${formatKrw(service.minHourlyRateKrw)}–${formatKrw(service.maxHourlyRateKrw)}/hr`
                          : 'Rate set by admin during review'}
                    </Text>
                  </View>
                  <Action label="Remove" destructive onPress={() => setServiceEdits(serviceRows.filter(item => item !== row))} disabled={busy} />
                </View>
                <View style={styles.actions}>
                  {(['in_person', 'video', 'chat'] as const).map((mode, index) => (
                    <Action
                      key={mode}
                      label={['In person', 'Video', 'Chat'][index]}
                      checked={row.meeting_modes.includes(mode)}
                      disabled={busy}
                      onPress={() => updateService(row.service_id, {
                        meeting_modes: row.meeting_modes.includes(mode)
                          ? row.meeting_modes.filter(value => value !== mode)
                          : [...row.meeting_modes, mode],
                      })}
                    />
                  ))}
                </View>
              </View>
            );
          })}
          {!!listings.data && !!availableServices.length && (
            <Action label={addingService ? 'Close service list' : 'Add service'} onPress={() => setAddingService(!addingService)} disabled={busy} />
          )}
          {addingService && availableServices.map(service => (
            <Pressable
              key={service.id}
              accessibilityRole="button"
              disabled={busy}
              style={[styles.card, styles.row]}
              onPress={() => {
                setServiceEdits([...serviceRows, {
                  service_id: service.id, meeting_modes: ['in_person'],
                }]);
                setAddingService(false);
              }}
            >
              <Text style={[styles.label, styles.fill]}>{service.name}</Text>
              <Text style={styles.meta}>
                {formatKrw(service.minHourlyRateKrw)}–{formatKrw(service.maxHourlyRateKrw)}/hr
              </Text>
            </Pressable>
          ))}
        </>
      )}
      <Field label="Reason for change (required)" value={explanation} onChangeText={setExplanation} multiline editable={!busy} />
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: confirmed }}
        disabled={busy}
        onPress={() => setConfirmed(current => !current)}
        style={[styles.card, styles.row]}
      >
        <Text style={localStyles.checkbox}>{confirmed ? '☑' : '☐'}</Text>
        <Text style={[styles.detail, styles.fill]}>I understand admin review is required and my approved profile stays live until approval.</Text>
      </Pressable>
      <ErrorText message={error} />
      <Action label={busy ? 'Submitting…' : 'Submit for review'} primary onPress={() => void submit()} disabled={busy || searching} />
    </DashboardModal>
  );
}

const localStyles = StyleSheet.create({
  checkbox: { fontSize: 22, color: colors.blue },
});
