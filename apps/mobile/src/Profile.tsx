import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ArrowLeft, ArrowUpRight, Check, Globe2, Heart, MapPin, MessageCircle } from 'lucide-react-native';
import { GlassView } from 'expo-glass-effect';
import { colors } from './data';
import { formatKrw } from './lib/format';
import type { HelperOffering, HelperProfile } from './types';
import { ServiceIcon } from './ui';
import { useReducedMotion } from './useReducedMotion';

type ProfileProps = {
  helper: HelperProfile;
  initialServiceId?: string;
  onClose: () => void;
  onReserve: (offering: HelperOffering) => void;
};

export default function Profile({
  helper,
  initialServiceId,
  onClose,
  onReserve,
}: ProfileProps) {
  const insets = useSafeAreaInsets();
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
        contentContainerStyle={{ paddingBottom: 104 + insets.bottom }}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
      >
        <Image
          source={helper.image}
          resizeMode="cover"
          style={{ width: '100%', height: 312 + insets.top, backgroundColor: helper.color }}
        />
        <View style={styles.body}>
          <View style={styles.handle} />
          <View style={styles.overline}>
            <View style={styles.dot} />
            <Text style={styles.available}>{helper.availability}</Text>
          </View>
          <View style={styles.nameRow}>
            <Text style={styles.name}>{helper.name}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={saved ? 'Unsave helper' : 'Save helper'}
              accessibilityState={{ selected: saved }}
              onPress={() => setSaved(!saved)}
              style={styles.save}
            >
              <Heart size={20} color={colors.blue} fill={saved ? colors.blue : 'transparent'} strokeWidth={1.7} />
            </Pressable>
          </View>
          <View style={styles.location}>
            <MapPin size={15} color={colors.muted} />
            <Text style={styles.meta}>{helper.area}, Busan · From {helper.country}</Text>
          </View>
          <Text style={styles.tagline}>{helper.tagline}</Text>
          <View style={styles.languageBox}>
            <Globe2 size={21} color={colors.blue} />
            <View style={{ flex: 1 }}>
              <Text style={styles.languageTitle}>A conversation that feels easy</Text>
              <Text style={styles.languageText}>{helper.languages.join(' · ')}</Text>
            </View>
          </View>
          <Text style={styles.sectionTitle}>A little about me</Text>
          <Text style={styles.bio}>{helper.bio}</Text>
          <Text style={styles.sectionTitle}>I can help with</Text>
          <View style={styles.servicesCard}>
            {helper.offerings.map((offering, index) => {
              const isSelected = selectedOffering?.id === offering.id;
              return (
                <Pressable
                  key={offering.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${offering.serviceName}, ${formatKrw(offering.priceKrw)}`}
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
                    <Text style={[styles.offeringPrice, isSelected && styles.offeringPriceSelected]}>
                      {formatKrw(offering.priceKrw)}
                    </Text>
                    {isSelected ? (
                      <View style={styles.checkBadge}>
                        <Check size={12} color={colors.white} strokeWidth={2.5} />
                      </View>
                    ) : (
                      <ArrowUpRight size={17} color="#A0ACC0" />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.note}>
            <Text style={styles.noteTitle}>Online or by your side</Text>
            <Text style={styles.noteText}>Talk through what you need, then decide how you’d like to meet.</Text>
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
            paddingTop: insets.top,
            opacity: Animated.multiply(progress, scrollY.interpolate({ inputRange: [210, 270], outputRange: [0, 1], extrapolate: 'clamp' })),
          },
        ]}
      >
        <Text numberOfLines={1} style={styles.headerName}>{helper.name}</Text>
      </Animated.View>
      <View style={[styles.topActions, { top: insets.top + 8 }]}>
        <GlassView style={styles.closeGlass} glassEffectStyle="regular" tintColor="#FFFFFFB0">
          <Pressable accessibilityRole="button" accessibilityLabel="Back to helpers" onPress={close} style={styles.close}>
            <ArrowLeft size={20} color={colors.navy} />
          </Pressable>
        </GlassView>
      </View>
      <Animated.View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 16), opacity: progress }]}>
        <View style={styles.rate}>
          <Text style={styles.rateValue}>
            {selectedOffering ? formatKrw(selectedOffering.priceKrw) : helper.rate}
          </Text>
          <Text style={styles.rateUnit}>
            {selectedOffering && selectedOffering.durationMinutes !== 60
              ? `${selectedOffering.durationMinutes} min`
              : 'per hour'}
          </Text>
        </View>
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reserve a time"
          onPress={() => {
            if (!selectedOffering) return;
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onReserve(selectedOffering);
          }}
          style={styles.reserve}
        >
          <Text style={styles.reserveText}>Reserve a time</Text>
          <ArrowUpRight size={17} color="white" />
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}
const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.cream, zIndex: 20 },
  body: { backgroundColor: colors.cream, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -24, paddingTop: 12, paddingHorizontal: 20, paddingBottom: 16 },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#D6DAE2', alignSelf: 'center', marginBottom: 20 },
  overline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#45846C' },
  available: { color: '#45846C', fontFamily: 'Manrope_600SemiBold', fontSize: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 4 },
  name: { color: colors.navy, fontFamily: 'Manrope_800ExtraBold', fontSize: 28, lineHeight: 34, letterSpacing: -0.8, flex: 1 },
  save: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.white, borderWidth: 1, borderColor: '#E8ECF2', alignItems: 'center', justifyContent: 'center' },
  location: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  meta: { color: colors.muted, fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18 },
  tagline: { color: colors.navy, fontFamily: 'Manrope_600SemiBold', fontSize: 18, lineHeight: 26, letterSpacing: -0.3, marginTop: 16 },
  languageBox: { marginTop: 20, borderRadius: 16, padding: 16, backgroundColor: '#EAF0FF', flexDirection: 'row', alignItems: 'center', gap: 12 },
  languageTitle: { color: colors.navy, fontFamily: 'Manrope_700Bold', fontSize: 13, lineHeight: 18 },
  languageText: { color: colors.blue, fontFamily: 'Manrope_500Medium', fontSize: 12, lineHeight: 17, marginTop: 4 },
  sectionTitle: { color: colors.navy, fontFamily: 'Manrope_800ExtraBold', fontSize: 18, lineHeight: 24, letterSpacing: -0.4, marginTop: 28, marginBottom: 12 },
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
  offeringPrice: { color: colors.navy, fontFamily: 'Manrope_700Bold', fontSize: 12 },
  offeringPriceSelected: { color: colors.blue },
  checkBadge: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  note: { marginTop: 20, borderRadius: 16, padding: 16, backgroundColor: '#EFEDE7' },
  noteTitle: { color: colors.navy, fontFamily: 'Manrope_700Bold', fontSize: 14, lineHeight: 19 },
  noteText: { color: colors.muted, fontFamily: 'Manrope_400Regular', fontSize: 13, lineHeight: 19, marginTop: 4 },
  topActions: { position: 'absolute', left: 20 },
  closeGlass: { borderRadius: 20, overflow: 'hidden', backgroundColor: '#FFFFFF30' },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  scrolledHeader: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.cream, borderBottomWidth: 1, borderBottomColor: colors.line, paddingHorizontal: 72, justifyContent: 'center', alignItems: 'center' },
  headerName: { color: colors.navy, fontFamily: 'Manrope_700Bold', fontSize: 15, lineHeight: 20 },
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#F7F6F2FA', borderTopWidth: 1, borderTopColor: colors.line, flexDirection: 'row', alignItems: 'center', paddingTop: 12, paddingHorizontal: 20, gap: 12 },
  rate: { marginRight: 'auto' },
  rateValue: { color: colors.navy, fontFamily: 'Manrope_800ExtraBold', fontSize: 18 },
  rateUnit: { color: colors.muted, fontFamily: 'Manrope_400Regular', fontSize: 11, marginTop: 2 },
  contact: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.white, borderWidth: 1, borderColor: '#D6DFEF', alignItems: 'center', justifyContent: 'center' },
  reserve: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, paddingHorizontal: 20, borderRadius: 16, backgroundColor: colors.blue },
  reserveText: { color: 'white', fontFamily: 'Manrope_700Bold', fontSize: 13 },
});
