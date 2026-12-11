import { useRef, useState, type ComponentRef } from 'react';
import {
  AccessibilityInfo,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ActivityIndicator, Button, HelperText, TextInput } from 'react-native-paper';
import { colors } from './data';
import type { EmailAuthMode, PendingAuthAction } from './useAuthSession';

type AccountScreenProps = {
  accountEmail: string | undefined;
  signedIn: boolean;
  guestSession: boolean;
  loading: boolean;
  pending: PendingAuthAction;
  configured: boolean;
  onAuthenticate: (mode: EmailAuthMode, email: string, password: string) => Promise<boolean>;
  onConfirmEmail: (email: string, code: string) => Promise<boolean>;
  onResendConfirmation: (email: string) => Promise<void>;
  onSignOut: () => Promise<void>;
};

export default function AccountScreen({
  accountEmail,
  signedIn,
  guestSession,
  loading,
  pending,
  configured,
  onAuthenticate,
  onConfirmEmail,
  onResendConfirmation,
  onSignOut,
}: AccountScreenProps) {
  const [mode, setMode] = useState<EmailAuthMode>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const emailInput = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const creating = mode === 'sign-up';
  const busy = pending !== null;
  const disabled = loading || busy || !configured;
  const showError = (message: string) => {
    setError(message);
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  };

  const resetForm = () => {
    setError(null);
    setNotice(null);
    setConfirmationEmail(null);
    setCode('');
    setPassword('');
  };

  const submit = async () => {
    if (disabled) return;

    const trimmedEmail = email.trim();
    setError(null);
    setNotice(null);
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
      if (!hasSession) setConfirmationEmail(trimmedEmail);
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : 'Please try again.');
    }
  };

  const confirmEmail = async () => {
    if (disabled || !confirmationEmail) return;
    if (code.length !== 6) {
      showError('Enter the 6-digit code from your email.');
      return;
    }

    setError(null);
    setNotice(null);
    Keyboard.dismiss();
    try {
      const hasSession = await onConfirmEmail(confirmationEmail, code);
      resetForm();
      if (!hasSession) setNotice('Email confirmed. Sign in with your password to continue.');
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : 'Couldn’t verify the code. Please try again.');
    }
  };

  const resendConfirmation = async () => {
    if (disabled || !confirmationEmail) return;
    setError(null);
    setNotice(null);
    try {
      await onResendConfirmation(confirmationEmail);
      setCode('');
      const message = 'A new code has been sent. Use the latest email.';
      setNotice(message);
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : 'Couldn’t resend the code. Please try again.');
    }
  };

  const signOut = async () => {
    setError(null);
    try {
      await onSignOut();
      setEmail('');
      setMode('sign-in');
      resetForm();
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : 'Couldn’t sign out. Please try again.');
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      keyboardShouldPersistTaps="handled"
    >
      <Text accessibilityRole="header" style={styles.heading}>
        {signedIn || loading ? 'Account' : confirmationEmail ? 'Confirm your email' : creating ? 'Create an account' : 'Sign in'}
      </Text>

      {loading ? (
        <ActivityIndicator accessibilityLabel="Loading account" color={colors.blue} />
      ) : signedIn ? (
        <View style={styles.card}>
          <Text style={styles.label}>Signed in as</Text>
          <Text testID="auth-account-email" style={styles.email}>{accountEmail}</Text>
          {error && <HelperText type="error" accessibilityRole="alert">{error}</HelperText>}
          <Button
            testID="auth-sign-out"
            mode="contained-tonal"
            loading={pending === 'sign-out'}
            disabled={busy}
            onPress={() => void signOut()}
          >
            Sign out
          </Button>
        </View>
      ) : (
        <>
          {confirmationEmail ? (
            <Text style={styles.copy}>Enter the 6-digit code sent to {confirmationEmail}.</Text>
          ) : (
            <Text style={styles.copy}>You’re browsing as a guest. Sign in to book with your account.</Text>
          )}
          {guestSession && (
            <Text style={styles.notice}>
              Switching to an account ends this guest session and access to its bookings.
              Save any booking references before continuing.
            </Text>
          )}
          <View style={styles.card}>
            {!configured && <HelperText type="error">Account sign-in is unavailable.</HelperText>}
            {notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}
            {error && <HelperText type="error" accessibilityRole="alert" accessibilityLiveRegion="polite">{error}</HelperText>}
            {confirmationEmail ? (
              <>
                <TextInput
                  testID="auth-code-input"
                  label="Verification code"
                  accessibilityLabel="Verification code"
                  mode="outlined"
                  disabled={disabled}
                  value={code}
                  onChangeText={(value) => setCode(value.replace(/[^0-9]/g, '').slice(0, 6))}
                  keyboardType="number-pad"
                  autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
                  returnKeyType="done"
                  onSubmitEditing={() => void confirmEmail()}
                />
                <Button
                  testID="auth-verify-code"
                  mode="contained"
                  loading={pending === 'verify-email'}
                  disabled={disabled}
                  onPress={() => void confirmEmail()}
                >
                  Verify email
                </Button>
                <Button
                  testID="auth-resend-code"
                  loading={pending === 'resend-email'}
                  disabled={disabled}
                  onPress={() => void resendConfirmation()}
                >
                  Send a new code
                </Button>
                <Button disabled={busy} onPress={resetForm}>Back to sign in</Button>
              </>
            ) : (
              <>
                <TextInput
                  ref={emailInput}
                  testID="auth-email-input"
                  label="Email"
                  accessibilityLabel="Email"
                  mode="outlined"
                  disabled={disabled}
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
                <TextInput
                  ref={passwordInput}
                  testID="auth-password-input"
                  label="Password"
                  accessibilityLabel="Password"
                  mode="outlined"
                  disabled={disabled}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete={creating ? 'new-password' : 'current-password'}
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={() => void submit()}
                />
                <Button
                  testID="auth-submit"
                  mode="contained"
                  loading={pending === 'sign-up' || pending === 'sign-in'}
                  disabled={disabled}
                  onPress={() => void submit()}
                >
                  {creating ? 'Create account' : 'Sign in'}
                </Button>
                <Button
                  testID={creating ? 'auth-show-sign-in' : 'auth-show-sign-up'}
                  disabled={busy}
                  onPress={() => {
                    setMode(creating ? 'sign-in' : 'sign-up');
                    resetForm();
                  }}
                >
                  {creating ? 'Sign in' : 'Create an account'}
                </Button>
              </>
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 108, gap: 12 },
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
  label: { color: colors.navy, fontFamily: 'Manrope_700Bold', fontSize: 14 },
  email: { color: colors.navy, fontFamily: 'Manrope_500Medium', fontSize: 16 },
  notice: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.pale,
    color: colors.navy,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 19,
  },
});
