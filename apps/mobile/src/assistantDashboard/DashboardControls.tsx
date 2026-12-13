import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView,
  StyleSheet, Text, TextInput, View, type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../data';
import type { BookingSession } from '../lib/supabase';

export function useDashboardData<T>(
  load: (session: BookingSession) => Promise<T>,
  session: BookingSession,
  enabled = true,
) {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState('');
  const request = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++request.current;
    const isCurrent = () => id === request.current && !session.signal.aborted;
    setLoading(true);
    setError('');
    try {
      const next = await load(session);
      if (isCurrent()) setData(next);
    } catch (err) {
      if (isCurrent()) setError(errorMessage(err));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [load, session]);

  useEffect(() => {
    if (enabled) void refresh();
    return () => { request.current += 1; };
  }, [enabled, refresh]);

  return { data, setData, loading, error, refresh };
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

export function SectionScroll({
  children, refreshing, onRefresh,
}: { children: ReactNode; refreshing: boolean; onRefresh: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 82 }]}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.blue} />}
    >
      {children}
    </ScrollView>
  );
}

export function LoadStatus({ loading, error, refresh }: { loading?: boolean; error?: string; refresh: () => void }) {
  if (error) return (
    <View style={styles.card}>
      <ErrorText message={error} />
      <Action label="Try again" onPress={refresh} />
    </View>
  );
  return loading ? <ActivityIndicator color={colors.blue} accessibilityLabel="Loading" /> : null;
}

export function Action({
  label, onPress, primary, disabled, selected, checked, destructive,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  selected?: boolean;
  checked?: boolean;
  destructive?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={checked === undefined ? 'button' : 'checkbox'}
      accessibilityState={{ disabled, selected, checked }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action, (primary || selected || checked) && styles.actionPrimary,
        (disabled || pressed) && styles.dimmed,
      ]}
    >
      <Text style={[
        styles.actionText, destructive && styles.error,
        (primary || selected || checked) && styles.actionTextPrimary,
      ]}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function ErrorText({ message }: { message: string }) {
  return message ? <Text accessibilityLiveRegion="polite" style={[styles.detail, styles.error]}>{message}</Text> : null;
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.detail}>{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        style={[styles.input, props.multiline && styles.multiline, props.style]}
      />
    </View>
  );
}

export function DashboardModal({
  title, children, onClose, busy,
}: { title: string; children: ReactNode; onClose: () => void; busy: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal animationType="slide" onRequestClose={() => { if (!busy) onClose(); }}>
      <KeyboardAvoidingView
        accessibilityViewIsModal
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.modalHeader, { paddingTop: insets.top + 12 }]}>
          <Text accessibilityRole="header" style={[styles.title, styles.fill]}>{title}</Text>
          <Action label="Close" onPress={onClose} disabled={busy} />
        </View>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  content: { paddingHorizontal: 14, paddingTop: 10, gap: 10 },
  title: { color: colors.navy, fontFamily: 'Manrope_800ExtraBold', fontSize: 24, letterSpacing: -0.6 },
  heading: { color: colors.navy, fontFamily: 'Manrope_800ExtraBold', fontSize: 16 },
  label: { color: colors.navy, fontFamily: 'Manrope_800ExtraBold', fontSize: 14 },
  detail: { color: colors.navy, fontFamily: 'Manrope_600SemiBold', fontSize: 13, lineHeight: 19 },
  meta: { color: colors.muted, fontFamily: 'Manrope_600SemiBold', fontSize: 12, lineHeight: 17 },
  error: { color: '#B91C1C' },
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  card: { backgroundColor: colors.white, borderColor: colors.line, borderWidth: 1, borderRadius: 14, padding: 11, gap: 8 },
  divider: { borderTopColor: colors.line, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  icon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.pale, alignItems: 'center', justifyContent: 'center' },
  action: {
    alignSelf: 'flex-start', alignItems: 'center', justifyContent: 'center', minHeight: 44, minWidth: 44,
    paddingHorizontal: 11, paddingVertical: 5, borderRadius: 12, borderWidth: 1, borderColor: colors.line,
    backgroundColor: colors.white,
  },
  actionPrimary: { backgroundColor: colors.blue, borderColor: colors.blue },
  actionText: { color: colors.blue, fontFamily: 'Manrope_800ExtraBold', fontSize: 12 },
  actionTextPrimary: { color: colors.white },
  dimmed: { opacity: 0.55 },
  badge: { alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 4 },
  badgeText: { fontFamily: 'Manrope_800ExtraBold', fontSize: 11 },
  field: { gap: 4 },
  input: {
    backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 9, minHeight: 44,
    color: colors.navy, fontFamily: 'Manrope_600SemiBold', fontSize: 14,
  },
  multiline: { minHeight: 78, textAlignVertical: 'top' },
  modalHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingBottom: 8,
    backgroundColor: colors.cream, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line,
  },
});
