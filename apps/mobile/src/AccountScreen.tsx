import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { colors } from './data';
import type { EmailAuthMode, PendingAuthAction } from './useAuthSession';

type AccountScreenProps = {
  accountEmail: string | undefined;
  signedIn: boolean;
  loading: boolean;
  pending: PendingAuthAction;
  configured: boolean;
  preferredMode?: EmailAuthMode;
  promptMessage?: string | null;
  inModal?: boolean;
  backLabel?: string;
  onBack?: () => void;
  onAuthenticate: (mode: EmailAuthMode, email: string, password: string) => Promise<boolean>;
  onSignOut: () => Promise<void>;
};

const CONFIRM_EMAIL = 'Check your email to confirm your account, then return here to sign in.';

export default function AccountScreen({
  accountEmail,
  signedIn,
  loading,
  pending,
  configured,
  preferredMode = 'sign-in',
  promptMessage,
  inModal = false,
  backLabel = 'Back',
  onBack,
  onAuthenticate,
  onSignOut,
}: AccountScreenProps) {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<EmailAuthMode>(preferredMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState(false);

  useEffect(() => {
    setMode(preferredMode);
    setError(null);
    setConfirmation(false);
  }, [preferredMode]);
  const emailInput = useRef<TextInput>(null);
  const passwordInput = useRef<TextInput>(null);
  const creating = mode === 'sign-up';
  const busy = pending !== null;
  const disabled = loading || busy || !configured;
  const submitLabel = pending === 'sign-up' ? 'Creating account…'
    : pending === 'sign-in' ? 'Signing in…'
      : creating ? 'Create account' : 'Sign in';

  const showError = (message: string) => {
    setError(message);
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  };

  const switchMode = () => {
    setMode(creating ? 'sign-in' : 'sign-up');
    setError(null);
    setConfirmation(false);
    setPassword('');
  };

  const submit = async () => {
    if (disabled) return;

    const trimmedEmail = email.trim();
    setError(null);
    setConfirmation(false);
    if (!trimmedEmail) {
      showError('Enter your email address.');
      emailInput.current?.focus();
      return;
    }
    if (!password) {
      showError('Enter your password.');
      passwordInput.current?.focus();
      return;
    }

    Keyboard.dismiss();
    try {
      const hasSession = await onAuthenticate(mode, trimmedEmail, password);
      setPassword('');
      setMode('sign-in');
      if (creating && !hasSession) {
        setConfirmation(true);
        if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(CONFIRM_EMAIL);
      }
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : 'Please try again.');
    }
  };

  const signOut = async () => {
    setError(null);
    try {
      await onSignOut();
      setEmail('');
      setPassword('');
      setMode('sign-in');
      setConfirmation(false);
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : 'Couldn’t sign out. Please try again.');
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        inModal && { paddingTop: insets.top + 12, paddingBottom: Math.max(insets.bottom, 24) + 24 },
      ]}
      automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      keyboardShouldPersistTaps="handled"
    >
      {onBack ? (
        <Pressable
          testID="auth-modal-back"
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          onPress={onBack}
          style={({ pressed }) => [styles.backRow, pressed && styles.dimmed]}
        >
          <View style={styles.backIcon}>
            <ArrowLeft size={18} color={colors.navy} />
          </View>
          <Text style={styles.backText}>{backLabel}</Text>
        </Pressable>
      ) : null}
      <Text accessibilityRole="header" style={styles.heading}>
        {signedIn || loading ? 'Account' : creating ? 'Create an account' : 'Sign in'}
      </Text>

      {loading ? (
        <ActivityIndicator accessibilityLabel="Loading account" color={colors.blue} />
      ) : signedIn ? (
        <View style={styles.card}>
          <Text style={styles.label}>Signed in as</Text>
          <Text testID="auth-account-email" style={styles.email}>{accountEmail}</Text>
          {error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
          <Pressable
            testID="auth-sign-out"
            accessibilityRole="button"
            accessibilityState={{ disabled: busy, busy }}
            disabled={busy}
            onPress={() => void signOut()}
            style={({ pressed }) => [styles.secondaryButton, (pressed || busy) && styles.dimmed]}
          >
            <Text style={styles.secondaryText}>{pending === 'sign-out' ? 'Signing out…' : 'Sign out'}</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <Text testID="auth-prompt-copy" style={styles.copy}>
            {promptMessage ?? 'You’re browsing as a guest. Sign in to confirm bookings, message helpers, or switch to Helper mode.'}
          </Text>
          <View style={styles.card}>
            {!configured && <Text style={styles.error}>Account sign-in is unavailable.</Text>}
            {confirmation && (
              <Text accessibilityLiveRegion="polite" style={styles.notice}>{CONFIRM_EMAIL}</Text>
            )}
            {error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
            <View style={styles.field}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                ref={emailInput}
                testID="auth-email-input"
                accessibilityLabel="Email"
                style={styles.input}
                editable={!disabled}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => passwordInput.current?.focus()}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                ref={passwordInput}
                testID="auth-password-input"
                accessibilityLabel="Password"
                style={styles.input}
                editable={!disabled}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoComplete={creating ? 'new-password' : 'current-password'}
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={() => void submit()}
              />
            </View>
            <Pressable
              testID="auth-submit"
              accessibilityRole="button"
              accessibilityState={{ disabled, busy }}
              disabled={disabled}
              onPress={() => void submit()}
              style={({ pressed }) => [styles.primaryButton, (pressed || disabled) && styles.dimmed]}
            >
              <Text style={styles.primaryText}>{submitLabel}</Text>
            </Pressable>
            <Pressable
              testID={creating ? 'auth-show-sign-in' : 'auth-show-sign-up'}
              accessibilityRole="button"
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={switchMode}
              style={({ pressed }) => [styles.switchButton, pressed && styles.dimmed]}
            >
              <Text style={styles.secondaryText}>{creating ? 'Sign in' : 'Create an account'}</Text>
            </Pressable>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 108, gap: 12 },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  backIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: { color: colors.navy, fontFamily: 'Manrope_700Bold', fontSize: 14 },
  heading: {
    color: colors.navy,
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.7,
  },
  copy: { color: colors.muted, fontFamily: 'Manrope_500Medium', fontSize: 14, lineHeight: 20 },
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 12,
  },
  field: { gap: 6 },
  label: { color: colors.navy, fontFamily: 'Manrope_700Bold', fontSize: 14 },
  email: { color: colors.navy, fontFamily: 'Manrope_500Medium', fontSize: 16 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    color: colors.navy,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'Manrope_500Medium',
    fontSize: 16,
  },
  notice: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.pale,
    color: colors.navy,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 19,
  },
  error: { color: '#991B1B', fontFamily: 'Manrope_600SemiBold', fontSize: 13, lineHeight: 19 },
  primaryButton: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: colors.blue,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButton: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: colors.pale,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: colors.white, fontFamily: 'Manrope_800ExtraBold', fontSize: 14, textAlign: 'center' },
  secondaryText: { color: colors.blue, fontFamily: 'Manrope_800ExtraBold', fontSize: 14, textAlign: 'center' },
  dimmed: { opacity: 0.65 },
});
