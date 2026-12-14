import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Json } from '../types/database.types';
import {
  clampStep,
  createEmptyApplicationDraft,
  extractPrivateAvatarPath,
  isPrivateAvatarRef,
  isValidUploadedAvatarUrl,
  normalizeAssistantStatus,
  normalizeNationalityList,
  PRIVATE_AVATAR_PREFIX,
  validateApplicationForSubmit,
  type ApplicationMeetingMode,
  type ApplicationStatus,
  type AssistantApplicationDraft,
  type AssistantStatus,
  type DateExclusionDraft,
  type PreferredContactMethod,
  type SelectedServiceDraft,
  type WeeklyAvailabilityWindow,
} from './assistantApplicationValidation';
import { isValidOperatingRadiusKm } from './operatingArea';
import { getSupabaseClient, type BookingSession } from './supabase';

export * from './assistantApplicationValidation';

const DRAFT_STORAGE_PREFIX = 'k-assist.assistant_application_draft.';
const PRIVATE_AVATAR_BUCKET = 'assistant-avatars-private';
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

export type AssistantProfileSnapshot = {
  id: string;
  displayName: string;
  role: 'seeker' | 'helper';
  isActive: boolean;
  assistantStatus: AssistantStatus;
  tagline: string;
  bio: string;
  country: string;
  nationalities: string[];
  city: string;
  area: string;
  languages: string[];
  avatarUrl: string;
  publicAreaLat: number | null;
  publicAreaLng: number | null;
  publicAreaLabel: string;
  operatingRadiusKm: 5 | 10 | 20 | 30 | 50;
  profilePublishedAt: string | null;
};

export type AssistantPrivateDetailsSnapshot = {
  privateKoreanAddress: string | null;
  baseLat: number | null;
  baseLng: number | null;
  preferredContactMethod: PreferredContactMethod | null;
  preferredContactHandle: string | null;
  payoutBankName: string | null;
  payoutAccountHolder: string | null;
  payoutAccountNumber: string | null;
};

export type AssistantAccountState = {
  profile: AssistantProfileSnapshot | null;
  assistantStatus: AssistantStatus;
  application: AssistantApplicationDraft | null;
  privateDetails: AssistantPrivateDetailsSnapshot | null;
  hasLocalDraft: boolean;
  schemaPending: boolean;
};

export type CompleteAssistantSetupPayload = {
  display_name: string;
  tagline: string;
  bio: string;
  country: string;
  nationalities?: string[];
  city: string;
  area: string;
  languages: string[];
  avatar_url: string;
  public_area_lat: number | null;
  public_area_lng: number | null;
  public_area_label: string;
  operating_radius_km: 5 | 10 | 20 | 30 | 50;
  availability_summary: string;
  weekly_availability: WeeklyAvailabilityWindow[];
  date_exclusions: DateExclusionDraft[];
};

function draftStorageKey(userId: string): string {
  return `${DRAFT_STORAGE_PREFIX}${userId}`;
}

function isMissingSchemaError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    error.code === 'PGRST205' ||
    /does not exist|Could not find the table|Could not find the .* column/i.test(error.message ?? '')
  );
}

export async function getAssistantSessionAuthorization(session: BookingSession): Promise<string> {
  if (session.signal.aborted) {
    throw new Error('Your session changed. Please reopen Assistant mode to continue.');
  }
  const { data, error } = await getSupabaseClient().auth.getSession();
  if (error) throw error;
  if (session.signal.aborted) {
    throw new Error('Your session changed. Please reopen Assistant mode to continue.');
  }
  if (
    !data.session ||
    data.session.user.id !== session.userId ||
    !!data.session.user.is_anonymous !== session.isAnonymous
  ) {
    throw new Error('Your session changed. Please sign in again to continue.');
  }
  return `Bearer ${data.session.access_token}`;
}

