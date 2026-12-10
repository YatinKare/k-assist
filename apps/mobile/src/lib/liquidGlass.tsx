import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Platform,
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
 * Renders a native Liquid Glass surface on supported iOS devices, falling back to a standard View otherwise.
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
  const available = useLiquidGlassAvailable();

  if (available && !forceFallback) {
    return (
      <GlassView
        glassEffectStyle={glassEffectStyle}
        tintColor={tintColor}
        isInteractive={isInteractive}
        colorScheme={colorScheme}
        style={[style, glassStyle]}
        {...rest}
      >
        {children}
      </GlassView>
    );
  }

  return (
    <View style={[style, fallbackStyle]} {...rest}>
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
