import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ArrowLeft, ArrowUpRight, CheckCircle2, Circle, Globe2, Heart, MapPin, MessageCircle } from 'lucide-react-native';
import { Avatar, Card, Divider, List, TouchableRipple } from 'react-native-paper';
import OperatingAreaMap from './components/OperatingAreaMap';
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
  onMessage: () => void;
};

const DEFAULT_BUSAN_LAT = 35.1587;
const DEFAULT_BUSAN_LNG = 129.1003;

export default function Profile({
  helper,
  initialServiceId,
  reserving,
  onClose,
  onReserve,
  onMessage,
}: ProfileProps) {
  const insets = useSafeAreaInsets();
  const { currency, openPicker } = useCurrency();
  const { fontScale, width } = useWindowDimensions();
  const isLargeText = fontScale >= 1.3 || width < 360;
  const scrollY = useRef(new Animated.Value(0)).current;
  const [bottomHeight, setBottomHeight] = useState(0);
  const bottomInset = Math.max(insets.bottom, 12);
  const [saved, setSaved] = useState(false);
  const [selectedOfferingId, setSelectedOfferingId] = useState<string | null>(() => {
    if (initialServiceId) {
      const matched = helper.offerings.find((o) => o.serviceId === initialServiceId);
      if (matched) return matched.id;
    }
    return helper.offerings[0]?.id ?? null;
  });
  const selectedOffering =
    helper.offerings.find((o) => o.id === selectedOfferingId) ?? helper.offerings[0];
  const reserveDisabled = reserving || !selectedOffering;
  const activePriceKrw = selectedOffering?.priceKrw ?? helper.hourlyRateKrw;
  const approxActivePrice = formatApproxHomeCurrency(activePriceKrw, currency);
  const areaLabel = helper.publicAreaLabel || `${helper.area}, ${helper.city}`;
  const mapLat = helper.publicAreaLat ?? DEFAULT_BUSAN_LAT;
  const mapLng = helper.publicAreaLng ?? DEFAULT_BUSAN_LNG;

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${helper.name}, assistant profile`);
  }, [helper.name]);

  return (
    <View style={styles.screen} accessibilityViewIsModal>
      <LiquidGlassGroup
        pointerEvents="box-none"
        spacing={8}
        style={[styles.topBar, { top: insets.top + 8 }]}
      >
        <LiquidGlassSurface
          glassEffectStyle="regular"
          isInteractive
          style={styles.closeGlass}
        >
          <TouchableRipple
            accessibilityRole="button"
            accessibilityLabel="Back to assistants"
            onPress={onClose}
            style={styles.close}
          >
            <ArrowLeft size={20} color={colors.navy} />
          </TouchableRipple>
        </LiquidGlassSurface>
        <Animated.Text
          pointerEvents="none"
          numberOfLines={1}
          style={[
            styles.headerName,
            { opacity: scrollY.interpolate({ inputRange: [40, 90], outputRange: [0, 1], extrapolate: 'clamp' }) },
          ]}
        >
          {helper.name}
        </Animated.Text>
        <LiquidGlassSurface
          glassEffectStyle="regular"
          isInteractive
          style={styles.saveGlass}
        >
          <TouchableRipple
            accessibilityRole="button"
            accessibilityLabel={saved ? 'Unsave assistant' : 'Save assistant'}
            accessibilityState={{ selected: saved }}
            onPress={() => setSaved((value) => !value)}
            style={styles.save}
          >
            <Heart size={20} color={colors.blue} fill={saved ? colors.blue : 'transparent'} strokeWidth={1.7} />
          </TouchableRipple>
        </LiquidGlassSurface>
      </LiquidGlassGroup>
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={{
          paddingTop: insets.top + 60,
          paddingBottom: bottomInset + Math.max(bottomHeight, 54) + 16,
        }}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
      >
        <View style={styles.body}>
          <View style={styles.headerRow}>
            <Image
              source={helper.image}
              resizeMode="cover"
              accessibilityLabel={`${helper.name} profile photo`}
              style={[styles.avatar, { backgroundColor: helper.color }]}
            />
            <View style={styles.headerInfo}>
              <Text style={styles.name}>{helper.name}</Text>
              <View style={styles.location}>
                <MapPin size={14} color={colors.muted} />
                <Text style={styles.meta}>
                  {areaLabel} · From {helper.country}
                </Text>
              </View>
              <View style={styles.languageRow}>
                <Globe2 size={14} color={colors.blue} />
                <Text style={styles.languageText}>{helper.languages.join(' · ')}</Text>
              </View>
            </View>
          </View>
          {helper.tagline ? <Text style={styles.tagline}>{helper.tagline}</Text> : null}

          <Text style={styles.sectionTitle}>About this assistant</Text>
          <Text style={styles.bio}>{helper.bio}</Text>

          <Text style={styles.sectionTitle}>Operating area</Text>
          <OperatingAreaMap
            lat={mapLat}
            lng={mapLng}
            radiusKm={helper.operatingRadiusKm}
            label={areaLabel}
            height={176}
            privacyCaption="Approximate operating area. Exact home address is never shown."
            testID="profile-operating-area-map"
          />

          <Text style={styles.sectionTitle}>Services offered</Text>
          <Card mode="outlined" style={styles.servicesCard}>
            {helper.offerings.map((offering, index) => {
              const isSelected = selectedOffering?.id === offering.id;
              const price = `${formatKrw(offering.priceKrw)}/hr`;
              const approximatePrice = formatApproxHomeCurrency(offering.priceKrw, currency);
              const priceText = (
                <View style={isLargeText ? styles.priceBelow : styles.priceAside}>
                  <Text style={[styles.offeringPrice, isSelected && styles.offeringPriceSelected]}>
                    {price}
                  </Text>
                  {approximatePrice ? (
                    <Text style={styles.offeringApprox}>{approximatePrice}/hr</Text>
                  ) : null}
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
                    accessibilityLabel={`${offering.serviceName}, ${price}${approximatePrice ? `, ${approximatePrice} per hour` : ''}`}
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
      <LiquidGlassGroup
        pointerEvents="box-none"
        spacing={10}
        style={[styles.bottomGroup, { bottom: bottomInset }]}
        onLayout={(event) => setBottomHeight(event.nativeEvent.layout.height)}
      >
        <LiquidGlassSurface
          glassEffectStyle="regular"
          isInteractive
          style={[styles.rateGlass, isLargeText && styles.rateGlassStacked]}
        >
          <TouchableRipple
            testID="profile-currency-button"
            accessibilityRole="button"
            accessibilityLabel={`Hourly rate ${formatKrw(activePriceKrw)} per hour${approxActivePrice ? `, ${approxActivePrice}` : ''}. Tap to change currency`}
            onPress={() => {
              void Haptics.selectionAsync();
              openPicker();
            }}
            style={styles.rate}
          >
            <View>
              <Text style={styles.rateValue}>
                {selectedOffering ? formatKrw(selectedOffering.priceKrw) : helper.rate}
                <Text style={styles.ratePerHr}> /hr</Text>
              </Text>
              <Text style={styles.rateUnit}>
                {approxActivePrice ? `${approxActivePrice}/hr · ` : ''}
                30-min increments
              </Text>
            </View>
          </TouchableRipple>
        </LiquidGlassSurface>
        <LiquidGlassSurface
          glassEffectStyle="regular"
          isInteractive
          style={styles.contactGlass}
        >
          <TouchableRipple
            testID="profile-message-button"
            accessibilityRole="button"
            accessibilityLabel="Contact assistant"
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onMessage();
            }}
            style={styles.contact}
          >
            <MessageCircle size={20} color={colors.blue} />
          </TouchableRipple>
        </LiquidGlassSurface>
        <LiquidGlassSurface
          glassEffectStyle="regular"
          isInteractive
          tintColor="#2E6FF229"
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
              <ArrowUpRight size={17} color={colors.blue} />
            </View>
          </TouchableRipple>
        </LiquidGlassSurface>
      </LiquidGlassGroup>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  scroll: { flex: 1 },
  topBar: { position: 'absolute', zIndex: 1, left: 20, right: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  body: { paddingTop: 12, paddingHorizontal: 20, paddingBottom: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  avatar: { width: 96, height: 96, borderRadius: 48, flexShrink: 0 },
  headerInfo: { flex: 1, minWidth: 0, alignItems: 'flex-end' },
  name: { color: colors.navy, fontFamily: 'Manrope_800ExtraBold', fontSize: 24, lineHeight: 30, letterSpacing: -0.6, textAlign: 'right' },
  saveGlass: { width: 44, height: 44, borderRadius: 22 },
  save: { flex: 1, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  location: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 5, marginTop: 4 },
  meta: { flexShrink: 1, textAlign: 'right', color: colors.muted, fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18 },
  languageRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 5, marginTop: 4 },
  languageText: { flexShrink: 1, textAlign: 'right', color: colors.blue, fontFamily: 'Manrope_600SemiBold', fontSize: 13, lineHeight: 18 },
  tagline: { color: colors.navy, fontFamily: 'Manrope_600SemiBold', fontSize: 17, lineHeight: 24, letterSpacing: -0.3, marginTop: 16 },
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
  closeGlass: { width: 44, height: 44, borderRadius: 22 },
  close: { flex: 1, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  headerName: { flex: 1, textAlign: 'center', marginHorizontal: 12, color: colors.navy, fontFamily: 'Manrope_700Bold', fontSize: 15, lineHeight: 20 },
  bottomGroup: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  rateGlass: { flex: 1, minHeight: 52, borderRadius: 20 },
  rateGlassStacked: { flex: 0, flexBasis: '100%' },
  rate: { minHeight: 52, borderRadius: 20, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8 },
  rateValue: { color: colors.navy, fontFamily: 'Manrope_800ExtraBold', fontSize: 16 },
  ratePerHr: { color: colors.muted, fontFamily: 'Manrope_600SemiBold', fontSize: 12 },
  rateUnit: { color: colors.muted, fontFamily: 'Manrope_500Medium', fontSize: 11, marginTop: 1 },
  contactGlass: { width: 52, height: 52, borderRadius: 26 },
  contact: { flex: 1, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  reserveGlass: { minHeight: 52, borderRadius: 20 },
  reserveGlassStacked: { flex: 1 },
  reserveFallback: { backgroundColor: 'rgba(221, 233, 254, 0.78)' },
  reserve: { minHeight: 52, borderRadius: 20, justifyContent: 'center' },
  reserveContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 18, paddingVertical: 8 },
  reserveText: { flexShrink: 1, color: '#1B50B5', fontFamily: 'Manrope_700Bold', fontSize: 13 },
});
