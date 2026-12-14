import { useEffect, useState } from 'react';
import { resolveAssistantAvatarUri } from '../lib/assistantApplicationApi';
import type { BookingSession } from '../lib/supabase';

export function useResolvedAvatarUri(
  avatarRef: string | null | undefined,
  session: BookingSession,
): string | null {
  const trimmed = avatarRef?.trim() ?? '';
  const direct = /^https?:\/\/.+/i.test(trimmed) ? trimmed : null;
  const [resolved, setResolved] = useState<string | null>(direct);

  useEffect(() => {
    if (!trimmed || trimmed.startsWith('preset:')) {
      setResolved(null);
      return;
    }
    if (/^https?:\/\/.+/i.test(trimmed)) {
      setResolved(trimmed);
      return;
    }

    let cancelled = false;
    void resolveAssistantAvatarUri(trimmed, session)
      .then((uri) => {
        if (!cancelled) setResolved(uri);
      })
      .catch(() => {
        if (!cancelled) setResolved(null);
      });

    return () => {
      cancelled = true;
    };
  }, [trimmed, session]);

  return resolved;
}
