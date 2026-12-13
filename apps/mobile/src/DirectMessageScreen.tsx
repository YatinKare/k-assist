import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  AlertCircle,
  ArrowLeft,
  MessageCircle,
  RefreshCw,
  Send,
} from 'lucide-react-native';
import { colors } from './data';
import {
  fetchClientMessagesForAssistant,
  fetchHelperMessages,
  sendAssistantMessage,
  sendHelperMessage,
  type DirectMessage,
} from './lib/messageApi';
import type { BookingSession } from './lib/supabase';
import type { HelperProfile } from './types';

export type DirectMessageScreenProps = {
  session: BookingSession | null;
  signedIn: boolean;
  authLoading: boolean;
  onBackToProfile: () => void;
  onGoToSignIn: () => void;
} & (
  | { helper: HelperProfile; client?: never }
  | { client: { id: string; name: string }; helper?: never }
);

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

function pad2(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

export function formatMessageTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  const kst = new Date(parsed.getTime() + KST_OFFSET_MS);
  const nowKst = new Date(Date.now() + KST_OFFSET_MS);
  const timeText = `${pad2(kst.getUTCHours())}:${pad2(kst.getUTCMinutes())}`;

  const isSameDay =
    kst.getUTCFullYear() === nowKst.getUTCFullYear() &&
    kst.getUTCMonth() === nowKst.getUTCMonth() &&
    kst.getUTCDate() === nowKst.getUTCDate();

  if (isSameDay) {
    return timeText;
  }
  return `${MONTHS[kst.getUTCMonth()]} ${kst.getUTCDate()} · ${timeText}`;
}

