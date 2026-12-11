import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Info } from 'lucide-react-native';
import { Avatar, TouchableRipple } from 'react-native-paper';
import { colors, getServiceExplanation } from '../data';
import { LiquidGlassGroup, LiquidGlassSurface } from '../lib/liquidGlass';
import { useOnboarding } from '../lib/onboarding';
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
  const { fontScale } = useWindowDimensions();
  const { languages, nationalities } = useOnboarding();
  const columns = fontScale >= 1.5 ? 1 : 2;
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
    for (let i = 0; i < services.length; i += columns) {
      rows.push(services.slice(i, i + columns));
    }
    return rows;
  }, [columns, services]);

  const selected =
    services.find(service => service.id === selectedServiceId) ?? services[0] ?? null;

  const people = useMemo(() => {
    if (!selected) return [];
    const normalizedLangs = new Set(languages.map(item => item.trim().toLowerCase()));
    const normalizedNationalities = new Set(
      nationalities.map(item => item.trim().toLowerCase()),
    );
    return helpers
      .filter(
        helper =>
          helper.languages.some(lang => normalizedLangs.has(lang.toLowerCase())) &&
          helper.offerings.some(offering => offering.serviceId === selected.id),
      )
      .sort((a, b) => {
        const aMatch = normalizedNationalities.has(a.country.trim().toLowerCase()) ? 0 : 1;
        const bMatch = normalizedNationalities.has(b.country.trim().toLowerCase()) ? 0 : 1;
        return aMatch - bMatch;
      });
  }, [helpers, languages, nationalities, selected]);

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
            <Text style={styles.countLabel}>{services.length} options</Text>
          </View>

          <View style={styles.grid}>
            {serviceRows.map((row, rowIndex) => (
              <LiquidGlassGroup key={rowIndex} spacing={12} style={styles.gridRow}>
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
                      style={styles.serviceTile}
                    >
                      <LiquidGlassSurface
                        glassEffectStyle="regular"
                        isInteractive
                        tintColor={active ? '#2E6FF2E6' : '#FFFFFFC8'}
                        style={styles.serviceTileSurface}
                        fallbackStyle={[
                          styles.serviceTileFallback,
                          active && styles.serviceTileActiveFallback,
                        ]}
                      >
                        <Avatar.Icon
                          size={36}
                          color={active ? colors.white : colors.blue}
                          style={[styles.iconWrap, active && styles.iconWrapActive]}
                          icon={({ color }) => <ServiceIcon name={service.icon} size={18} color={color} />}
                        />
                        <Text
                          style={[styles.serviceName, active && styles.serviceNameActive]}
                        >
                          {service.name}
                        </Text>
                      </LiquidGlassSurface>
                    </TouchableRipple>
                  );
                })}
              </LiquidGlassGroup>
            ))}
          </View>

          <LiquidGlassSurface
            testID="selected-service-explanation"
            glassEffectStyle="regular"
            tintColor="#EAF0FFCC"
            style={styles.explanationBanner}
            fallbackStyle={styles.explanationBannerFallback}
          >
            <Info size={15} color={colors.blue} />
            <Text style={styles.explanationText}>{getServiceExplanation(selected)}</Text>
          </LiquidGlassSurface>

          <View style={styles.helpersHeader}>
            <Text style={styles.helpersTitle}>
              {people.length} {people.length === 1 ? 'Person' : 'People'} who can help
            </Text>
          </View>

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
              <Text style={styles.emptyTitle}>More local helpers are on the way</Text>
              <Text style={styles.emptyCopy}>
                No helpers speaking {languages.join(' or ')} for this service yet. Try another service to see who can help.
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
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 108 },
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
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.7,
    fontFamily: 'Manrope_800ExtraBold',
    marginTop: 4,
  },
  sectionHeading: {
    flexWrap: 'wrap',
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
    borderRadius: 16,
  },
  serviceTileSurface: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 68,
    borderRadius: 16,
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  serviceTileFallback: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
  },
  serviceTileActiveFallback: { backgroundColor: colors.blue, borderColor: colors.blue },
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
  explanationBanner: {
    borderRadius: 14,
    overflow: 'hidden',
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  explanationBannerFallback: {
    backgroundColor: colors.pale,
    borderColor: '#DCE6FF',
    borderWidth: 1,
  },
  explanationText: {
    color: colors.navy,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Manrope_500Medium',
    flex: 1,
  },
  helpersHeader: { marginTop: 20, marginBottom: 12 },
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
