import { useCallback, useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Globe2, MapPin } from 'lucide-react-native';
import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import { colors, onboardingProfile, type Helper } from './src/data';
import type { OpenHelper } from './src/types';
import ServicesHome from './src/homes/ServicesHome';
import Profile from './src/Profile';

function Shell() {
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<{ helper: Helper; sourceTag: number } | null>(null);
  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  const close = useCallback(() => setProfile(null), []);
  const open: OpenHelper = useCallback(
    (helper, sourceTag) => {
      if (profile) return;
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setProfile({ helper, sourceTag });
    },
    [profile],
  );

  if (!fontsLoaded && !fontError) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.blue} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.brand}>
          <View style={styles.mark}>
            <Text style={styles.markText}>K</Text>
          </View>
          <Text style={styles.wordmark}>
            K-Assist<Text style={styles.wordmarkDot}>.</Text>
          </Text>
        </View>
        <View
          accessible
          style={styles.contextPill}
          accessibilityLabel={`${onboardingProfile.city}. Your onboarding language: ${onboardingProfile.language}`}
        >
          <MapPin size={14} color={colors.blue} strokeWidth={2.2} />
          <Text style={styles.cityText}>{onboardingProfile.city}</Text>
          <View style={styles.contextDivider} />
          <Globe2 size={14} color={colors.blue} strokeWidth={2} />
          <Text style={styles.languageText}>{onboardingProfile.language}</Text>
        </View>
      </View>
      <View
        style={styles.content}
        accessibilityElementsHidden={!!profile}
        importantForAccessibility={profile ? 'no-hide-descendants' : 'auto'}
      >
        <ServicesHome onOpen={open} />
      </View>
      {profile && (
        <Modal transparent visible animationType="none" onRequestClose={close}>
          <Profile helper={profile.helper} sourceTag={profile.sourceTag} onClose={close} />
        </Modal>
      )}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Shell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cream },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.cream,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-7deg' }],
  },
  markText: { fontFamily: 'Manrope_800ExtraBold', color: colors.white, fontSize: 18 },
  wordmark: { fontFamily: 'Manrope_800ExtraBold', fontSize: 20, color: colors.navy, letterSpacing: -0.7 },
  wordmarkDot: { color: colors.blue },
  contextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  cityText: { fontFamily: 'Manrope_700Bold', color: colors.navy, fontSize: 12 },
  contextDivider: { width: 1, height: 12, backgroundColor: colors.line },
  languageText: { fontFamily: 'Manrope_600SemiBold', color: colors.muted, fontSize: 12 },
  content: { flex: 1 },
});