function parseSelectedServices(raw: Json | unknown): SelectedServiceDraft[] {
  if (!Array.isArray(raw)) return [];
  const validModes = new Set<ApplicationMeetingMode>(['in_person', 'video', 'chat']);
  return raw
    .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object')
    .map((entry) => {
      const modes = Array.isArray(entry.meeting_modes)
        ? entry.meeting_modes.filter(
            (mode): mode is ApplicationMeetingMode =>
              typeof mode === 'string' && validModes.has(mode as ApplicationMeetingMode),
          )
        : [];
      return {
        service_id: typeof entry.service_id === 'string' ? entry.service_id : '',
        meeting_modes: modes.length > 0 ? modes : (['in_person'] as ApplicationMeetingMode[]),
        notes: typeof entry.notes === 'string' ? entry.notes : '',
        qualifications: typeof entry.qualifications === 'string' ? entry.qualifications : '',
        assigned_hourly_rate_krw:
          typeof entry.assigned_hourly_rate_krw === 'number'
            ? entry.assigned_hourly_rate_krw
            : null,
      };
    })
    .filter((item) => item.service_id.length > 0);
}

function parseWeeklyAvailability(raw: Json | unknown): WeeklyAvailabilityWindow[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object')
    .map((entry) => ({
      day_of_week: Number(entry.day_of_week),
      start_minute: Number(entry.start_minute),
      end_minute: Number(entry.end_minute),
    }))
    .filter(
      (entry) =>
        Number.isInteger(entry.day_of_week) &&
        entry.day_of_week >= 0 &&
        entry.day_of_week <= 6 &&
        Number.isInteger(entry.start_minute) &&
        Number.isInteger(entry.end_minute) &&
        entry.end_minute > entry.start_minute,
    );
}

function parseDateExclusions(raw: Json | unknown): DateExclusionDraft[] {
  if (!Array.isArray(raw)) return [];
  const results: DateExclusionDraft[] = [];
  for (const entry of raw) {
    if (typeof entry === 'string' && entry.trim()) {
      results.push({ excluded_date: entry.trim() });
    } else if (entry && typeof entry === 'object') {
      const rec = entry as Record<string, unknown>;
      const dateStr =
        typeof rec.excluded_date === 'string'
          ? rec.excluded_date
          : typeof rec.date === 'string'
            ? rec.date
            : '';
      if (dateStr.trim()) {
        results.push({
          excluded_date: dateStr.trim(),
          ...(typeof rec.reason === 'string' && rec.reason.trim() ? { reason: rec.reason.trim() } : {}),
        });
      }
    }
  }
  return results;
}

function normalizeContactMethod(raw: unknown): PreferredContactMethod {
  switch (raw) {
    case 'kakaotalk':
    case 'phone_sms':
    case 'whatsapp':
    case 'telegram':
    case 'email':
      return raw;
    default:
      return 'kakaotalk';
  }
}

function normalizeApplicationStatus(raw: unknown): ApplicationStatus {
  switch (raw) {
    case 'draft':
    case 'submitted':
    case 'processing':
    case 'changes_requested':
    case 'approved':
    case 'rejected':
      return raw;
    default:
      return 'draft';
  }
}

