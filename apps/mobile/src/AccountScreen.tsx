import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextInput as NativeTextInput,
} from 'react-native';
import { ActivityIndicator, Button, HelperText, TextInput } from 'react-native-paper';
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
  onVerifyEmail: (email: string, code: string) => Promise<void>;
  onResendEmailCode: (email: string) => Promise<void>;
  onSignOut: () => Promise<void>;
};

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
  onVerifyEmail,
  onResendEmailCode,
  onSignOut,
}: AccountScreenProps) {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<EmailAuthMode>(preferredMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [codeResent, setCodeResent] = useState(false);
  const emailInput = useRef<NativeTextInput>(null);
  const passwordInput = useRef<NativeTextInput>(null);
  const codeInput = useRef<NativeTextInput>(null);

  useEffect(() => {
    setMode(preferredMode);
    setError(null);
    setVerificationEmail(null);
    setCode('');
    setCodeResent(false);
  }, [preferredMode]);

  const creating = mode === 'sign-up';
  const busy = pending !== null;
  const disabled = loading || busy || !configured;
  const submitLabel = creating ? 'Create account' : 'Sign in';

  const showError = (message: string) => {
    setError(message);
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  };

  const switchMode = () => {
    setMode(creating ? 'sign-in' : 'sign-up');
    setError(null);
    setPassword('');
  };

  const leaveVerification = () => {
    setMode('sign-in');
    setVerificationEmail(null);
    setCode('');
    setCodeResent(false);
    setError(null);
    Keyboard.dismiss();
  };

  const submit = async () => {
    if (disabled) return;

    const trimmedEmail = email.trim();
    setError(null);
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
      if (hasSession) {
        setMode('sign-in');
      } else {
        setVerificationEmail(trimmedEmail);
        if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility('Verify your email.');
      }
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : 'Please try again.');
    }
  };

  const verify = async () => {
    if (disabled || !verificationEmail) return;
    setError(null);
    if (!code) {
      showError('Enter your verification code.');
      codeInput.current?.focus();
      return;
    }

    Keyboard.dismiss();
    try {
      await onVerifyEmail(verificationEmail, code);
      leaveVerification();
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : 'Couldn’t verify the code. Please try again.');
    }
  };

  const resend = async () => {
    if (disabled || !verificationEmail) return;
    setError(null);
    setCodeResent(false);
    try {
      await onResendEmailCode(verificationEmail);
      setCode('');
      setCodeResent(true);
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility('New code sent.');
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : 'Couldn’t resend the code. Please try again.');
    }
  };

  const signOut = async () => {
    setError(null);
    try {
      await onSignOut();
      setEmail('');
      setPassword('');
      setMode('sign-in');
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : 'Couldn’t sign out. Please try again.');
    }
  };

  const errorMessage = error && (
    <HelperText type="error" padding="none" visible accessibilityRole="alert" accessibilityLiveRegion="polite">
      {error}
    </HelperText>
  );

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
      {onBack && (
        <Button
          testID="auth-modal-back"
          icon={({ size, color }) => <ArrowLeft size={size} color={color} />}
          onPress={onBack}
          style={styles.back}
          labelStyle={styles.buttonLabel}
        >
          {backLabel}
        </Button>
      )}
      <Text accessibilityRole="header" style={styles.heading}>
        {signedIn || loading ? 'Account' : verificationEmail ? 'Verify your email' : creating ? 'Create an account' : 'Sign in'}
      </Text>

      {loading ? (
        <ActivityIndicator accessibilityLabel="Loading account" color={colors.blue} />
      ) : signedIn ? (
        <View style={styles.card}>
          <Text style={styles.label}>Signed in as</Text>
          <Text testID="auth-account-email" style={styles.email}>{accountEmail}</Text>
          {errorMessage}
          <Button
            mode="outlined"
            testID="auth-sign-out"
            disabled={busy}
            loading={pending === 'sign-out'}
            onPress={() => void signOut()}
            style={styles.button}
            contentStyle={styles.buttonContent}
            labelStyle={styles.buttonLabel}
          >
            Sign out
          </Button>
        </View>
      ) : verificationEmail ? (
        <>
          <Text style={styles.copy} accessibilityLiveRegion="polite">
            {codeResent ? 'New code sent. ' : ''}Enter the verification code emailed to{' '}
            <Text style={styles.label}>{verificationEmail}</Text>.
          </Text>
          <View style={styles.card}>
            {errorMessage}
            <TextInput
              ref={codeInput}
              mode="outlined"
              label="Verification code"
              accessibilityLabel="Verification code"
              testID="auth-code-input"
              style={styles.input}
              outlineStyle={styles.inputOutline}
              disabled={disabled}
              value={code}
              onChangeText={value => setCode(value.replace(/\D/g, ''))}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              returnKeyType="done"
              onSubmitEditing={() => void verify()}
            />
            <Button
              mode="contained"
              testID="auth-verify"
              disabled={disabled}
              loading={pending === 'verify-email'}
              onPress={() => void verify()}
              style={styles.button}
              contentStyle={styles.buttonContent}
              labelStyle={styles.buttonLabel}
            >
              Verify and sign in
            </Button>
            <Button
              testID="auth-resend-code"
              disabled={disabled}
              loading={pending === 'resend-code'}
              onPress={() => void resend()}
              contentStyle={styles.secondaryContent}
              labelStyle={styles.buttonLabel}
            >
              Resend code
            </Button>
            <Button disabled={busy} onPress={leaveVerification} contentStyle={styles.secondaryContent} labelStyle={styles.buttonLabel}>
              Back to sign in
            </Button>
          </View>
        </>
      ) : (
        <>
          <Text testID="auth-prompt-copy" style={styles.copy}>
            {promptMessage ?? (creating
              ? 'Create an account to book services, message helpers, or switch to Helper mode.'
              : 'You’re browsing as a guest. Sign in to confirm bookings, message helpers, or switch to Helper mode.')}
          </Text>
          <View style={styles.card}>
            {!configured && <HelperText type="error" padding="none" visible>Account sign-in is unavailable.</HelperText>}
            {errorMessage}
            <TextInput
              ref={emailInput}
              mode="outlined"
              label="Email"
              accessibilityLabel="Email"
              testID="auth-email-input"
              style={styles.input}
              outlineStyle={styles.inputOutline}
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
              mode="outlined"
              label="Password"
              accessibilityLabel="Password"
              testID="auth-password-input"
              style={styles.input}
              outlineStyle={styles.inputOutline}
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
              mode="contained"
              testID="auth-submit"
              disabled={disabled}
              loading={pending === mode}
              onPress={() => void submit()}
              style={styles.button}
              contentStyle={styles.buttonContent}
              labelStyle={styles.buttonLabel}
            >
              {submitLabel}
            </Button>
            <Button
              testID={creating ? 'auth-show-sign-in' : 'auth-show-sign-up'}
              disabled={busy}
              onPress={switchMode}
              contentStyle={styles.secondaryContent}
              labelStyle={styles.buttonLabel}
            >
              {creating ? 'Sign in' : 'Create an account'}
            </Button>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 108, gap: 12 },
  back: { alignSelf: 'flex-start', marginBottom: 4 },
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
  input: { backgroundColor: colors.white },
  inputOutline: { borderRadius: 12 },
  button: { borderRadius: 12 },
  buttonContent: { minHeight: 48 },
  secondaryContent: { minHeight: 44 },
  buttonLabel: { fontFamily: 'Manrope_800ExtraBold' },
});
