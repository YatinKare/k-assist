export class SupabaseHttpError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: string;

  constructor(status: number, message: string, code?: string, details?: string) {
    super(message);
    this.name = 'SupabaseHttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface SupabaseAdminClient {
  select<T>(table: string, query?: string): Promise<T[]>;
  insert<T>(
    table: string,
    body: Record<string, unknown> | Array<Record<string, unknown>>,
    options?: { upsert?: boolean; onConflict?: string },
  ): Promise<T[]>;
  update<T>(table: string, query: string, body: Record<string, unknown>): Promise<T[]>;
  delete(table: string, query: string): Promise<void>;
  downloadStorageObject?(
    bucket: string,
    path: string,
  ): Promise<{ bytes: ArrayBuffer; contentType: string }>;
  uploadStorageObject?(
    bucket: string,
    path: string,
    bytes: ArrayBuffer,
    contentType: string,
  ): Promise<{ publicUrl: string }>;
  deleteStorageObject?(bucket: string, path: string): Promise<void>;
}

export function createSupabaseAdminClient(
  supabaseUrl: string,
  serviceRoleKey: string,
  fetchImpl: typeof fetch = fetch,
): SupabaseAdminClient {
  const baseUrl = supabaseUrl.replace(/\/+$/g, '');

  async function request<T>(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    table: string,
    query: string | undefined,
    body?: unknown,
    prefer?: string,
  ): Promise<T> {
    const qs = query ? `?${query}` : '';
    const url = `${baseUrl}/rest/v1/${encodeURIComponent(table)}${qs}`;
    const headers: Record<string, string> = {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      Accept: 'application/json',
    };

    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (prefer) {
      headers.Prefer = prefer;
    }

    const res = await fetchImpl(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const text = await res.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    }

    if (!res.ok) {
      const errObj =
        parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
      const message =
        (errObj && typeof errObj.message === 'string' && errObj.message) ||
        (typeof parsed === 'string' && parsed) ||
        `Supabase request failed (${res.status})`;
      const code = errObj && typeof errObj.code === 'string' ? errObj.code : undefined;
      const details = errObj && typeof errObj.details === 'string' ? errObj.details : undefined;
      throw new SupabaseHttpError(res.status, message, code, details);
    }

    return (parsed ?? []) as T;
  }

  return {
    select<T>(table: string, query?: string): Promise<T[]> {
      return request<T[]>('GET', table, query);
    },

    insert<T>(
      table: string,
      body: Record<string, unknown> | Array<Record<string, unknown>>,
      options?: { upsert?: boolean; onConflict?: string },
    ): Promise<T[]> {
      const preferParts = ['return=representation'];
      if (options?.upsert) {
        preferParts.push('resolution=merge-duplicates');
      }
      const query = options?.onConflict
        ? `on_conflict=${encodeURIComponent(options.onConflict)}`
        : undefined;
      return request<T[]>('POST', table, query, body, preferParts.join(','));
    },

    update<T>(table: string, query: string, body: Record<string, unknown>): Promise<T[]> {
      return request<T[]>('PATCH', table, query, body, 'return=representation');
    },

    async delete(table: string, query: string): Promise<void> {
      await request<unknown>('DELETE', table, query);
    },

    async downloadStorageObject(
      bucket: string,
      objectPath: string,
    ): Promise<{ bytes: ArrayBuffer; contentType: string }> {
      const encodedPath = objectPath
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/');
      const url = `${baseUrl}/storage/v1/object/authenticated/${encodeURIComponent(bucket)}/${encodedPath}`;
      const res = await fetchImpl(url, {
        method: 'GET',
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
        },
      });
      if (!res.ok) {
        throw new SupabaseHttpError(res.status, `Storage download failed (${res.status})`);
      }
      const rawType = (res.headers.get('Content-Type') || 'image/jpeg').split(';')[0].trim().toLowerCase();
      const contentType = rawType.startsWith('image/') ? rawType : 'image/jpeg';
      return { bytes: await res.arrayBuffer(), contentType };
    },

    async uploadStorageObject(
      bucket: string,
      objectPath: string,
      bytes: ArrayBuffer,
      contentType: string,
    ): Promise<{ publicUrl: string }> {
      const encodedPath = objectPath
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/');
      const url = `${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`;
      const res = await fetchImpl(url, {
        method: 'POST',
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          'Content-Type': contentType,
          'cache-control': '3600',
          'x-upsert': 'false',
        },
        body: bytes,
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new SupabaseHttpError(res.status, text || `Storage upload failed (${res.status})`);
      }
      return {
        publicUrl: `${baseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodedPath}`,
      };
    },

    async deleteStorageObject(bucket: string, objectPath: string): Promise<void> {
      const encodedPath = objectPath
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/');
      const url = `${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`;
      const res = await fetchImpl(url, {
        method: 'DELETE',
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
        },
      });
      if (!res.ok && res.status !== 404) {
        throw new SupabaseHttpError(res.status, `Storage delete failed (${res.status})`);
      }
    },
  };
}