function mapApplicationRow(row: Record<string, unknown>): AssistantApplicationDraft {
  const base = createEmptyApplicationDraft();
  const radius = isValidOperatingRadiusKm(row.operating_radius_km) ? row.operating_radius_km : 10;
  const parsedAvail = parseWeeklyAvailability(row.weekly_availability);
  const rawAvatar = typeof row.avatar_url === 'string' ? row.avatar_url.trim() : '';
  const nationalities = normalizeNationalityList(
    Array.isArray(row.nationalities) ? (row.nationalities as string[]) : undefined,
    typeof row.nationality === 'string' ? row.nationality : undefined,
  );

  return {
    ...base,
    status: normalizeApplicationStatus(row.status),
    current_step: clampStep(Number(row.current_step ?? 0)),
    consent_accepted: Boolean(row.consent_accepted),
    consent_accepted_at: typeof row.consent_accepted_at === 'string' ? row.consent_accepted_at : null,
    full_name: typeof row.full_name === 'string' ? row.full_name : '',
    avatar_url: isValidUploadedAvatarUrl(rawAvatar) ? rawAvatar : '',
    nationality: nationalities.join(', '),
    nationalities,
    contact_email: typeof row.contact_email === 'string' ? row.contact_email : '',
    languages: Array.isArray(row.languages)
      ? row.languages.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : base.languages,
    bio: typeof row.bio === 'string' ? row.bio : '',
    private_korean_address:
      typeof row.private_korean_address === 'string' ? row.private_korean_address : '',
    base_lat: typeof row.base_lat === 'number' ? row.base_lat : null,
    base_lng: typeof row.base_lng === 'number' ? row.base_lng : null,
    public_area_lat: typeof row.public_area_lat === 'number' ? row.public_area_lat : null,
    public_area_lng: typeof row.public_area_lng === 'number' ? row.public_area_lng : null,
    public_area_label: typeof row.public_area_label === 'string' ? row.public_area_label : '',
    operating_radius_km: radius,
    preferred_contact_method: normalizeContactMethod(row.preferred_contact_method),
    preferred_contact_handle:
      typeof row.preferred_contact_handle === 'string' ? row.preferred_contact_handle : '',
    selected_services: parseSelectedServices(row.selected_services),
    weekly_availability: parsedAvail.length > 0 ? parsedAvail : base.weekly_availability,
    date_exclusions: parseDateExclusions(row.date_exclusions),
    payout_bank_name: typeof row.payout_bank_name === 'string' ? row.payout_bank_name : '',
    payout_account_holder:
      typeof row.payout_account_holder === 'string' ? row.payout_account_holder : '',
    payout_account_number:
      typeof row.payout_account_number === 'string' ? row.payout_account_number : '',
    reviewer_note: typeof row.reviewer_note === 'string' ? row.reviewer_note : null,
    submitted_at: typeof row.submitted_at === 'string' ? row.submitted_at : null,
    reviewed_at: typeof row.reviewed_at === 'string' ? row.reviewed_at : null,
    updated_at: typeof row.updated_at === 'string' ? row.updated_at : null,
  };
}

/**
 * Strips private bank, exact Korean address, and private contact fields before
 * storing draft resume state in plaintext AsyncStorage. Private fields are
 * persisted only in authenticated Supabase rows protected by owner-only RLS.
 */
export function sanitizeDraftForLocalCache(
  draft: AssistantApplicationDraft,
): AssistantApplicationDraft {
  return {
    ...draft,
    contact_email: '',
    private_korean_address: '',
    base_lat: null,
    base_lng: null,
    preferred_contact_handle: '',
    payout_bank_name: '',
    payout_account_holder: '',
    payout_account_number: '',
    updated_at: new Date().toISOString(),
  };
}

export async function readCachedAssistantDraft(
  userId: string,
): Promise<AssistantApplicationDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(draftStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return sanitizeDraftForLocalCache(mapApplicationRow(parsed));
  } catch {
    return null;
  }
}

export async function writeCachedAssistantDraft(
  userId: string,
  draft: AssistantApplicationDraft,
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      draftStorageKey(userId),
      JSON.stringify(sanitizeDraftForLocalCache(draft)),
    );
  } catch {
    // Keep going even if local cache write fails
  }
}

export async function deletePrivateAssistantHeadshot(
  avatarRef: string | null | undefined,
  session: BookingSession,
): Promise<void> {
  if (session.isAnonymous) return;
  const path = extractPrivateAvatarPath(avatarRef);
  if (!path || !path.toLowerCase().startsWith(`${session.userId.toLowerCase()}/`)) {
    return;
  }
  await getAssistantSessionAuthorization(session);
  const client = getSupabaseClient();
  await client.storage.from(PRIVATE_AVATAR_BUCKET).remove([path]);
}

export async function resolveAssistantAvatarUri(
  avatarRef: string | null | undefined,
  session: BookingSession,
): Promise<string | null> {
  const trimmed = avatarRef?.trim() ?? '';
  if (!trimmed || trimmed.startsWith('preset:')) return null;
  if (/^https?:\/\/.+/i.test(trimmed)) return trimmed;
  const privatePath = extractPrivateAvatarPath(trimmed);
  if (!privatePath || session.isAnonymous) return null;
  await getAssistantSessionAuthorization(session);
  const client = getSupabaseClient();
  const { data, error } = await client.storage
    .from(PRIVATE_AVATAR_BUCKET)
    .createSignedUrl(privatePath, 3600);
  if (error || !data?.signedUrl) {
    return null;
  }
  return data.signedUrl;
}

