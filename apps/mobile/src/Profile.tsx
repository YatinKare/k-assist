import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ArrowLeft, ArrowUpRight, Check, Circle, Globe2, Heart, MapPin, MessageCircle } from 'lucide-react-native';
import { LiquidGlassGroup, LiquidGlassSurface } from './lib/liquidGlass';
import { colors } from './data';
import { useCurrency } from './lib/currency';
import { formatApproxHomeCurrency, formatKrw } from './lib/format';
import type { HelperOffering, HelperProfile } from './types';
import { ServiceIcon } from './ui';
import { useReducedMotion } from './useReducedMotion';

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
  const reducedMotion = useReducedMotion();
  const progress = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const scrollY = useRef(new Animated.Value(0)).current;
  const closing = useRef(false);
  const closed = useRef(false);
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
  const activePriceKrw = selectedOffering?.priceKrw ?? helper.hourlyRateKrw;
  const approxActivePrice = formatApproxHomeCurrency(activePriceKrw, currency);
  const durationLabel =
    selectedOffering && selectedOffering.durationMinutes !== 60
      ? `${selectedOffering.durationMinutes} min`
      : 'per hour';
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${helper.name}, helper profile`);
    if (closing.current) return;
    if (reducedMotion) {
      progress.setValue(1);
      return;
    }
    Animated.timing(progress, {
      toValue: 1,
      duration: 240,
      useNativeDriver: true,
    }).start();
  }, [helper.name, progress, reducedMotion]);
  const finishClose = () => {
    if (closed.current) return;
    closed.current = true;
    onClose();
  };
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    if (reducedMotion) {
      finishClose();
      return;
    }
    Animated.timing(progress, {
      toValue: 0,
      duration: 180,
      useNativeDriver: true,
    }).start(() => {
      finishClose();
    });
  };
  return (
    <Animated.View
      style={[
        styles.screen,
        {
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [24, 0],
              }),
            },
          ],
        },
      ]}
      accessibilityViewIsModal
    >
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 124 + insets.bottom }}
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
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={saved ? 'Unsave helper' : 'Save helper'}
                accessibilityState={{ selected: saved }}
                onPress={() => setSaved(!saved)}
                style={styles.save}
              >
                <Heart size={20} color={colors.blue} fill={saved ? colors.blue : 'transparent'} strokeWidth={1.7} />
              </Pressable>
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
          <View style={styles.servicesCard}>
            {helper.offerings.map((offering, index) => {
              const isSelected = selectedOffering?.id === offering.id;
              const approxOffering = formatApproxHomeCurrency(offering.priceKrw, currency);
              return (
                <Pressable
                  key={offering.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${offering.serviceName}, ${formatKrw(offering.priceKrw)}${approxOffering ? `, ${approxOffering}` : ''}`}
                  onPress={() => {
                    if (offering.id !== selectedOffering?.id) {
                      void Haptics.selectionAsync();
                      setSelectedOfferingId(offering.id);
                    }
                  }}
                  style={[
                    styles.service,
                    isSelected && styles.serviceSelected,
                    index < helper.offerings.length - 1 && styles.serviceDivider,
                  ]}
                >
                  <View style={[styles.serviceIcon, isSelected && styles.serviceIconSelected]}>
                    <ServiceIcon
                      name={offering.serviceIcon}
                      size={20}
                      color={isSelected ? colors.white : colors.blue}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.serviceName}>{offering.serviceName}</Text>
                    <Text style={styles.serviceDescription}>{offering.serviceDescription}</Text>
                  </View>
                  <View style={styles.offeringRight}>
                    <View style={styles.offeringPriceWrap}>
                      <Text style={[styles.offeringPrice, isSelected && styles.offeringPriceSelected]}>
                        {formatKrw(offering.priceKrw)}
                      </Text>
                      {approxOffering ? (
                        <Text style={styles.offeringApprox}>{approxOffering}</Text>
                      ) : null}
                    </View>
                    {isSelected ? (
                      <View style={styles.checkBadge}>
                        <Check size={12} color={colors.white} strokeWidth={2.5} />
                      </View>
                    ) : (
                      <Circle size={20} color="#C4CDD9" strokeWidth={1.75} />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Animated.ScrollView>
      <Animated.View
        pointerEvents="none"
        accessibilityElementsHidden
        style={[
          styles.scrolledHeader,
          {
            height: insets.top + 56,
            opacity: Animated.multiply(progress, scrollY.interpolate({ inputRange: [210, 270], outputRange: [0, 1], extrapolate: 'clamp' })),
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
          <Pressable accessibilityRole="button" accessibilityLabel="Back to helpers" onPress={close} style={styles.close}>
            <ArrowLeft size={20} color={colors.navy} />
          </Pressable>
        </LiquidGlassSurface>
      </View>
      <Animated.View
        pointerEvents="box-none"
        style={[styles.bottomWrap, { bottom: Math.max(insets.bottom, 12), opacity: progress }]}
      >
        <LiquidGlassGroup spacing={10} style={styles.bottomGroup}>
          <LiquidGlassSurface
            glassEffectStyle="regular"
            isInteractive
            tintColor="#FFFFFFC8"
            style={styles.rateGlass}
            fallbackStyle={styles.rateFallback}
          >
            <Pressable
              testID="profile-currency-button"
              accessibilityRole="button"
              accessibilityLabel={`Price ${formatKrw(activePriceKrw)}${approxActivePrice ? `, ${approxActivePrice}` : ''}. Tap to change currency`}
              onPress={() => {
                void Haptics.selectionAsync();
                openPicker();
              }}
              style={({ pressed }) => [styles.rate, pressed && styles.ratePressed]}
            >
              <Text style={styles.rateValue} numberOfLines={1}>
                {selectedOffering ? formatKrw(selectedOffering.priceKrw) : helper.rate}
              </Text>
              <Text style={styles.rateUnit} numberOfLines={1}>
                {approxActivePrice ? `${approxActivePrice} · ` : ''}
                {durationLabel}
              </Text>
            </Pressable>
          </LiquidGlassSurface>
          <LiquidGlassSurface
            glassEffectStyle="regular"
            isInteractive
            tintColor="#FFFFFFC8"
            style={styles.contactGlass}
            fallbackStyle={styles.contactFallback}
          >
            <Pressable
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
            </Pressable>
          </LiquidGlassSurface>
          <LiquidGlassSurface
            glassEffectStyle="regular"
            isInteractive
            tintColor="#2E6FF2EB"
            style={styles.reserveGlass}
            fallbackStyle={styles.reserveFallback}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reserve a time"
              accessibilityState={{ disabled: reserving, busy: reserving }}
              disabled={reserving}
              onPress={() => {
                if (!selectedOffering) return;
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onReserve(selectedOffering);
              }}
              style={styles.reserve}
            >
              <Text style={styles.reserveText}>{reserving ? 'Opening…' : 'Reserve a time'}</Text>
              <ArrowUpRight size={17} color="white" />
            </Pressable>
          </LiquidGlassSurface>
        </LiquidGlassGroup>
      </Animated.View>
    </Animated.View>
  );
}
const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.cream, zIndex: 20 },
  body: { backgroundColor: colors.cream, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -24, paddingTop: 20, paddingHorizontal: 20, paddingBottom: 16 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 4 },
  name: { color: colors.navy, fontFamily: 'Manrope_800ExtraBold', fontSize: 28, lineHeight: 34, letterSpacing: -0.8, flex: 1 },
  saveGlass: { width: 40, height: 40, borderRadius: 20, overflow: 'hidden' },
  saveFallback: { backgroundColor: colors.white, borderWidth: 1, borderColor: '#E8ECF2' },
  save: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  location: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  meta: { color: colors.muted, fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18 },
  tagline: { color: colors.navy, fontFamily: 'Manrope_600SemiBold', fontSize: 18, lineHeight: 26, letterSpacing: -0.3, marginTop: 16 },
  languageBox: { marginTop: 14, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: '#EAF0FF', flexDirection: 'row', alignItems: 'center', gap: 8 },
  languageText: { color: colors.blue, fontFamily: 'Manrope_600SemiBold', fontSize: 13, lineHeight: 18, flex: 1 },
  sectionTitle: { color: colors.navy, fontFamily: 'Manrope_800ExtraBold', fontSize: 18, lineHeight: 24, letterSpacing: -0.4, marginTop: 24, marginBottom: 12 },
  bio: { color: colors.muted, fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 22 },
  servicesCard: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: '#E8ECF2', overflow: 'hidden' },
  service: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  serviceSelected: { backgroundColor: '#F3F7FF' },
  serviceDivider: { borderBottomWidth: 1, borderBottomColor: '#EEF1F6' },
  serviceIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.pale, alignItems: 'center', justifyContent: 'center' },
  serviceIconSelected: { backgroundColor: colors.blue },
  serviceName: { color: colors.navy, fontFamily: 'Manrope_700Bold', fontSize: 14, lineHeight: 19 },
  serviceDescription: { color: colors.muted, fontFamily: 'Manrope_400Regular', fontSize: 12, lineHeight: 16, marginTop: 4 },
  offeringRight: { alignItems: 'flex-end', gap: 4 },
  offeringPriceWrap: { alignItems: 'flex-end' },
  offeringPrice: { color: colors.navy, fontFamily: 'Manrope_700Bold', fontSize: 12 },
  offeringPriceSelected: { color: colors.blue },
  offeringApprox: { color: colors.muted, fontFamily: 'Manrope_500Medium', fontSize: 11, lineHeight: 14 },
  checkBadge: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  topActions: { position: 'absolute', left: 20 },
  closeGlass: { borderRadius: 20, overflow: 'hidden' },
  closeGlassFallback: { backgroundColor: '#FFFFFFEB', borderWidth: 1, borderColor: '#E8ECF2' },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  scrolledHeader: { position: 'absolute', top: 0, left: 0, right: 0 },
  scrolledHeaderSurface: { flex: 1, paddingHorizontal: 72, justifyContent: 'center', alignItems: 'center' },
  scrolledHeaderFallback: { backgroundColor: colors.cream, borderBottomWidth: 1, borderBottomColor: colors.line },
  headerName: { color: colors.navy, fontFamily: 'Manrope_700Bold', fontSize: 15, lineHeight: 20 },
  bottomWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  bottomGroup: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rateGlass: { flex: 1, minHeight: 52, borderRadius: 20, overflow: 'hidden' },
  rateFallback: { backgroundColor: '#FFFFFFF2', borderWidth: 1, borderColor: '#E8ECF2' },
  rate: { flex: 1, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8 },
  ratePressed: { opacity: 0.72 },
  rateValue: { color: colors.navy, fontFamily: 'Manrope_800ExtraBold', fontSize: 16 },
  rateUnit: { color: colors.muted, fontFamily: 'Manrope_500Medium', fontSize: 11, marginTop: 1 },
  contactGlass: { width: 52, height: 52, borderRadius: 20, overflow: 'hidden' },
  contactFallback: { backgroundColor: '#FFFFFFF2', borderWidth: 1, borderColor: '#D6DFEF' },
  contact: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  reserveGlass: { height: 52, borderRadius: 20, overflow: 'hidden' },
  reserveFallback: { backgroundColor: colors.blue },
  reserve: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: '100%', paddingHorizontal: 18 },
  reserveText: { color: 'white', fontFamily: 'Manrope_700Bold', fontSize: 13 },
});
