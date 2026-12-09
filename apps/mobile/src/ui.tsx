import { useRef } from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { ArrowUpRight, FileText, GraduationCap, House, Landmark, MapPin, ShoppingBag, Smartphone } from 'lucide-react-native';
import { MorphCardSource, getViewTag } from 'react-native-morph-card';
import { colors, onboardingProfile } from './data';
import type { HelperProfile } from './types';
import { useReducedMotion } from './useReducedMotion';

export function ServiceIcon({ name, size = 22, color = colors.blue }: {name: string; size?: number; color?: string}) {
  const Icon = ({ Landmark, Smartphone, FileText, House, GraduationCap, ShoppingBag } as const)[name as 'Landmark'] ?? House;
  return <Icon size={size} color={color} strokeWidth={1.7} />;
}

export function HelperCard({
  helper,
  onOpen,
  variant = 'portrait',
}: {
  helper: HelperProfile;
  onOpen: (helper: HelperProfile, sourceTag: number) => void;
  variant?: 'portrait' | 'row' | 'feature';
}) {
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const source = useRef(null);
  const isRow = variant === 'row';
  const isFeature = variant === 'feature';
  const photoWidth = isRow ? 84 : isFeature ? width - 40 : 238;
  const photoHeight = isRow ? 96 : isFeature ? 214 : 200;
  const open = (tag: number) => {
    onOpen(helper, tag);
  };
  return (
    <View style={[styles.card, isRow && styles.row, isFeature && styles.feature]}>
      <View style={{ width: photoWidth, height: photoHeight }}>
        <MorphCardSource
          ref={source}
          width={photoWidth}
          height={photoHeight}
          borderRadius={isRow ? 12 : 22}
          resizeMode="cover"
          duration={reducedMotion ? 1 : 360}
          expandDuration={reducedMotion ? 1 : 460}
          onPress={open}
        >
          <Image
            source={helper.image}
            resizeMode="cover"
            style={{ width: photoWidth, height: photoHeight, backgroundColor: helper.color }}
            accessibilityLabel={`View ${helper.name}'s profile`}
          />
        </MorphCardSource>
        {!isRow && (
          <View pointerEvents="none" style={styles.photoBadge}>
            <View style={styles.dot} />
            <Text style={styles.badgeText}>{helper.availability}</Text>
          </View>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View ${helper.name}'s profile`}
        style={isRow ? styles.rowCopy : styles.cardCopy}
        onPress={() => {
          const tag = getViewTag(source);
          if (tag) open(tag);
        }}
      >
        <View style={styles.rowTop}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>{helper.name}</Text>
            <ArrowUpRight size={17} color={colors.blue} />
          </View>
          <Text style={styles.language} numberOfLines={1}>
            {onboardingProfile.language} · {helper.country}
          </Text>
          <View style={styles.areaRow}>
            <MapPin size={12} color={colors.muted} />
            <Text style={styles.area} numberOfLines={1}>{helper.area}, Busan</Text>
          </View>
        </View>
        {!isRow && (
          <Text style={styles.cardService} numberOfLines={1}>
            {helper.services.slice(0, 2).join(' · ')}
          </Text>
        )}
        <View style={styles.priceRow}>
          <Text style={styles.price}>
            {helper.rate}
            <Text style={styles.perHour}> / hr</Text>
          </Text>
          {isRow && (
            <View style={styles.availabilityRow}>
              <View style={styles.dot} />
              <Text style={styles.availabilityText} numberOfLines={1}>
                {helper.availability}
              </Text>
            </View>
          )}
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 238,
    borderRadius: 24,
    backgroundColor: colors.white,
    paddingBottom: 2,
    overflow: 'hidden',
  },
  row: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    paddingBottom: 12,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E8ECF2',
  },
  feature: { width: 'auto', marginHorizontal: 20, borderRadius: 24 },
  cardCopy: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 14 },
  rowCopy: {
    flex: 1,
    minHeight: 96,
    justifyContent: 'space-between',
    paddingLeft: 16,
    paddingRight: 4,
    paddingVertical: 2,
  },
  rowTop: { gap: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: {
    flex: 1,
    color: colors.navy,
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: -0.3,
  },
  language: {
    color: colors.blue,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    lineHeight: 16,
  },
  areaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  area: {
    color: colors.muted,
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    lineHeight: 16,
  },
  cardService: { color: colors.muted, fontFamily: 'Manrope_500Medium', fontSize: 11, marginTop: 8 },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 8,
  },
  price: { color: colors.navy, fontFamily: 'Manrope_700Bold', fontSize: 14 },
  perHour: { color: colors.muted, fontFamily: 'Manrope_400Regular', fontSize: 11 },
  availabilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  availabilityText: {
    color: '#3C8768',
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
    flexShrink: 1,
  },
  photoBadge: {
    position: 'absolute',
    left: 12,
    bottom: 12,
    backgroundColor: '#FFFFFFED',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badgeText: { color: colors.navy, fontFamily: 'Manrope_600SemiBold', fontSize: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#3C8768' },
});