export async function uploadAssistantHeadshot(
  file: { uri: string; mimeType?: string | null; fileSize?: number | null },
  session: BookingSession,
  options?: { previousAvatarRef?: string | null; keepPrevious?: boolean },
): Promise<string> {
  if (session.isAnonymous) {
    throw new Error('Sign in with a verified account to upload your headshot.');
  }
  await getAssistantSessionAuthorization(session);

  if (typeof file.fileSize === 'number' && file.fileSize > MAX_AVATAR_BYTES) {
    throw new Error('Please choose a headshot photo under 5 MB.');
  }

  const response = await fetch(file.uri);
  if (!response.ok) {
    throw new Error('Could not read the selected photo. Please try another image.');
  }

  const arrayBuffer = await response.arrayBuffer();
  if (arrayBuffer.byteLength === 0) {
    throw new Error('Selected image appears empty. Please choose another photo.');
  }
  if (arrayBuffer.byteLength > MAX_AVATAR_BYTES) {
    throw new Error('Please choose a headshot photo under 5 MB.');
  }

  const rawType = (file.mimeType || response.headers.get('content-type') || 'image/jpeg')
    .split(';')[0]
    .trim()
    .toLowerCase();
  const normalizedType = rawType === 'image/jpg' ? 'image/jpeg' : rawType;
  if (!ALLOWED_AVATAR_MIME_TYPES.has(normalizedType)) {
    throw new Error('Unsupported image format. Please choose a JPG, PNG, or WebP photo.');
  }

  const ext =
    normalizedType === 'image/png'
      ? 'png'
      : normalizedType === 'image/webp'
        ? 'webp'
        : normalizedType === 'image/heic' || normalizedType === 'image/heif'
          ? 'heic'
          : 'jpg';

  const randomSuffix = Math.random().toString(36).slice(2, 10);
  const storagePath = `${session.userId}/headshot-${Date.now()}-${randomSuffix}.${ext}`;
  const client = getSupabaseClient();

  const { error: uploadError } = await client.storage
    .from(PRIVATE_AVATAR_BUCKET)
    .upload(storagePath, new Uint8Array(arrayBuffer), {
      contentType: normalizedType,
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Headshot upload failed: ${uploadError.message}`);
  }

  const privateRef = `${PRIVATE_AVATAR_PREFIX}${storagePath}`;
  if (!options?.keepPrevious && options?.previousAvatarRef && options.previousAvatarRef !== privateRef) {
    void deletePrivateAssistantHeadshot(options.previousAvatarRef, session).catch(() => {
      // Best-effort cleanup of replaced private draft file
    });
  }
  return privateRef;
}

export async function clearCachedAssistantDraft(userId: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(draftStorageKey(userId));
  } catch {
    // Ignore cache clear failures
  }
}

export async function fetchAssistantAccountState(
  session: BookingSession,
): Promise<AssistantAccountState> {
  const client = getSupabaseClient();
  const authorization = await getAssistantSessionAuthorization(session);
  const cachedDraft = await readCachedAssistantDraft(session.userId);

  let schemaPending = false;

  const profileRes = await client
    .from('profiles')
    .select(
      'id, display_name, role, is_active, assistant_status, tagline, bio, country, nationalities, city, area, languages, avatar_url, public_area_lat, public_area_lng, public_area_label, operating_radius_km, profile_published_at',
    )
    .eq('auth_user_id', session.userId)
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .maybeSingle();

  let profile: AssistantProfileSnapshot | null = null;

  if (profileRes.error) {
    if (isMissingSchemaError(profileRes.error)) {
      const fallbackProfile = await client
        .from('profiles')
        .select(
          'id, display_name, role, is_active, assistant_status, tagline, bio, country, city, area, languages, avatar_url, public_area_lat, public_area_lng, public_area_label, operating_radius_km, profile_published_at',
        )
        .eq('auth_user_id', session.userId)
        .setHeader('Authorization', authorization)
        .abortSignal(session.signal)
        .maybeSingle();

      if (!fallbackProfile.error && fallbackProfile.data) {
        const row = fallbackProfile.data;
        const nats = normalizeNationalityList(undefined, row.country);
        profile = {
          id: row.id,
          displayName: row.display_name,
          role: row.role,
          isActive: row.is_active,
          assistantStatus: normalizeAssistantStatus(row.assistant_status),
          tagline: row.tagline ?? '',
          bio: row.bio ?? '',
          country: nats.join(', ') || row.country || '',
          nationalities: nats,
          city: row.city ?? 'Busan',
          area: row.area ?? '',
          languages: row.languages ?? ['English'],
          avatarUrl: row.avatar_url ?? '',
          publicAreaLat: row.public_area_lat,
          publicAreaLng: row.public_area_lng,
          publicAreaLabel: row.public_area_label ?? row.area ?? row.city ?? 'Busan',
          operatingRadiusKm: isValidOperatingRadiusKm(row.operating_radius_km)
            ? row.operating_radius_km
            : 10,
          profilePublishedAt: row.profile_published_at,
        };
      } else {
        schemaPending = true;
        const legacyProfile = await client
          .from('profiles')
          .select('id, display_name, role, is_active, tagline, bio, country, city, area, languages, avatar_url')
          .eq('auth_user_id', session.userId)
          .setHeader('Authorization', authorization)
          .abortSignal(session.signal)
          .maybeSingle();

        if (legacyProfile.data) {
          const row = legacyProfile.data;
          const nats = normalizeNationalityList(undefined, row.country);
          const derivedStatus: AssistantStatus =
            row.role === 'helper' && row.is_active
              ? 'active'
              : cachedDraft
                ? 'draft'
                : 'none';
          profile = {
            id: row.id,
            displayName: row.display_name,
            role: row.role,
            isActive: row.is_active,
            assistantStatus: derivedStatus,
            tagline: row.tagline ?? '',
            bio: row.bio ?? '',
            country: nats.join(', ') || row.country || '',
            nationalities: nats,
            city: row.city ?? 'Busan',
            area: row.area ?? '',
            languages: row.languages ?? ['English'],
            avatarUrl: row.avatar_url ?? '',
            publicAreaLat: null,
            publicAreaLng: null,
            publicAreaLabel: row.area ?? row.city ?? 'Busan',
            operatingRadiusKm: 10,
            profilePublishedAt: null,
          };
        }
      }
    } else {
      throw new Error(`Failed to load assistant profile: ${profileRes.error.message}`);
    }
  } else if (profileRes.data) {
    const row = profileRes.data;
    const nats = normalizeNationalityList(row.nationalities, row.country);
    profile = {
      id: row.id,
      displayName: row.display_name,
      role: row.role,
      isActive: row.is_active,
      assistantStatus: normalizeAssistantStatus(row.assistant_status),
      tagline: row.tagline ?? '',
      bio: row.bio ?? '',
      country: nats.join(', ') || row.country || '',
      nationalities: nats,
      city: row.city ?? 'Busan',
      area: row.area ?? '',
      languages: row.languages ?? ['English'],
      avatarUrl: row.avatar_url ?? '',
      publicAreaLat: row.public_area_lat,
      publicAreaLng: row.public_area_lng,
      publicAreaLabel: row.public_area_label ?? row.area ?? row.city ?? 'Busan',
      operatingRadiusKm: isValidOperatingRadiusKm(row.operating_radius_km)
        ? row.operating_radius_km
        : 10,
      profilePublishedAt: row.profile_published_at,
    };
  }

  let application: AssistantApplicationDraft | null = null;
  let privateDetails: AssistantPrivateDetailsSnapshot | null = null;

  if (!schemaPending) {
    const [appRes, privateRes] = await Promise.all([
      client
        .from('assistant_applications')
        .select('*')
        .eq('auth_user_id', session.userId)
        .setHeader('Authorization', authorization)
        .abortSignal(session.signal)
        .maybeSingle(),
      client
        .from('assistant_private_details')
        .select('*')
        .eq('auth_user_id', session.userId)
        .setHeader('Authorization', authorization)
        .abortSignal(session.signal)
        .maybeSingle(),
    ]);

    if (appRes.error) {
      if (isMissingSchemaError(appRes.error)) {
        schemaPending = true;
      } else {
        throw new Error(`Failed to load assistant application: ${appRes.error.message}`);
      }
    } else if (appRes.data) {
      application = mapApplicationRow(appRes.data as unknown as Record<string, unknown>);
    }

    if (!privateRes.error && privateRes.data) {
      privateDetails = {
        privateKoreanAddress: privateRes.data.private_korean_address,
        baseLat: privateRes.data.base_lat,
        baseLng: privateRes.data.base_lng,
        preferredContactMethod: privateRes.data.preferred_contact_method
          ? normalizeContactMethod(privateRes.data.preferred_contact_method)
          : null,
        preferredContactHandle: privateRes.data.preferred_contact_handle,
        payoutBankName: privateRes.data.payout_bank_name,
        payoutAccountHolder: privateRes.data.payout_account_holder,
        payoutAccountNumber: privateRes.data.payout_account_number,
      };
    }
  }

  // Merge local cached draft if no server row exists yet (or schema is pending)
  if (!application && cachedDraft) {
    application = cachedDraft;
  }

  let assistantStatus: AssistantStatus = profile?.assistantStatus ?? 'none';
  if (assistantStatus === 'none' && application) {
    assistantStatus = application.status === 'approved' ? 'approved_setup_required' : application.status;
  }

  return {
    profile,
    assistantStatus,
    application,
    privateDetails,
    hasLocalDraft: Boolean(cachedDraft),
    schemaPending,
  };
}

function buildApplicationWritePayload(
  draft: AssistantApplicationDraft,
  profileId: string,
  userId: string,
  targetStatus: ApplicationStatus,
  includeNationalitiesArray = true,
) {
  const nationalities = normalizeNationalityList(draft.nationalities, draft.nationality);
  return {
    profile_id: profileId,
    auth_user_id: userId,
    status: targetStatus,
    current_step: clampStep(draft.current_step),
    consent_accepted: draft.consent_accepted,
    consent_accepted_at: draft.consent_accepted
      ? draft.consent_accepted_at ?? new Date().toISOString()
      : null,
    full_name: draft.full_name.trim() || null,
    avatar_url: isValidUploadedAvatarUrl(draft.avatar_url) ? draft.avatar_url.trim() : null,
    nationality: nationalities.join(', ') || null,
    ...(includeNationalitiesArray ? { nationalities } : {}),
    contact_email: draft.contact_email.trim() || null,
    languages: draft.languages,
    bio: draft.bio.trim() || null,
    private_korean_address: draft.private_korean_address.trim() || null,
    base_lat: draft.base_lat,
    base_lng: draft.base_lng,
    public_area_lat: draft.public_area_lat,
    public_area_lng: draft.public_area_lng,
    public_area_label: draft.public_area_label.trim() || null,
    operating_radius_km: draft.operating_radius_km,
    preferred_contact_method: draft.preferred_contact_method,
    preferred_contact_handle: draft.preferred_contact_handle.trim() || null,
    selected_services: draft.selected_services as unknown as Json,
    weekly_availability: draft.weekly_availability as unknown as Json,
    date_exclusions: draft.date_exclusions as unknown as Json,
    payout_bank_name: draft.payout_bank_name.trim() || null,
    payout_account_holder: draft.payout_account_holder.trim() || null,
    payout_account_number: draft.payout_account_number.trim() || null,
  };
}

export async function saveAssistantApplicationDraft(
  draft: AssistantApplicationDraft,
  profileId: string,
  session: BookingSession,
): Promise<{ draft: AssistantApplicationDraft; syncedToServer: boolean }> {
  const targetStatus: ApplicationStatus =
    draft.status === 'changes_requested' ? 'changes_requested' : 'draft';
  const nationalities = normalizeNationalityList(draft.nationalities, draft.nationality);
  const nextDraft: AssistantApplicationDraft = {
    ...draft,
    nationality: nationalities.join(', '),
    nationalities,
    status: targetStatus,
    current_step: clampStep(draft.current_step),
    updated_at: new Date().toISOString(),
  };

  // Cache only sanitized non-sensitive fields locally (never bank/address/contact)
  await writeCachedAssistantDraft(session.userId, nextDraft);

  const client = getSupabaseClient();
  const authorization = await getAssistantSessionAuthorization(session);
  const payload = buildApplicationWritePayload(nextDraft, profileId, session.userId, targetStatus, true);

  let { data, error } = await client
    .from('assistant_applications')
    .upsert(payload, { onConflict: 'auth_user_id' })
    .select('*')
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .single();

  if (error && isMissingSchemaError(error) && /nationalities/i.test(error.message ?? '')) {
    const legacyPayload = buildApplicationWritePayload(
      nextDraft,
      profileId,
      session.userId,
      targetStatus,
      false,
    );
    const retry = await client
      .from('assistant_applications')
      .upsert(legacyPayload, { onConflict: 'auth_user_id' })
      .select('*')
      .setHeader('Authorization', authorization)
      .abortSignal(session.signal)
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    throw new Error(`Could not save your draft: ${error.message}`);
  }

  const mapped = mapApplicationRow(data as unknown as Record<string, unknown>);
  await writeCachedAssistantDraft(session.userId, mapped);
  return { draft: mapped, syncedToServer: true };
}

export async function submitAssistantApplication(
  draft: AssistantApplicationDraft,
  profileId: string,
  session: BookingSession,
): Promise<AssistantApplicationDraft> {
  const validation = validateApplicationForSubmit(draft);
  if (validation) {
    throw new Error(validation.error);
  }

  const client = getSupabaseClient();
  const authorization = await getAssistantSessionAuthorization(session);
  const payload = {
    ...buildApplicationWritePayload(draft, profileId, session.userId, 'submitted', true),
    submitted_at: new Date().toISOString(),
  };

  let { data, error } = await client
    .from('assistant_applications')
    .upsert(payload, { onConflict: 'auth_user_id' })
    .select('*')
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal)
    .single();

  if (error && isMissingSchemaError(error) && /nationalities/i.test(error.message ?? '')) {
    const legacyPayload = {
      ...buildApplicationWritePayload(draft, profileId, session.userId, 'submitted', false),
      submitted_at: new Date().toISOString(),
    };
    const retry = await client
      .from('assistant_applications')
      .upsert(legacyPayload, { onConflict: 'auth_user_id' })
      .select('*')
      .setHeader('Authorization', authorization)
      .abortSignal(session.signal)
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    throw new Error(`Unable to submit application: ${error.message}`);
  }

  await clearCachedAssistantDraft(session.userId);
  return mapApplicationRow(data as unknown as Record<string, unknown>);
}

export async function completeAssistantProfileSetup(
  payload: CompleteAssistantSetupPayload,
  session: BookingSession,
): Promise<{ profileId: string; assistantStatus: AssistantStatus }> {
  const client = getSupabaseClient();
  const authorization = await getAssistantSessionAuthorization(session);

  const { data, error } = await client
    .rpc('complete_assistant_profile_setup', {
      p_payload: payload as unknown as Json,
    })
    .setHeader('Authorization', authorization)
    .abortSignal(session.signal);

  if (error) {
    throw new Error(`Unable to complete profile setup: ${error.message}`);
  }

  // Promote approved private headshot to public storage only after profile is active & published
  if (isPrivateAvatarRef(payload.avatar_url)) {
    const { error: publishError } = await client.functions.invoke('publish-assistant-avatar', {
      headers: { Authorization: authorization },
    });
    if (publishError) {
      throw new Error(
        `Profile published, but headshot activation failed: ${publishError.message}`,
      );
    }
  }

  const parsed = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  await clearCachedAssistantDraft(session.userId);
  return {
    profileId: typeof parsed.profile_id === 'string' ? parsed.profile_id : session.userId,
    assistantStatus: normalizeAssistantStatus(parsed.assistant_status ?? 'active'),
  };
}
