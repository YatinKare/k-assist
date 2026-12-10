import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Animated, Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ArrowLeft, ArrowUpRight, CheckCircle2, Circle, Globe2, Heart, MapPin, MessageCircle } from 'lucide-react-native';
import { Avatar, Card, Divider, List, TouchableRipple } from 'react-native-paper';
import { LiquidGlassGroup, LiquidGlassSurface } from './lib/liquidGlass';
import { colors } from './data';
import { useCurrency } from './lib/currency';
import { formatApproxHomeCurrency, formatKrw } from './lib/format';
import type { HelperOffering, HelperProfile } from './types';
import { ServiceIcon } from './ui';

type ProfileProps = {
  helper: HelperProfile;
  initialServiceId?: string;
  reserving: boolean;
  onClose: () => void;
  onReserve: (offering: HelperOffering) => void;
};

export default function Profile({
  helper,
  initialServiceId,
  reserving,
  onClose,
  onReserve,
}: ProfileProps) {
  const insets = useSafeAreaInsets();
  const { currency, openPicker } = useCurrency();
  const { fontScale, width } = useWindowDimensions();
  const isLargeText = fontScale >= 1.3 || width < 360;
  const scrollY = useRef(new Animated.Value(0)).current;
  const [saved, setSaved] = useState(false);
  const [selectedOfferingId, setSelectedOfferingId] = useState<string | null>(() => {
    if (initialServiceId) {
      const matched = helper.offerings.find(o => o.serviceId === initialServiceId);
      if (matched) return matched.id;
    }
    return helper.offerings[0]?.id ?? null;
  });
  const selectedOffering =
    helper.offerings.find(o => o.id === selectedOfferingId) ?? helper.offerings[0];
  const reserveDisabled = reserving || !selectedOffering;
  const activePriceKrw = selectedOffering?.priceKrw ?? helper.hourlyRateKrw;
  const approxActivePrice = formatApproxHomeCurrency(activePriceKrw, currency);
  const durationLabel =
    selectedOffering && selectedOffering.durationMinutes !== 60
      ? `${selectedOffering.durationMinutes} min`
      : 'per hour';
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${helper.name}, helper profile`);
  }, [helper.name]);
  return (
    <View style={styles.screen} accessibilityViewIsModal>
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 16 }}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
      >
        <Image
          source={helper.image}
          resizeMode="cover"
          style={{ width: '100%', height: 312 + insets.top, backgroundColor: helper.color }}
        />
        <View style={styles.body}>
          <View style={styles.nameRow}>
            <Text style={styles.name}>{helper.name}</Text>
            <LiquidGlassSurface
              glassEffectStyle="regular"
              isInteractive
              tintColor={saved ? '#DCE8FFB8' : '#FFFFFFA8'}
              style={styles.saveGlass}
              fallbackStyle={styles.saveFallback}
            >
              <TouchableRipple
                accessibilityRole="button"
                accessibilityLabel={saved ? 'Unsave helper' : 'Save helper'}
                accessibilityState={{ selected: saved }}
                onPress={() => setSaved(value => !value)}
                style={styles.save}
              >
                <Heart size={20} color={colors.blue} fill={saved ? colors.blue : 'transparent'} strokeWidth={1.7} />
              </TouchableRipple>
            </LiquidGlassSurface>
          </View>
          <View style={styles.location}>
            <MapPin size={15} color={colors.muted} />
            <Text style={styles.meta}>{helper.area}, Busan · From {helper.country}</Text>
          </View>
          <Text style={styles.tagline}>{helper.tagline}</Text>
          <View style={styles.languageBox}>
            <Globe2 size={16} color={colors.blue} />
            <Text style={styles.languageText}>{helper.languages.join(' · ')}</Text>
          </View>
          <Text style={styles.sectionTitle}>A little about me</Text>
          <Text style={styles.bio}>{helper.bio}</Text>
          <Text style={styles.sectionTitle}>I can help with</Text>
          <Card mode="outlined" style={styles.servicesCard}>
            {helper.offerings.map((offering, index) => {
              const isSelected = selectedOffering?.id === offering.id;
              const price = formatKrw(offering.priceKrw);
              const approximatePrice = formatApproxHomeCurrency(offering.priceKrw, currency);
              const priceText = (
                <View style={isLargeText ? styles.priceBelow : styles.priceAside}>
                  <Text style={[styles.offeringPrice, isSelected && styles.offeringPriceSelected]}>
                    {price}
                  </Text>
                  {approximatePrice && <Text style={styles.offeringApprox}>{approximatePrice}</Text>}
                </View>
              );
              return (
                <View key={offering.id}>
                  {index > 0 && <Divider />}
                  <List.Item
                    title={offering.serviceName}
                    titleNumberOfLines={0}
                    titleStyle={styles.serviceName}
                    description={() => (
                      <View>
                        <Text style={styles.serviceDescription}>{offering.serviceDescription}</Text>
                        {isLargeText && priceText}
                      </View>
                    )}
                    left={({ style }) => (
                      <Avatar.Icon
                        size={40}
                        style={[style, styles.serviceIcon, isSelected && styles.serviceIconSelected]}
                        color={isSelected ? colors.white : colors.blue}
                        icon={({ color }) => <ServiceIcon name={offering.serviceIcon} size={20} color={color} />}
                      />
                    )}
                    right={({ style }) => (
                      <View style={[style, styles.offeringRight]}>
                        {!isLargeText && priceText}
                        {isSelected ? (
                          <CheckCircle2 size={20} color={colors.blue} />
                        ) : (
                          <Circle size={20} color="#C4CDD9" strokeWidth={1.75} />
                        )}
                      </View>
                    )}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: isSelected }}
                    accessibilityLabel={`${offering.serviceName}, ${price}${approximatePrice ? `, ${approximatePrice}` : ''}`}
                    accessibilityValue={{ text: offering.serviceDescription }}
                    onPress={() => {
                      if (!isSelected) {
                        void Haptics.selectionAsync();
                        setSelectedOfferingId(offering.id);
                      }
                    }}
                    style={[styles.service, isSelected && styles.serviceSelected]}
                  />
                </View>
              );
            })}
          </Card>
        </View>
      </Animated.ScrollView>
      <Animated.View
        pointerEvents="none"
        accessibilityElementsHidden
        style={[
          styles.scrolledHeader,
          {
            height: insets.top + 56,
            opacity: scrollY.interpolate({ inputRange: [210, 270], outputRange: [0, 1], extrapolate: 'clamp' }),
          },
        ]}
      >
        <LiquidGlassSurface
          glassEffectStyle="regular"
          tintColor="#F7F6F2B8"
          style={[styles.scrolledHeaderSurface, { paddingTop: insets.top }]}
          fallbackStyle={styles.scrolledHeaderFallback}
        >
          <Text numberOfLines={1} style={styles.headerName}>{helper.name}</Text>
        </LiquidGlassSurface>
      </Animated.View>
      <View style={[styles.topActions, { top: insets.top + 8 }]}>
        <LiquidGlassSurface
          glassEffectStyle="regular"
          isInteractive
          tintColor="#FFFFFFA8"
          style={styles.closeGlass}
          fallbackStyle={styles.closeGlassFallback}
        >
          <TouchableRipple accessibilityRole="button" accessibilityLabel="Back to helpers" onPress={onClose} style={styles.close}>
            <ArrowLeft size={20} color={colors.navy} />
          </TouchableRipple>
        </LiquidGlassSurface>
      </View>
      <View style={[styles.bottomWrap, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <LiquidGlassGroup spacing={10} style={styles.bottomGroup}>
          <LiquidGlassSurface
            glassEffectStyle="regular"
            isInteractive
            tintColor="#FFFFFFC8"
            style={[styles.rateGlass, isLargeText && styles.rateGlassStacked]}
            fallbackStyle={styles.rateFallback}
          >
            <TouchableRipple
              testID="profile-currency-button"
              accessibilityRole="button"
              accessibilityLabel={`Price ${formatKrw(activePriceKrw)}${approxActivePrice ? `, ${approxActivePrice}` : ''}. Tap to change currency`}
              onPress={() => {
                void Haptics.selectionAsync();
                openPicker();
              }}
              style={styles.rate}
            >
              <View>
                <Text style={styles.rateValue}>
                  {selectedOffering ? formatKrw(selectedOffering.priceKrw) : helper.rate}
                </Text>
                <Text style={styles.rateUnit}>
                  {approxActivePrice ? `${approxActivePrice} · ` : ''}
                  {durationLabel}
                </Text>
              </View>
            </TouchableRipple>
          </LiquidGlassSurface>
          <LiquidGlassSurface
            glassEffectStyle="regular"
            isInteractive
            tintColor="#FFFFFFC8"
            style={styles.contactGlass}
            fallbackStyle={styles.contactFallback}
          >
            <TouchableRipple
              accessibilityRole="button"
              accessibilityLabel="Contact helper"
              onPress={() => {
                Alert.alert(
                  'Reserve a time first',
                  `Pick a time slot with ${helper.name} and add a note for anything you want to discuss.`,
                );
              }}
              style={styles.contact}
            >
              <MessageCircle size={20} color={colors.blue} />
            </TouchableRipple>
          </LiquidGlassSurface>
          <LiquidGlassSurface
            glassEffectStyle="regular"
            isInteractive
            tintColor="#2E6FF2EB"
            style={[styles.reserveGlass, isLargeText && styles.reserveGlassStacked]}
            fallbackStyle={styles.reserveFallback}
          >
            <TouchableRipple
              accessibilityRole="button"
              accessibilityLabel="Reserve a time"
              accessibilityState={{ disabled: reserveDisabled, busy: reserving }}
              disabled={reserveDisabled}
              onPress={() => {
                if (!selectedOffering) return;
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onReserve(selectedOffering);
              }}
              style={styles.reserve}
            >
              <View style={styles.reserveContent}>
                <Text style={styles.reserveText}>{reserving ? 'Opening…' : 'Reserve a time'}</Text>
                <ArrowUpRight size={17} color="white" />
              </View>
            </TouchableRipple>
          </LiquidGlassSurface>
        </LiquidGlassGroup>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  scroll: { flex: 1 },
  body: { backgroundColor: colors.cream, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -24, paddingTop: 20, paddingHorizontal: 20, paddingBottom: 16 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 4 },
  name: { color: colors.navy, fontFamily: 'Manrope_800ExtraBold', fontSize: 28, lineHeight: 34, letterSpacing: -0.8, flex: 1 },
  saveGlass: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden' },
  saveFallback: { backgroundColor: colors.white, borderWidth: 1, borderColor: '#E8ECF2' },
  save: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  location: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  meta: { flexShrink: 1, color: colors.muted, fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18 },
  tagline: { color: colors.navy, fontFamily: 'Manrope_600SemiBold', fontSize: 18, lineHeight: 26, letterSpacing: -0.3, marginTop: 16 },
  languageBox: { marginTop: 14, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: '#EAF0FF', flexDirection: 'row', alignItems: 'center', gap: 8 },
  languageText: { color: colors.blue, fontFamily: 'Manrope_600SemiBold', fontSize: 13, lineHeight: 18, flex: 1 },
  sectionTitle: { color: colors.navy, fontFamily: 'Manrope_800ExtraBold', fontSize: 18, lineHeight: 24, letterSpacing: -0.4, marginTop: 24, marginBottom: 12 },
  bio: { color: colors.muted, fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 22 },
  servicesCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  serviceSelected: {
    backgroundColor: '#F3F7FF',
  },
  service: {
    paddingHorizontal: 8,
    paddingVertical: 12,
  },
  serviceIcon: {
    borderRadius: 12,
    backgroundColor: colors.pale,
  },
  serviceIconSelected: {
    backgroundColor: colors.blue,
  },
  serviceName: {
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    lineHeight: 20,
  },
  serviceDescription: {
    color: colors.muted,
    fontFamily: 'Manrope_400Regular',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },
  offeringRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  priceAside: {
    alignItems: 'flex-end',
  },
  priceBelow: {
    marginTop: 8,
  },
  offeringPrice: {
    color: colors.navy,
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    lineHeight: 17,
  },
  offeringPriceSelected: {
    color: colors.blue,
  },
  offeringApprox: {
    color: colors.muted,
    fontFamily: 'Manrope_500Medium',
    fontSize: 11,
    lineHeight: 15,
  },
  topActions: { position: 'absolute', left: 20 },
  closeGlass: { borderRadius: 22, overflow: 'hidden' },
  closeGlassFallback: { backgroundColor: '#FFFFFFEB', borderWidth: 1, borderColor: '#E8ECF2' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  scrolledHeader: { position: 'absolute', top: 0, left: 0, right: 0 },
  scrolledHeaderSurface: { flex: 1, paddingHorizontal: 72, justifyContent: 'center', alignItems: 'center' },
  scrolledHeaderFallback: { backgroundColor: colors.cream, borderBottomWidth: 1, borderBottomColor: colors.line },
  headerName: { color: colors.navy, fontFamily: 'Manrope_700Bold', fontSize: 15, lineHeight: 20 },
  bottomWrap: {
    paddingTop: 8,
    paddingHorizontal: 16,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  bottomGroup: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  rateGlass: { flex: 1, minHeight: 52, borderRadius: 20, overflow: 'hidden' },
  rateGlassStacked: { flex: 0, flexBasis: '100%' },
  rateFallback: { backgroundColor: '#FFFFFFF2', borderWidth: 1, borderColor: '#E8ECF2' },
  rate: { minHeight: 52, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8 },
  rateValue: { color: colors.navy, fontFamily: 'Manrope_800ExtraBold', fontSize: 16 },
  rateUnit: { color: colors.muted, fontFamily: 'Manrope_500Medium', fontSize: 11, marginTop: 1 },
  contactGlass: { width: 52, height: 52, borderRadius: 20, overflow: 'hidden' },
  contactFallback: { backgroundColor: '#FFFFFFF2', borderWidth: 1, borderColor: '#D6DFEF' },
  contact: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  reserveGlass: { minHeight: 52, borderRadius: 20, overflow: 'hidden' },
  reserveGlassStacked: { flex: 1 },
  reserveFallback: { backgroundColor: colors.blue },
  reserve: { minHeight: 52, justifyContent: 'center' },
  reserveContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 18, paddingVertical: 8 },
  reserveText: { flexShrink: 1, color: 'white', fontFamily: 'Manrope_700Bold', fontSize: 13 },
});