export default function DirectMessageScreen({
  helper,
  client,
  session,
  signedIn,
  authLoading,
  onBackToProfile,
  onGoToSignIn,
}: DirectMessageScreenProps) {
  const insets = useSafeAreaInsets();
  const scrollViewRef = useRef<ScrollView>(null);
  const inputRef = useRef<TextInput>(null);
  const requestIdRef = useRef(0);

  const participant = helper ?? client;
  const { id: participantId, name: participantName } = participant;
  const firstName = participantName.trim().split(/\s+/)[0] || participantName;
  const subtitle = helper ? [`${helper.area}, Busan`, ...helper.languages.slice(0, 2)].join(' · ') : 'Client';
  const starterPrompts = helper ? [
    `Hi ${firstName}, are you available this week?`,
    'Quick question about your services',
    `Can we meet near ${helper.area}?`,
  ] : [];
  const fetchMessages = client ? fetchClientMessagesForAssistant : fetchHelperMessages;
  const sendMessage = client ? sendAssistantMessage : sendHelperMessage;
  const backLabel = client ? 'Back to dashboard' : 'Back to profile';

  const activeSession =
    signedIn && session && !session.isAnonymous && !session.signal.aborted
      ? session
      : null;

  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const scrollToBottom = useCallback((animated: boolean) => {
    requestAnimationFrame(() => {
      scrollViewRef.current?.scrollToEnd({ animated });
    });
  }, []);

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`Messages with ${participantName}`);
  }, [participantName]);

  const loadMessages = useCallback(async () => {
    if (!activeSession) {
      setMessages([]);
      setLoadError(null);
      setLoading(false);
      return;
    }

    const requestId = ++requestIdRef.current;
    setLoading(true);
    setLoadError(null);

    try {
      const rows = await fetchMessages(participantId, activeSession);
      if (requestIdRef.current !== requestId || activeSession.signal.aborted) {
        return;
      }
      setMessages(rows);
      scrollToBottom(false);
    } catch (error) {
      if (requestIdRef.current !== requestId || activeSession.signal.aborted) {
        return;
      }
      setLoadError(
        error instanceof Error ? error.message : 'Could not load your messages.',
      );
    } finally {
      if (requestIdRef.current === requestId) {
        setLoading(false);
      }
    }
  }, [activeSession, fetchMessages, participantId, scrollToBottom]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  const handleSelectStarter = useCallback((prompt: string) => {
    void Haptics.selectionAsync();
    setDraft(prompt);
    setSendError(null);
    inputRef.current?.focus();
  }, []);

  const handleSend = useCallback(async () => {
    if (!activeSession || loading || sending) return;
    const trimmed = draft.trim();
    if (!trimmed) return;

    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSending(true);
    setSendError(null);

    try {
      const created = await sendMessage(participantId, trimmed, activeSession);
      if (activeSession.signal.aborted) {
        return;
      }
      setMessages(prev => [...prev, created]);
      setDraft('');
      scrollToBottom(true);
    } catch (error) {
      if (!activeSession.signal.aborted) {
        setSendError(
          error instanceof Error
            ? error.message
            : 'Could not send your message. Please try again.',
        );
      }
    } finally {
      setSending(false);
    }
  }, [activeSession, draft, loading, participantId, scrollToBottom, sendMessage, sending]);

  const canSend = Boolean(activeSession && draft.trim().length > 0 && !loading && !sending);

  return (
    <View style={styles.screen} accessibilityViewIsModal>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          testID="dm-back-button"
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          onPress={onBackToProfile}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <ArrowLeft size={20} color={colors.navy} />
        </Pressable>
        {helper ? (
          <Image
            source={helper.image}
            resizeMode="cover"
            style={[styles.avatar, { backgroundColor: helper.color }]}
          />
        ) : (
          <View style={styles.signInIconBadge}><MessageCircle size={19} color={colors.blue} /></View>
        )}
        <View style={styles.headerTextWrap}>
          <Text style={styles.headerName} numberOfLines={1}>
            {participantName}
          </Text>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
      </View>

      {authLoading ? (
        <View style={styles.centeredState}>
          <ActivityIndicator size="small" color={colors.blue} />
          <Text style={styles.centeredStateText}>Checking your account...</Text>
        </View>
      ) : !activeSession ? (
        <View
          style={[
            styles.signInContainer,
            { paddingBottom: Math.max(insets.bottom, 20) },
          ]}
        >
          <View testID="dm-sign-in-prompt" style={styles.signInCard}>
            <View style={styles.signInIconBadge}>
              <MessageCircle size={24} color={colors.blue} strokeWidth={2} />
            </View>
            <Text style={styles.signInTitle}>
              Sign in to message {firstName}
            </Text>
            <Text style={styles.signInCopy}>
              Sign in with your account to message {participantName} directly and keep your
              conversation saved across visits.
            </Text>
            <Pressable
              testID="dm-go-to-sign-in"
              accessibilityRole="button"
              accessibilityLabel="Sign in to message"
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onGoToSignIn();
              }}
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
            >
              <Text style={styles.primaryButtonText}>Sign in to message</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={backLabel}
              onPress={onBackToProfile}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryButtonText}>{backLabel}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            ref={scrollViewRef}
            style={styles.flex}
            contentContainerStyle={[
              styles.messageListContent,
              messages.length === 0 && styles.messageListContentCentered,
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={client ? (
              <RefreshControl refreshing={loading} onRefresh={() => { if (!sending) void loadMessages(); }} />
            ) : undefined}
          >
            {loading ? (
              <View style={styles.stateCard}>
                <ActivityIndicator size="small" color={colors.blue} />
                <Text style={styles.stateTitle}>Loading conversation...</Text>
              </View>
            ) : loadError ? (
              <View style={styles.stateCard}>
                <AlertCircle size={22} color="#B91C1C" strokeWidth={1.8} />
                <Text style={styles.stateTitle}>Couldn’t load messages</Text>
                <Text style={styles.stateCopy}>{loadError}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Try again"
                  onPress={() => void loadMessages()}
                  style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
                >
                  <RefreshCw size={14} color={colors.blue} strokeWidth={2} />
                  <Text style={styles.retryButtonText}>Try again</Text>
                </Pressable>
              </View>
            ) : messages.length === 0 ? (
              <View testID="dm-empty-state" style={styles.emptyCard}>
                <View style={styles.emptyIconBadge}>
                  <MessageCircle size={22} color={colors.blue} strokeWidth={2} />
                </View>
                <Text style={styles.emptyTitle}>Say hello to {firstName}</Text>
                <Text style={styles.emptyCopy}>
                  {client
                    ? 'Coordinate your booking and share meeting details here.'
                    : 'Ask about availability, meeting locations, or anything you need help with before booking.'}
                </Text>
                <View style={styles.starterList}>
                  {starterPrompts.map(prompt => (
                    <Pressable
                      key={prompt}
                      accessibilityRole="button"
                      accessibilityLabel={`Use message: ${prompt}`}
                      onPress={() => handleSelectStarter(prompt)}
                      style={({ pressed }) => [
                        styles.starterChip,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.starterChipText}>{prompt}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : (
              messages.map(msg => {
                const isOutgoing = msg.senderId === activeSession.userId;
                const timeLabel = formatMessageTime(msg.createdAt);
                return (
                  <View
                    key={msg.id}
                    style={[
                      styles.messageRow,
                      isOutgoing ? styles.messageRowOutgoing : styles.messageRowIncoming,
                    ]}
                  >
                    <View
                      style={[
                        styles.bubble,
                        isOutgoing ? styles.bubbleOutgoing : styles.bubbleIncoming,
                      ]}
                    >
                      <Text
                        style={[
                          styles.bubbleText,
                          isOutgoing
                            ? styles.bubbleTextOutgoing
                            : styles.bubbleTextIncoming,
                        ]}
                      >
                        {msg.body}
                      </Text>
                      {timeLabel ? (
                        <Text
                          style={[
                            styles.timestamp,
                            isOutgoing
                              ? styles.timestampOutgoing
                              : styles.timestampIncoming,
                          ]}
                        >
                          {timeLabel}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>

          {sendError ? (
            <View style={styles.errorBanner} accessibilityLiveRegion="polite">
              <AlertCircle size={15} color="#B91C1C" strokeWidth={2} />
              <Text style={styles.errorBannerText}>{sendError}</Text>
            </View>
          ) : null}

          <View
            style={[
              styles.composerWrap,
              { paddingBottom: Math.max(insets.bottom, 12) },
            ]}
          >
            <View style={styles.composerRow}>
              <TextInput
                ref={inputRef}
                testID="dm-message-input"
                value={draft}
                onChangeText={text => {
                  setDraft(text);
                  if (sendError) setSendError(null);
                }}
                placeholder={`Message ${firstName}...`}
                placeholderTextColor={colors.muted}
                accessibilityLabel={`Message ${firstName}`}
                multiline
                maxLength={2000}
                editable={!sending}
                style={styles.input}
              />
              <Pressable
                testID="dm-send-button"
                accessibilityRole="button"
                accessibilityLabel="Send message"
                accessibilityState={{ disabled: !canSend, busy: sending }}
                disabled={!canSend}
                onPress={() => void handleSend()}
                style={({ pressed }) => [
                  styles.sendButton,
                  !canSend && styles.sendButtonDisabled,
                  pressed && canSend && styles.pressed,
                ]}
              >
                {sending ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <Send size={18} color={colors.white} strokeWidth={2.1} />
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.cream,
    zIndex: 30,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: colors.cream,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E8ECF2',
  },
  headerTextWrap: {
    flex: 1,
  },
  headerName: {
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 16,
    lineHeight: 21,
  },
  headerSubtitle: {
    color: colors.muted,
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    lineHeight: 16,
    marginTop: 1,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 24,
  },
  centeredStateText: {
    color: colors.muted,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
  },
  signInContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  signInCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    padding: 24,
    alignItems: 'center',
  },
  signInIconBadge: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.pale,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  signInTitle: {
    color: colors.navy,
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  signInCopy: {
    color: colors.muted,
    fontFamily: 'Manrope_400Regular',
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 20,
  },
  primaryButton: {
    width: '100%',
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  primaryButtonText: {
    color: colors.white,
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
  },
  secondaryButton: {
    width: '100%',
    minHeight: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    paddingHorizontal: 18,
  },
  secondaryButtonText: {
    color: colors.muted,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
  },
  messageListContent: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 10,
  },
  messageListContentCentered: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  stateCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  stateTitle: {
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    textAlign: 'center',
  },
  stateCopy: {
    color: colors.muted,
    fontFamily: 'Manrope_400Regular',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: colors.pale,
  },
  retryButtonText: {
    color: colors.blue,
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
  },
  emptyCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    padding: 20,
    alignItems: 'center',
  },
  emptyIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.pale,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    color: colors.navy,
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  emptyCopy: {
    color: colors.muted,
    fontFamily: 'Manrope_400Regular',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 16,
  },
  starterList: {
    width: '100%',
    gap: 8,
  },
  starterChip: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D6DFEF',
    backgroundColor: '#F5F8FF',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  starterChipText: {
    color: colors.navy,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    lineHeight: 18,
  },
  messageRow: {
    flexDirection: 'row',
    width: '100%',
  },
  messageRowOutgoing: {
    justifyContent: 'flex-end',
  },
  messageRowIncoming: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '82%',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleOutgoing: {
    backgroundColor: colors.blue,
    borderBottomRightRadius: 6,
  },
  bubbleIncoming: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E3E7EF',
    borderBottomLeftRadius: 6,
  },
  bubbleText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    lineHeight: 20,
  },
  bubbleTextOutgoing: {
    color: colors.white,
  },
  bubbleTextIncoming: {
    color: colors.navy,
  },
  timestamp: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 11,
    lineHeight: 14,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  timestampOutgoing: {
    color: 'rgba(255, 255, 255, 0.78)',
  },
  timestampIncoming: {
    color: colors.muted,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorBannerText: {
    flex: 1,
    color: '#991B1B',
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    lineHeight: 17,
  },
  composerWrap: {
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: colors.cream,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 18,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#DCE2EC',
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 11,
    color: colors.navy,
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    lineHeight: 20,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#B8C9F3',
  },
  pressed: {
    opacity: 0.75,
  },
});
