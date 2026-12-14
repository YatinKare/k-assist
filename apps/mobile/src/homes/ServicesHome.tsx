import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Info } from 'lucide-react-native';
import { TouchableRipple } from 'react-native-paper';
import { colors, getServiceExplanation } from '../data';
import { useOnboarding } from '../lib/onboarding';
import type { HomeProps } from '../types';
import { HelperCard, ServiceIcon } from '../ui';

export default function ServicesHome({
  services,
  helpers,
  loading,
  error,
  onRetry,
  onOpen,
}: HomeProps) {
  const { languages, nationalities } = useOnboarding();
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
    if (services.length <= 4) return [services];
    const splitAt = Math.ceil(services.length / 2);
    return [services.slice(0, splitAt), services.slice(splitAt)];
  }, [services]);

  const selected =
    services.find(service => service.id === selectedServiceId) ?? services[0] ?? null;

  const { exactMatches, allForService } = useMemo(() => {
    if (!selected) return { exactMatches: [], allForService: [] };
    const normalizedLangs = new Set(languages.map(item => item.trim().toLowerCase()));
    const normalizedNationalities = new Set(
      nationalities.map(item => item.trim().toLowerCase()),
    );
    const sortByNationality = (list: typeof helpers) =>
      [...list].sort((a, b) => {
        const aMatch = a.nationalities.some(nat =>
          normalizedNationalities.has(nat.trim().toLowerCase()),
        )
          ? 0
          : 1;
        const bMatch = b.nationalities.some(nat =>
          normalizedNationalities.has(nat.trim().toLowerCase()),
        )
          ? 0
          : 1;
        return aMatch - bMatch;
      });
    const offeringHelpers = helpers.filter(helper =>
      helper.offerings.some(offering => offering.serviceId === selected.id),
    );
    const langMatched = offeringHelpers.filter(helper =>
      helper.languages.some(lang => normalizedLangs.has(lang.toLowerCase())),
    );
    return {
      exactMatches: sortByNationality(langMatched),
      allForService: sortByNationality(offeringHelpers),
    };
  }, [helpers, languages, nationalities, selected]);

  const showingFallbackAll = exactMatches.length === 0 && allForService.length > 0;
  const people = showingFallbackAll ? allForService : exactMatches;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headingBlock}>
        <Text style={styles.title}>What can we help with?</Text>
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
          <TouchableRipple
            accessibilityRole="button"
            onPress={onRetry}
            style={styles.retryButton}
          >
            <Text style={styles.retryButtonText}>Try again</Text>
          </TouchableRipple>
        </View>
      ) : selected ? (
        <>
          <View style={styles.sectionHeading}>
            <Text style={styles.sectionTitle}>Our services</Text>
            <Text style={styles.countLabel}>{services.length} options · swipe →</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.pillScroller}
            contentContainerStyle={styles.pillScrollerContent}
          >
            <View style={styles.pillRows}>
              {serviceRows.map((row, rowIndex) => (
                <View key={rowIndex} style={styles.pillRow}>
                  {row.map(service => {
                    const active = selected.id === service.id;
                    return (
                      <TouchableRipple
                        key={service.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`${service.name}. ${getServiceExplanation(service)}`}
                        onPress={() => {
                          if (service.id !== selected.id) {
                            void Haptics.selectionAsync();
                            setSelectedServiceId(service.id);
                          }
                        }}
                        style={styles.servicePill}
                      >
                        <View
                          style={[
                            styles.servicePillSurface,
                            active && styles.servicePillActive,
                          ]}
                        >
                          <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
                            <ServiceIcon
                              name={service.icon}
                              size={15}
                              color={active ? colors.white : colors.blue}
                            />
                          </View>
                          <Text
                            numberOfLines={1}
                            style={[styles.serviceName, active && styles.serviceNameActive]}
                          >
                            {service.name}
                          </Text>
                        </View>
                      </TouchableRipple>
                    );
                  })}
                </View>
              ))}
            </View>
          </ScrollView>

          <View
            testID="selected-service-explanation"
            style={styles.explanationBanner}
          >
            <Info size={15} color={colors.blue} />
            <Text style={styles.explanationText}>{getServiceExplanation(selected)}</Text>
          </View>

          <View style={styles.helpersHeader}>
            <Text style={styles.helpersTitle}>
              {people.length} {people.length === 1 ? 'Person' : 'People'} who can help
            </Text>
          </View>

          {showingFallbackAll ? (
            <View style={styles.fallbackNotice}>
              <Text style={styles.fallbackNoticeText}>
                No assistants speaking {languages.join(' or ')} for {selected.name} yet — showing all available assistants below.
              </Text>
            </View>
          ) : null}

          {people.length > 0 ? (
            <View style={styles.helperList}>
              {people.map(helper => (
                <HelperCard
                  key={helper.id}
                  helper={helper}
                  onOpen={openedHelper => onOpen(openedHelper, selected)}
                  variant="row"
                />
              ))}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>More local assistants are on the way</Text>
              <Text style={styles.emptyCopy}>
                No assistants speaking {languages.join(' or ')} for this service yet. Try another service to see who can help.
              </Text>
            </View>
          )}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.cream },
  content: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 108 },
  headingBlock: { marginBottom: 14 },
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
    minHeight: 44,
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
  title: {
    color: colors.navy,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.6,
    fontFamily: 'Manrope_800ExtraBold',
    marginTop: 2,
  },
  sectionHeading: {
    flexWrap: 'wrap',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sectionTitle: {
    color: colors.navy,
    fontSize: 14,
    letterSpacing: -0.2,
    fontFamily: 'Manrope_700Bold',
  },
  countLabel: {
    color: colors.muted,
    fontSize: 12,
    fontFamily: 'Manrope_600SemiBold',
  },
  pillScroller: { marginHorizontal: -18 },
  pillScrollerContent: { paddingHorizontal: 18, paddingVertical: 2 },
  pillRows: { gap: 8 },
  pillRow: { flexDirection: 'row', gap: 8 },
  servicePill: {
    borderRadius: 999,
  },
  servicePillSurface: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 42,
    borderRadius: 999,
    paddingLeft: 7,
    paddingRight: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E3E7EF',
  },
  servicePillActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: { backgroundColor: 'rgba(255,255,255,0.2)' },
  serviceName: {
    color: colors.navy,
    fontSize: 13,
    lineHeight: 17,
    fontFamily: 'Manrope_700Bold',
  },
  serviceNameActive: { color: colors.white },
  explanationBanner: {
    borderRadius: 12,
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.pale,
    borderColor: '#DCE6FF',
    borderWidth: 1,
  },
  explanationText: {
    color: colors.navy,
    fontSize: 12.5,
    lineHeight: 17,
    fontFamily: 'Manrope_500Medium',
    flex: 1,
  },
  helpersHeader: { marginTop: 16, marginBottom: 10 },
  fallbackNotice: {
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E3E7EF',
  },
  fallbackNoticeText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    fontFamily: 'Manrope_500Medium',
  },
  helpersTitle: {
    color: colors.navy,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.35,
    fontFamily: 'Manrope_800ExtraBold',
    flexShrink: 1,
  },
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
});
