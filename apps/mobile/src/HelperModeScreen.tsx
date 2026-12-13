import { useCallback, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AssistantStatusView from './AssistantStatusView';
import AssistantRequests from './assistantDashboard/AssistantRequests';
import AssistantServices from './assistantDashboard/AssistantServices';
import AssistantProfile from './assistantDashboard/AssistantProfile';
import { LoadStatus, SectionScroll, styles, useDashboardData } from './assistantDashboard/DashboardControls';
import DirectMessageScreen, { formatMessageTime } from './DirectMessageScreen';
import { colors } from './data';
import { fetchAssistantAccountState, type AssistantAccountState } from './lib/assistantApplicationApi';
import { fetchAssistantConversations } from './lib/messageApi';
import type { BookingSession } from './lib/supabase';
import type { ServiceItem } from './types';

type Props = {
  session: BookingSession | null;
  services: ServiceItem[];
  onRefreshCatalog?: () => Promise<void> | void;
  onSwitchToClient: () => void;
};

const SECTIONS = ['Requests', 'Messages', 'Services & Hours', 'Profile'] as const;
type Section = (typeof SECTIONS)[number];
type Client = { id: string; name: string };

export default function HelperModeScreen({ session, ...props }: Props) {
  if (!session || session.signal.aborted || session.isAnonymous) return null;
  return <AssistantAccount key={session.userId} {...props} session={session} />;
}

function AssistantAccount({ session, services, onRefreshCatalog, onSwitchToClient }: Omit<Props, 'session'> & { session: BookingSession }) {
  const { data, setData, loading, error, refresh } = useDashboardData(fetchAssistantAccountState, session);
  const handleProfilePublished = useCallback(async () => {
    await Promise.all([refresh(), onRefreshCatalog?.()]);
  }, [refresh, onRefreshCatalog]);

  if (!data) {
    return (
      <SectionScroll refreshing={false} onRefresh={() => void refresh()}>
        <Text accessibilityRole="header" style={styles.title}>Assistant</Text>
        <LoadStatus loading={loading} error={error} refresh={refresh} />
      </SectionScroll>
    );
  }
  if (data.assistantStatus !== 'active') {
    return (
      <AssistantStatusView
        accountState={data}
        session={session}
        services={services}
        refreshing={loading}
        onRefresh={refresh}
        onStateUpdated={setData}
        onProfilePublished={handleProfilePublished}
        onSwitchToClient={onSwitchToClient}
      />
    );
  }
  return (
    <AssistantDashboard
      session={session}
      account={data}
      services={services}
      refreshAccount={refresh}
      accountError={error}
      accountLoading={loading}
      onRefreshCatalog={onRefreshCatalog}
    />
  );
}

function AssistantDashboard({
  session, account, services, refreshAccount, accountError, accountLoading, onRefreshCatalog,
}: {
  session: BookingSession;
  account: AssistantAccountState;
  services: ServiceItem[];
  refreshAccount: () => Promise<void>;
  accountError: string;
  accountLoading: boolean;
  onRefreshCatalog?: Props['onRefreshCatalog'];
}) {
  const [section, setSection] = useState<Section>('Requests');
  const [client, setClient] = useState<Client | null>(null);
  const [messageListVersion, setMessageListVersion] = useState(0);
  const closeConversation = () => {
    setClient(null);
    setMessageListVersion(value => value + 1);
  };

  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={[styles.title, dashboardStyles.title]}>Assistant dashboard</Text>
      <View style={dashboardStyles.tabBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={dashboardStyles.tabs}>
          {SECTIONS.map(label => (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: section === label }}
              key={label}
              onPress={() => setSection(label)}
              style={[dashboardStyles.tab, section === label && dashboardStyles.selected]}
            >
              <Text style={[dashboardStyles.tabText, section === label && dashboardStyles.selectedText]}>{label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      {section === 'Requests' && <AssistantRequests session={session} onMessage={setClient} />}
      {section === 'Messages' && <AssistantMessages key={messageListVersion} session={session} onMessage={setClient} />}
      {section === 'Services & Hours' && <AssistantServices session={session} onRefreshCatalog={onRefreshCatalog} />}
      {section === 'Profile' && (
        <AssistantProfile
          session={session}
          account={account}
          services={services}
          refreshAccount={refreshAccount}
          accountError={accountError}
          accountLoading={accountLoading}
        />
      )}
      {client && (
        <Modal animationType="slide" onRequestClose={closeConversation}>
          <SafeAreaProvider>
            <DirectMessageScreen
              client={client}
              session={session}
              signedIn
              authLoading={false}
              onBackToProfile={closeConversation}
              onGoToSignIn={closeConversation}
            />
          </SafeAreaProvider>
        </Modal>
      )}
    </View>
  );
}

function AssistantMessages({ session, onMessage }: { session: BookingSession; onMessage: (client: Client) => void }) {
  const { data, loading, error, refresh } = useDashboardData(fetchAssistantConversations, session);
  return (
    <SectionScroll refreshing={loading && !!data} onRefresh={refresh}>
      <LoadStatus loading={loading && !data} error={error} refresh={refresh} />
      {data?.length === 0 && <Text style={styles.meta}>Your client conversations will appear here.</Text>}
      {data?.map(({ seekerId, clientName, latestMessage }) => (
        <Pressable
          key={seekerId}
          accessibilityRole="button"
          onPress={() => onMessage({ id: seekerId, name: clientName })}
          style={styles.card}
        >
          <View style={styles.row}>
            <Text style={[styles.label, styles.fill]}>{clientName}</Text>
            <Text style={styles.meta}>{formatMessageTime(latestMessage.createdAt)}</Text>
          </View>
          <Text numberOfLines={1} style={styles.meta}>
            {latestMessage.senderId === session.userId ? 'You: ' : ''}{latestMessage.body}
          </Text>
        </Pressable>
      ))}
    </SectionScroll>
  );
}

const dashboardStyles = StyleSheet.create({
  title: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 4 },
  tabBar: { borderBottomColor: colors.line, borderBottomWidth: StyleSheet.hairlineWidth },
  tabs: { paddingHorizontal: 14, paddingVertical: 4, gap: 5 },
  tab: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', borderRadius: 12 },
  selected: { backgroundColor: colors.pale },
  tabText: { color: colors.muted, fontFamily: 'Manrope_800ExtraBold', fontSize: 12 },
  selectedText: { color: colors.blue },
});
