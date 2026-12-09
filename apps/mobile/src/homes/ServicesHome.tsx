import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Sparkles } from 'lucide-react-native';
import { colors, onboardingProfile } from '../data';
import type { HomeProps, ServiceItem } from '../types';
import { HelperCard, ServiceIcon } from '../ui';

export default function ServicesHome({
  services,
  helpers,
  loading,
  error,
  onRetry,
  onOpen,
}: HomeProps) {
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(
    services[0]?.id ?? null,
  );

  useEffect(() => {
    if (services.length === 0) return;
    if (!selectedServiceId || !services.some(service => service.id === selectedServiceId)) {
      setSelectedServiceId(services[0].id);
    }
  }, [services, selectedServiceId]);

  const serviceRows = useMemo(() => {
    const rows: ServiceItem[][] = [];
    for (let i = 0; i < services.length; i += 2) {
      rows.push(services.slice(i, i + 2));
    }
    return rows;
  }, [services]);

  const selected =
    services.find(service => service.id === selectedServiceId) ?? services[0] ?? null;

  const people = useMemo(() => {
    if (!selected) return [];
    return helpers.filter(
      helper =>
        helper.languages.includes(onboardingProfile.language) &&
        helper.offerings.some(offering => offering.serviceId === selected.id),
    );
  }, [helpers, selected]);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headingBlock}>
        <Text style={styles.eyebrow}>A GOOD PLACE TO START</Text>
        <Text style={styles.title}>What can we help with?</Text>
        <Text style={styles.subtitle}>Choose a task. Find someone who knows the way.</Text>
      </View>

      {loading && services.length === 0 ? (
        <View style={styles.loadingState}>
          <ActivityIndicator size="small" color={colors.blue} />
          <Text style={styles.loadingText}>Loading services...</Text>
        </View>
      ) : error && services.length === 0 ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Couldn’t load services</Text>
          <Text style={styles.errorCopy}>{error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={onRetry}
            style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
          >
            <Text style={styles.retryButtonText}>Try again</Text>
          </Pressable>
        </View>
      ) : selected ? (
        <>
          <View style={styles.sectionHeading}>
            <Text style={styles.sectionTitle}>Explore services</Text>
            <Text style={styles.countLabel}>{services.length} options</Text>
          </View>

          <View style={styles.grid}>
            {serviceRows.map((row, rowIndex) => (
              <View key={rowIndex} style={styles.gridRow}>
                {row.map(service => {
                  const active = selected.id === service.id;
                  return (
                    <Pressable
                      key={service.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`${service.name}. ${service.description}`}
                      onPress={() => {
                        if (service.id !== selected.id) {
                          void Haptics.selectionAsync();
                          setSelectedServiceId(service.id);
                        }
                      }}
                      style={({ pressed }) => [
                        styles.serviceTile,
                        active && styles.serviceTileActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
                        <ServiceIcon
                          name={service.icon}
                          size={18}
                          color={active ? colors.white : colors.blue}
                        />
                      </View>
                      <Text
                        style={[styles.serviceName, active && styles.serviceNameActive]}
                        numberOfLines={2}
                      >
                        {service.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>

          <View style={styles.helpersHeader}>
            <View style={styles.helperEyebrowRow}>
              <Sparkles size={12} color={colors.blue} strokeWidth={2} />
              <Text style={styles.eyebrow}>{selected.name.toUpperCase()}</Text>
            </View>
            <View style={styles.helpersTitleRow}>
              <Text style={styles.helpersTitle}>People who can help</Text>
              <View style={styles.matchPill}>
                <Text style={styles.matchCount}>
                  {people.length} {people.length === 1 ? 'person' : 'people'}
                </Text>
              </View>
            </View>
          </View>

          {people.length > 0 ? (
            <View style={styles.helperList}>
              {people.map(helper => (
                <HelperCard
                  key={helper.id}
                  helper={helper}
                  onOpen={(openedHelper, sourceTag) => onOpen(openedHelper, sourceTag, selected)}
                  variant="row"
                />
              ))}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>More local helpers are on the way</Text>
              <Text style={styles.emptyCopy}>Try another service to see who can help in Busan.</Text>
            </View>
          )}

          <View style={styles.footerNote}>
            <View style={styles.footerDot} />
            <Text style={styles.footerText}>A familiar face can make the next step feel easier.</Text>
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.cream },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 },
  headingBlock: { marginBottom: 28 },
  loadingState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 12,
  },
  loadingText: {
    color: colors.muted,
    fontSize: 13,
    fontFamily: 'Manrope_500Medium',
  },
  errorCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    padding: 20,
  },
  errorTitle: {
    color: colors.navy,
    fontSize: 15,
    fontFamily: 'Manrope_700Bold',
  },
  errorCopy: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'Manrope_500Medium',
    marginTop: 4,
  },
  retryButton: {
    marginTop: 16,
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonText: {
    color: colors.blue,
    fontSize: 13,
    fontFamily: 'Manrope_700Bold',
  },
  eyebrow: {
    color: colors.blue,
    fontSize: 11,
    letterSpacing: 1.2,
    fontFamily: 'Manrope_800ExtraBold',
  },
  title: {
    color: colors.navy,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.7,
    fontFamily: 'Manrope_800ExtraBold',
    marginTop: 4,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: 'Manrope_500Medium',
    marginTop: 8,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    color: colors.navy,
    fontSize: 15,
    letterSpacing: -0.2,
    fontFamily: 'Manrope_700Bold',
  },
  countLabel: {
    color: colors.muted,
    fontSize: 12,
    fontFamily: 'Manrope_600SemiBold',
  },
  grid: { gap: 12 },
  gridRow: { flexDirection: 'row', gap: 12 },
  serviceTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 68,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
  },
  serviceTileActive: { backgroundColor: colors.blue, borderColor: colors.blue },
  pressed: { opacity: 0.88, transform: [{ scale: 0.985 }] },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: { backgroundColor: 'rgba(255,255,255,0.18)' },
  serviceName: {
    flex: 1,
    color: colors.navy,
    fontSize: 13,
    lineHeight: 17,
    fontFamily: 'Manrope_700Bold',
  },
  serviceNameActive: { color: colors.white },
  helpersHeader: { marginTop: 28, marginBottom: 12 },
  helperEyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 },
  helpersTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  helpersTitle: {
    color: colors.navy,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.35,
    fontFamily: 'Manrope_800ExtraBold',
    flexShrink: 1,
  },
  matchPill: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  matchCount: { color: colors.navy, fontSize: 11, fontFamily: 'Manrope_700Bold' },
  helperList: { gap: 12 },
  emptyState: {
    minHeight: 84,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
    padding: 16,
    justifyContent: 'center',
  },
  emptyTitle: { color: colors.navy, fontSize: 13, fontFamily: 'Manrope_700Bold' },
  emptyCopy: { color: colors.muted, fontSize: 12, fontFamily: 'Manrope_500Medium', marginTop: 4 },
  footerNote: { marginTop: 24, flexDirection: 'row', alignItems: 'center', gap: 8 },
  footerDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#E8A45B' },
  footerText: { flex: 1, color: '#8C97A8', fontSize: 11, fontFamily: 'Manrope_500Medium' },
});
