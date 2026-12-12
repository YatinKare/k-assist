import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import {
  GlassContainer,
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
  type GlassColorScheme,
  type GlassContainerProps,
  type GlassEffectStyleConfig,
  type GlassStyle,
  type GlassViewProps,
} from 'expo-glass-effect';

export type {
  GlassColorScheme,
  GlassContainerProps,
  GlassEffectStyleConfig,
  GlassStyle,
  GlassViewProps,
};

/**
 * Synchronously checks whether the current device and OS support Liquid Glass.
 */
export function canUseLiquidGlassSync(): boolean {
  if (Platform.OS !== 'ios') {
    return false;
  }

  try {
    return isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
  } catch {
    return false;
  }
}

/**
 * Subscribes to the system Reduce Transparency accessibility preference.
 */
export function useReduceTransparency(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') {
      const preference = globalThis.matchMedia?.('(prefers-reduced-transparency: reduce)');
      if (!preference) return;
      const update = () => setReduced(preference.matches);
      update();
      preference.addEventListener('change', update);
      return () => preference.removeEventListener('change', update);
    }

    if (Platform.OS !== 'ios') return;

    let mounted = true;

    if (typeof AccessibilityInfo.isReduceTransparencyEnabled === 'function') {
      void AccessibilityInfo.isReduceTransparencyEnabled()
        .then((value) => {
          if (mounted) {
            setReduced(value);
          }
        })
        .catch(() => {});
    }

    let listener: ReturnType<typeof AccessibilityInfo.addEventListener> | undefined;
    try {
      listener = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduced);
    } catch {
      // Unavailable on platforms without reduceTransparencyChanged support.
    }

    return () => {
      mounted = false;
      listener?.remove();
    };
  }, []);

  return reduced;
}

/**
 * Returns whether Liquid Glass should be rendered (supported by OS and not disabled by Reduce Transparency).
 */
export function useLiquidGlassAvailable(): boolean {
  const reduceTransparency = useReduceTransparency();
  return canUseLiquidGlassSync() && !reduceTransparency;
}

export interface LiquidGlassSurfaceProps
  extends ViewProps,
    Pick<GlassViewProps, 'glassEffectStyle' | 'tintColor' | 'isInteractive' | 'colorScheme'> {
  glassStyle?: StyleProp<ViewStyle>;
  fallbackStyle?: StyleProp<ViewStyle>;
  forceFallback?: boolean;
}

/**
 * Renders a native Liquid Glass surface on supported iOS devices, falling back to a frosted surface otherwise.
 */
export function LiquidGlassSurface({
  glassEffectStyle = 'regular',
  tintColor,
  isInteractive = false,
  colorScheme = 'light',
  glassStyle,
  fallbackStyle,
  forceFallback = false,
  style,
  children,
  ...rest
}: LiquidGlassSurfaceProps) {
  const reduceTransparency = useReduceTransparency();

  if (!forceFallback && !reduceTransparency && canUseLiquidGlassSync()) {
    return (
      <GlassView
        glassEffectStyle={glassEffectStyle}
        tintColor={tintColor}
        isInteractive={isInteractive}
        colorScheme={colorScheme}
        style={[style, glassStyle, styles.nativeGlass]}
        {...rest}
      >
        {children}
      </GlassView>
    );
  }

  return (
    <View
      style={[
        style,
        styles.frost,
        fallbackStyle,
        reduceTransparency ? styles.reducedTransparency : webFrost,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

export interface LiquidGlassGroupProps extends ViewProps, Pick<GlassContainerProps, 'spacing'> {
  forceFallback?: boolean;
}

/**
 * Groups nearby Liquid Glass surfaces so they can merge together on supported iOS devices.
 */
export function LiquidGlassGroup({
  spacing,
  forceFallback = false,
  style,
  children,
  ...rest
}: LiquidGlassGroupProps) {
  const available = useLiquidGlassAvailable();

  if (available && !forceFallback) {
    return (
      <GlassContainer spacing={spacing} style={style} {...rest}>
        {children}
      </GlassContainer>
    );
  }

  return (
    <View style={style} {...rest}>
      {children}
    </View>
  );
}

const webFrost: (ViewStyle & { backdropFilter: string; WebkitBackdropFilter: string }) | undefined =
  Platform.OS === 'web'
    ? { backdropFilter: 'blur(16px) saturate(150%)', WebkitBackdropFilter: 'blur(16px) saturate(150%)' }
    : undefined;

const styles = StyleSheet.create({
  // Keep the native effect’s backdrop clear of React Native background fills.
  nativeGlass: { backgroundColor: 'transparent' },
  frost: {
    backgroundColor: Platform.OS === 'web' ? 'rgba(255, 255, 255, 0.62)' : 'rgba(255, 255, 255, 0.84)',
    borderWidth: 1,
    borderColor: 'rgba(120, 143, 173, 0.22)',
    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.8), 0 4px 14px rgba(15, 23, 42, 0.10)',
  },
  reducedTransparency: { backgroundColor: '#FAFAF9' },
});
