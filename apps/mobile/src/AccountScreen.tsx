import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Keyboard,
  Linking,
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
import type { AuthOutcome, EmailAuthMode, PendingAuthAction } from './useAuthSession';
import { DEFAULT_RESEND_COOLDOWN_SECONDS, extractCooldownSeconds, validateEmailInput, validatePasswordInput } from './lib/authErrors';
import { LEGAL_URLS, SUPPORT_MAILTO } from './lib/legal';

type AccountScreenProps = {
  accountEmail: string | undefined;
  signedIn: boolean;
  recoveryInProgress: boolean;
  loading: boolean;
  pending: PendingAuthAction;
  configured: boolean;
  preferredMode?: EmailAuthMode;
  promptMessage?: string | null;
  inModal?: boolean;
  backLabel?: string;
  onBack?: () => void;
  onAuthenticate: (mode: EmailAuthMode, email: string, password: string) => Promise<AuthOutcome>;
  onVerifyEmail: (email: string, code: string) => Promise<void>;
  onResendEmailCode: (email: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onRequestPasswordReset: (email: string) => Promise<void>;
  onCompletePasswordReset: (email: string, code: string, password: string) => Promise<void>;
  onCancelPasswordReset: () => Promise<void>;
};

export default function AccountScreen({
  accountEmail,
  signedIn,
  recoveryInProgress,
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
  onRequestPasswordReset,
  onCompletePasswordReset,
  onCancelPasswordReset,
}: AccountScreenProps) {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<EmailAuthMode>(preferredMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [codeResent, setCodeResent] = useState(false);
  const [verificationCopy, setVerificationCopy] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [recoveryStep, setRecoveryStep] = useState<'request' | 'verify' | null>(null);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [recoveryResent, setRecoveryResent] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const emailInput = useRef<NativeTextInput>(null);
  const passwordInput = useRef<NativeTextInput>(null);
  const codeInput = useRef<NativeTextInput>(null);
  const recoveryCodeInput = useRef<NativeTextInput>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown(value => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    setMode(preferredMode);
    setError(null);
    setVerificationEmail(null);
    setCode('');
    setCodeResent(false);
    setRecoveryStep(null);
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
    setVerificationCopy(null);
    setCooldown(0);
    setError(null);
    Keyboard.dismiss();
  };

  const submit = async () => {
    if (disabled) return;

    const trimmedEmail = email.trim();
    setError(null);
    const emailError = validateEmailInput(trimmedEmail);
    if (emailError) {
      showError(emailError);
      emailInput.current?.focus();
      return;
    }
    const passwordError = validatePasswordInput(password, mode);
    if (passwordError) {
      showError(passwordError);
      passwordInput.current?.focus();
      return;
    }

    Keyboard.dismiss();
    try {
      const outcome = await onAuthenticate(mode, trimmedEmail, password);
      setPassword('');
      if (outcome === 'existing-account') {
        setEmail(trimmedEmail);
        showError('An account with this email may already exist. Sign in or reset your password.');
      } else if (outcome === 'verify-unconfirmed' || outcome === 'verify-signup') {
        setVerificationEmail(trimmedEmail);
        setVerificationCopy(outcome === 'verify-unconfirmed'
          ? 'Your email isn’t verified yet. Enter your verification code or tap Resend code to get a new one.'
          : `Enter the verification code emailed to ${trimmedEmail}.`);
        setCooldown(outcome === 'verify-signup' ? DEFAULT_RESEND_COOLDOWN_SECONDS : 0);
        if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility('Verify your email.');
      } else {
        setMode('sign-in');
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
      if (cooldown > 0) return;
      await onResendEmailCode(verificationEmail);
      setCode('');
      setCodeResent(true);
      setCooldown(DEFAULT_RESEND_COOLDOWN_SECONDS);
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility('New code sent.');
    } catch (cause) {
      const wait = (cause as { retryAfterSeconds?: number })?.retryAfterSeconds ?? extractCooldownSeconds(cause);
      if (wait !== null && wait !== undefined) setCooldown(wait);
      showError(cause instanceof Error ? cause.message : 'Couldn’t resend the code. Please try again.');
    }
  };

  const openRecovery = () => {
    setRecoveryEmail(email);
    setRecoveryStep('request');
    setRecoveryResent(false);
    setError(null);
  };

  const backToSignIn = async () => {
    if (recoveryInProgress) await onCancelPasswordReset();
    setRecoveryStep(null); setRecoveryCode(''); setRecoveryResent(false); setNewPassword(''); setCooldown(0); setError(null);
  };

  const requestRecovery = async () => {
    const emailError = validateEmailInput(recoveryEmail);
    if (emailError) { showError(emailError); return; }
    setError(null);
    setRecoveryResent(false);
    try {
      await onRequestPasswordReset(recoveryEmail);
      setRecoveryEmail(recoveryEmail.trim().toLowerCase()); setRecoveryStep('verify');
      setCooldown(DEFAULT_RESEND_COOLDOWN_SECONDS);
    } catch (cause) {
      const wait = (cause as { retryAfterSeconds?: number })?.retryAfterSeconds ?? extractCooldownSeconds(cause);
      if (wait !== null && wait !== undefined) setCooldown(wait);
      showError(cause instanceof Error ? cause.message : 'Couldn’t send a reset code. Please try again.');
    }
  };

  const resendRecovery = async () => {
    if (cooldown > 0) return;
    setError(null);
    setRecoveryResent(false);
    try {
      await onRequestPasswordReset(recoveryEmail);
      setRecoveryCode(''); setRecoveryResent(true); setCooldown(DEFAULT_RESEND_COOLDOWN_SECONDS);
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility('New reset code sent.');
    } catch (cause) {
      const wait = (cause as { retryAfterSeconds?: number })?.retryAfterSeconds ?? extractCooldownSeconds(cause);
      if (wait !== null && wait !== undefined) setCooldown(wait);
      showError(cause instanceof Error ? cause.message : 'Couldn’t resend the code. Please try again.');
    }
  };

  const submitRecovery = async () => {
    const passwordError = validatePasswordInput(newPassword, 'recovery');
    if (passwordError) { showError(passwordError); return; }
    if (!recoveryInProgress && !recoveryCode) { showError('Enter your reset code.'); recoveryCodeInput.current?.focus(); return; }
    setError(null);
    try {
      await onCompletePasswordReset(recoveryEmail, recoveryCode, newPassword);
      setRecoveryStep(null); setRecoveryCode(''); setNewPassword(''); setPassword(''); setEmail(recoveryEmail); setMode('sign-in');
    } catch (cause) { showError(cause instanceof Error ? cause.message : 'Couldn’t reset your password. Please try again.'); }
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

  async function openExternal(url: string) {
    try { if (await Linking.canOpenURL(url)) await Linking.openURL(url); } catch { /* Keep the account screen usable if no handler is available. */ }
  }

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
          onPress={() => {
            if (recoveryInProgress) void onCancelPasswordReset();
            onBack();
          }}
          style={styles.back}
          labelStyle={styles.buttonLabel}
        >
          {backLabel}
        </Button>
      )}
      <Text accessibilityRole="header" style={styles.heading}>
        {(signedIn && !recoveryInProgress) || loading ? 'Account' : recoveryStep ? recoveryStep === 'request' ? 'Reset password' : 'Enter reset code' : verificationEmail ? 'Verify your email' : creating ? 'Create an account' : 'Sign in'}
      </Text>

      {loading ? (
        <ActivityIndicator accessibilityLabel="Loading account" color={colors.blue} />
      ) : signedIn && !recoveryInProgress ? (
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
            {codeResent ? 'New code sent. ' : ''}
            {verificationCopy ?? `Enter the verification code emailed to ${verificationEmail}.`}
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
              disabled={disabled || cooldown > 0}
              loading={pending === 'resend-code'}
              onPress={() => void resend()}
              contentStyle={styles.secondaryContent}
              labelStyle={styles.buttonLabel}
            >
              {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
            </Button>
            <Button disabled={busy} onPress={leaveVerification} contentStyle={styles.secondaryContent} labelStyle={styles.buttonLabel}>
              Back to sign in
            </Button>
          </View>
        </>
      ) : recoveryStep ? (
        <>
          <Text style={styles.copy} accessibilityLiveRegion="polite">
            {recoveryStep === 'request'
              ? 'Enter the email address for your account and we’ll send a reset code.'
              : `${recoveryResent ? 'New reset code sent. ' : ''}Enter the reset code emailed to ${recoveryEmail}. ${cooldown > 0 ? `Resend available in ${cooldown}s.` : 'You can request another code if needed.'}`}
          </Text>
          <View style={styles.card}>
            {errorMessage}
            {recoveryStep === 'request' ? <TextInput mode="outlined" label="Email" accessibilityLabel="Recovery email" testID="auth-recovery-email-input" style={styles.input} outlineStyle={styles.inputOutline} disabled={disabled} value={recoveryEmail} onChangeText={setRecoveryEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" /> : <>
              {recoveryInProgress ? <Text style={styles.copy}>Code verified. Choose a new password to finish.</Text> : <TextInput ref={recoveryCodeInput} mode="outlined" label="Reset code" accessibilityLabel="Reset code" testID="auth-recovery-code-input" style={styles.input} outlineStyle={styles.inputOutline} disabled={disabled} value={recoveryCode} onChangeText={value => setRecoveryCode(value.replace(/\D/g, ''))} keyboardType="number-pad" autoComplete="one-time-code" />}
              <TextInput
                mode="outlined"
                label="New password"
                accessibilityLabel="New password"
                testID="auth-recovery-password-input"
                style={styles.input}
                outlineStyle={styles.inputOutline}
                disabled={disabled}
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
                autoComplete={Platform.OS === 'ios' ? 'off' : 'new-password'}
                textContentType={Platform.OS === 'ios' ? 'oneTimeCode' : undefined}
                autoCapitalize="none"
              />
            </>}
            <Button mode="contained" testID={recoveryStep === 'request' ? 'auth-recovery-send' : 'auth-recovery-submit'} disabled={disabled} loading={pending === (recoveryStep === 'request' ? 'request-recovery' : 'reset-password')} onPress={() => void (recoveryStep === 'request' ? requestRecovery() : submitRecovery())} style={styles.button} contentStyle={styles.buttonContent} labelStyle={styles.buttonLabel}>{recoveryStep === 'request' ? 'Send reset code' : 'Reset password'}</Button>
            {recoveryStep === 'verify' && <Button testID="auth-recovery-resend" disabled={disabled || cooldown > 0} loading={pending === 'request-recovery'} onPress={() => void resendRecovery()} contentStyle={styles.secondaryContent} labelStyle={styles.buttonLabel}>{cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}</Button>}
            <Button testID="auth-recovery-back" disabled={busy} onPress={() => void backToSignIn()} contentStyle={styles.secondaryContent} labelStyle={styles.buttonLabel}>Back to sign in</Button>
          </View>
        </>
      ) : (
        <>
          <Text testID="auth-prompt-copy" style={styles.copy}>
            {promptMessage ?? (creating
              ? 'Create an account to book services, message assistants, or switch to Assistant mode.'
              : 'You’re browsing as a guest. Sign in to confirm bookings, message assistants, or switch to Assistant mode.')}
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
              autoComplete={creating ? (Platform.OS === 'ios' ? 'off' : 'new-password') : 'current-password'}
              textContentType={Platform.OS === 'ios' ? (creating ? 'oneTimeCode' : 'password') : undefined}
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={() => void submit()}
            />
            {!creating && (
              <Button
                testID="auth-forgot-password"
                disabled={busy}
                onPress={openRecovery}
                contentStyle={styles.secondaryContent}
                labelStyle={styles.buttonLabel}
              >
                Forgot password?
              </Button>
            )}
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
      <View style={styles.legalLinks}>
        <Text accessibilityRole="link" onPress={() => void openExternal(LEGAL_URLS.privacy)} style={styles.legalLink}>Privacy Policy</Text>
        <Text accessibilityRole="link" onPress={() => void openExternal(LEGAL_URLS.terms)} style={styles.legalLink}>Terms of Service</Text>
        <Text accessibilityRole="link" onPress={() => void openExternal(SUPPORT_MAILTO)} style={styles.legalLink}>Contact</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  legalLinks: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 16, paddingTop: 8 },
  legalLink: { color: colors.muted, fontSize: 12, textDecorationLine: 'underline' },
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
