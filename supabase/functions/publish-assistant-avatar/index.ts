import { createClient } from 'npm:@supabase/supabase-js@2';

const PRIVATE_BUCKET = 'assistant-avatars-private';
const PUBLIC_BUCKET = 'assistant-avatars';
const PRIVATE_PREFIX = 'private-avatar:';
const SAFE_OBJECT_RE = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/headshot-[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp|heic|heif)$/i;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function contentTypeFromExt(ext: string): string {
  switch (ext.toLowerCase()) {
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'heic':
      return 'image/heic';
    case 'heif':
      return 'image/heif';
    default:
      return 'image/jpeg';
  }
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (request.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return json({ error: 'Server storage configuration incomplete' }, 500);
  }

  const authHeader = request.headers.get('Authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return json({ error: 'Missing Authorization token' }, 401);
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser(token);
  if (userError || !userData.user || userData.user.is_anonymous) {
    return json({ error: 'Verified authenticated session required' }, 401);
  }

  const authUserId = userData.user.id;
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select('id, assistant_status, is_active, profile_published_at, avatar_url')
    .eq('auth_user_id', authUserId)
    .maybeSingle();

  if (profileError || !profile) {
    return json({ error: 'Profile not found' }, 404);
  }
  if (profile.assistant_status !== 'active' || !profile.is_active || !profile.profile_published_at) {
    return json({ error: 'Only published active assistants may publish their approved headshot' }, 403);
  }

  const { data: application, error: appError } = await adminClient
    .from('assistant_applications')
    .select('id, status, avatar_url')
    .eq('auth_user_id', authUserId)
    .maybeSingle();

  if (appError || !application || application.status !== 'approved') {
    return json({ error: 'Approved assistant application is required' }, 403);
  }

  // If the profile already has a published avatar in the public bucket, do not overwrite it here;
  // subsequent replacements must go through Admin-reviewed profile change requests.
  if (
    typeof profile.avatar_url === 'string' &&
    profile.avatar_url.includes(`/storage/v1/object/public/${PUBLIC_BUCKET}/${profile.id}/`)
  ) {
    return json({ avatar_url: profile.avatar_url, already_published: true }, 200);
  }

  const appAvatar = typeof application.avatar_url === 'string' ? application.avatar_url.trim() : '';
  if (!appAvatar.startsWith(PRIVATE_PREFIX)) {
    // Nothing private to promote (e.g., already public URL or no uploaded photo)
    return json({ avatar_url: profile.avatar_url ?? null, promoted: false }, 200);
  }

  const privatePath = appAvatar.slice(PRIVATE_PREFIX.length);
  const match = privatePath.match(SAFE_OBJECT_RE);
  if (!match || match[1].toLowerCase() !== authUserId.toLowerCase()) {
    return json({ error: 'Invalid private avatar reference' }, 400);
  }
  const ext = match[2].toLowerCase();

  const { data: blob, error: downloadError } = await adminClient.storage
    .from(PRIVATE_BUCKET)
    .download(privatePath);

  if (downloadError || !blob) {
    return json({ error: `Could not read approved private headshot: ${downloadError?.message ?? 'missing object'}` }, 404);
  }

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const contentType = blob.type && blob.type.startsWith('image/') ? blob.type : contentTypeFromExt(ext);
  const randomSuffix = crypto.randomUUID().slice(0, 8);
  const publicPath = `${profile.id}/avatar-${Date.now()}-${randomSuffix}.${ext}`;

  const { error: uploadError } = await adminClient.storage
    .from(PUBLIC_BUCKET)
    .upload(publicPath, bytes, {
      contentType,
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) {
    return json({ error: `Failed to publish approved headshot: ${uploadError.message}` }, 500);
  }

  const { data: publicUrlData } = adminClient.storage.from(PUBLIC_BUCKET).getPublicUrl(publicPath);
  const publicUrl = publicUrlData?.publicUrl;
  if (!publicUrl) {
    return json({ error: 'Failed to resolve published headshot URL' }, 500);
  }

  const { error: updateError } = await adminClient
    .from('profiles')
    .update({ avatar_url: publicUrl })
    .eq('id', profile.id);

  if (updateError) {
    // Roll back uploaded public object on DB write failure
    await adminClient.storage.from(PUBLIC_BUCKET).remove([publicPath]).catch(() => {});
    return json({ error: `Failed to update profile avatar: ${updateError.message}` }, 500);
  }

  return json({ avatar_url: publicUrl, promoted: true }, 200);
});
