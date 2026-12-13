import { createElement, useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { MapPin, ShieldCheck } from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';
import { WebView } from 'react-native-webview';
import { colors } from '../data';
import {
  buildOperatingAreaLeafletHtml,
  type OperatingRadiusKm,
} from '../lib/operatingArea';

type OperatingAreaMapProps = {
  lat: number;
  lng: number;
  radiusKm: OperatingRadiusKm;
  label: string;
  height?: number;
  showPrivacyCaption?: boolean;
  privacyCaption?: string;
  testID?: string;
};

/**
 * Non-interactive approximate operating-area map preview (Facebook Marketplace style).
 * Uses Leaflet + OpenStreetMap/CARTO inside react-native-webview (MIT/open-source,
 * zero API keys required on iOS and Android), with a clean styled fallback if offline.
 */
export default function OperatingAreaMap({
  lat,
  lng,
  radiusKm,
  label,
  height = 188,
  showPrivacyCaption = true,
  privacyCaption = 'Approximate zone only. Your exact home address is never shown or centered on the map.',
  testID = 'operating-area-map',
}: OperatingAreaMapProps) {
  const [mapFailed, setMapFailed] = useState(false);

  useEffect(() => {
    setMapFailed(false);
  }, [lat, lng, radiusKm]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handleMessage = (event: MessageEvent) => {
      if (typeof event.data !== 'string') return;
      try {
        const parsed = JSON.parse(event.data) as { type?: string };
        if (parsed.type === 'map_error') {
          setMapFailed(true);
        }
      } catch {
        // Ignore unrelated window messages
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const html = useMemo(
    () => buildOperatingAreaLeafletHtml({ lat, lng, radiusKm, label }),
    [lat, lng, radiusKm, label],
  );

  const showFallback = mapFailed;

  return (
    <View testID={testID} style={styles.wrapper}>
      <View style={[styles.mapFrame, { height }]}>
        {showFallback ? (
          <View style={styles.fallbackCanvas}>
            <Svg width="100%" height="100%" viewBox="0 0 280 180">
              <Circle
                cx="140"
                cy="90"
                r="62"
                fill="rgba(47, 99, 232, 0.18)"
                stroke={colors.blue}
                strokeWidth="2"
              />
              <Circle
                cx="140"
                cy="90"
                r="40"
                fill="rgba(47, 99, 232, 0.08)"
                stroke="rgba(47, 99, 232, 0.35)"
                strokeDasharray="4 4"
                strokeWidth="1.2"
              />
            </Svg>
            <View style={styles.fallbackCenterLabel}>
              <Text style={styles.fallbackAreaText}>{label}</Text>
              <Text style={styles.fallbackRadiusText}>~{radiusKm} km zone · Map preview unavailable</Text>
            </View>
          </View>
        ) : Platform.OS === 'web' ? (
          <View style={styles.webviewWrap} pointerEvents="none">
            {createElement('iframe', {
              key: `${lat.toFixed(4)}-${lng.toFixed(4)}-${radiusKm}`,
              title: `Approximate operating area around ${label}`,
              srcDoc: html,
              style: {
                width: '100%',
                height: '100%',
                border: '0',
                display: 'block',
                pointerEvents: 'none',
              },
              onError: () => setMapFailed(true),
            })}
          </View>
        ) : (
          <View style={styles.webviewWrap} pointerEvents="none">
            <WebView
              key={`${lat.toFixed(4)}-${lng.toFixed(4)}-${radiusKm}`}
              originWhitelist={['*']}
              source={{ html, baseUrl: 'https://k-assist.pages.dev' }}
              style={styles.webview}
              scrollEnabled={false}
              bounces={false}
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
              javaScriptEnabled
              domStorageEnabled={false}
              onError={() => setMapFailed(true)}
              onHttpError={() => setMapFailed(true)}
              onMessage={(event) => {
                try {
                  const data = JSON.parse(event.nativeEvent.data) as { type?: string };
                  if (data.type === 'map_error') {
                    setMapFailed(true);
                  }
                } catch {
                  // Ignore unexpected messages
                }
              }}
            />
          </View>
        )}

        <View pointerEvents="none" style={styles.topBadgesRow}>
          <View style={styles.areaBadge}>
            <MapPin size={12} color={colors.blue} strokeWidth={2.2} />
            <Text style={styles.areaBadgeText} numberOfLines={1}>
              {label}
            </Text>
          </View>
          <View style={styles.radiusBadge}>
            <Text style={styles.radiusBadgeText}>{radiusKm} km radius</Text>
          </View>
        </View>
      </View>

      {showPrivacyCaption ? (
        <View style={styles.captionRow}>
          <ShieldCheck size={14} color={colors.blue} strokeWidth={2} />
          <Text style={styles.captionText}>{privacyCaption}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
  },
  mapFrame: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#D6E0F5',
    backgroundColor: colors.pale,
    position: 'relative',
  },
  webviewWrap: {
    flex: 1,
  },
  webview: {
    flex: 1,
    backgroundColor: colors.pale,
  },
  fallbackCanvas: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EDF2FE',
  },
  fallbackCenterLabel: {
    position: 'absolute',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
  },
  fallbackAreaText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: colors.navy,
  },
  fallbackRadiusText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
    color: colors.blue,
  },
  topBadgesRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  areaBadge: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(227, 231, 239, 0.95)',
  },
  areaBadgeText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: colors.navy,
    flexShrink: 1,
  },
  radiusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.blue,
  },
  radiusBadgeText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: colors.white,
  },
  captionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  captionText: {
    flex: 1,
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
});
