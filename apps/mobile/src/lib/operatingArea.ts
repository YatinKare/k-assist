export const OPERATING_RADII_KM = [5, 10, 20, 30, 50] as const;

export type OperatingRadiusKm = (typeof OPERATING_RADII_KM)[number];

export type KoreaAddressSuggestion = {
  id: string;
  fullAddress: string;
  publicAreaLabel: string;
  city: string;
  lat: number;
  lng: number;
  source: 'nominatim' | 'photon' | 'preset';
};

export const KOREA_DISTRICT_PRESETS: readonly KoreaAddressSuggestion[] = [
  {
    id: 'preset-busan-nam',
    fullAddress: 'Nam-gu, Busan, South Korea',
    publicAreaLabel: 'Nam-gu, Busan',
    city: 'Busan',
    lat: 35.1365,
    lng: 129.0844,
    source: 'preset',
  },
  {
    id: 'preset-busan-suyeong',
    fullAddress: 'Suyeong-gu, Busan, South Korea',
    publicAreaLabel: 'Suyeong-gu, Busan',
    city: 'Busan',
    lat: 35.1456,
    lng: 129.1132,
    source: 'preset',
  },
  {
    id: 'preset-busan-haeundae',
    fullAddress: 'Haeundae-gu, Busan, South Korea',
    publicAreaLabel: 'Haeundae-gu, Busan',
    city: 'Busan',
    lat: 35.1631,
    lng: 129.1635,
    source: 'preset',
  },
  {
    id: 'preset-busan-busanjin',
    fullAddress: 'Busanjin-gu, Busan, South Korea',
    publicAreaLabel: 'Busanjin-gu, Busan',
    city: 'Busan',
    lat: 35.1628,
    lng: 129.0531,
    source: 'preset',
  },
  {
    id: 'preset-busan-dongnae',
    fullAddress: 'Dongnae-gu, Busan, South Korea',
    publicAreaLabel: 'Dongnae-gu, Busan',
    city: 'Busan',
    lat: 35.2048,
    lng: 129.0837,
    source: 'preset',
  },
  {
    id: 'preset-busan-geumjeong',
    fullAddress: 'Geumjeong-gu, Busan, South Korea',
    publicAreaLabel: 'Geumjeong-gu, Busan',
    city: 'Busan',
    lat: 35.2429,
    lng: 129.0921,
    source: 'preset',
  },
  {
    id: 'preset-busan-jung',
    fullAddress: 'Jung-gu, Busan, South Korea',
    publicAreaLabel: 'Jung-gu, Busan',
    city: 'Busan',
    lat: 35.1066,
    lng: 129.0323,
    source: 'preset',
  },
  {
    id: 'preset-seoul-gangnam',
    fullAddress: 'Gangnam-gu, Seoul, South Korea',
    publicAreaLabel: 'Gangnam-gu, Seoul',
    city: 'Seoul',
    lat: 37.5172,
    lng: 127.0473,
    source: 'preset',
  },
  {
    id: 'preset-seoul-mapo',
    fullAddress: 'Mapo-gu, Seoul, South Korea',
    publicAreaLabel: 'Mapo-gu, Seoul',
    city: 'Seoul',
    lat: 37.5663,
    lng: 126.9014,
    source: 'preset',
  },
  {
    id: 'preset-seoul-yongsan',
    fullAddress: 'Yongsan-gu, Seoul, South Korea',
    publicAreaLabel: 'Yongsan-gu, Seoul',
    city: 'Seoul',
    lat: 37.5326,
    lng: 126.9905,
    source: 'preset',
  },
  {
    id: 'preset-incheon-yeonsu',
    fullAddress: 'Yeonsu-gu, Incheon, South Korea',
    publicAreaLabel: 'Yeonsu-gu, Incheon',
    city: 'Incheon',
    lat: 37.4102,
    lng: 126.6783,
    source: 'preset',
  },
  {
    id: 'preset-daegu-suseong',
    fullAddress: 'Suseong-gu, Daegu, South Korea',
    publicAreaLabel: 'Suseong-gu, Daegu',
    city: 'Daegu',
    lat: 35.8582,
    lng: 128.6306,
    source: 'preset',
  },
  {
    id: 'preset-daejeon-yuseong',
    fullAddress: 'Yuseong-gu, Daejeon, South Korea',
    publicAreaLabel: 'Yuseong-gu, Daejeon',
    city: 'Daejeon',
    lat: 36.3623,
    lng: 127.3562,
    source: 'preset',
  },
  {
    id: 'preset-jeju-si',
    fullAddress: 'Jeju-si, Jeju-do, South Korea',
    publicAreaLabel: 'Jeju-si, Jeju',
    city: 'Jeju',
    lat: 33.4996,
    lng: 126.5312,
    source: 'preset',
  },
] as const;

export function isValidOperatingRadiusKm(value: unknown): value is OperatingRadiusKm {
  return typeof value === 'number' && (OPERATING_RADII_KM as readonly number[]).includes(value);
}

function fnv1aHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Computes a deterministic privacy-preserving center offset away from an exact
 * home coordinate so the exact address is never placed at the circle center or
 * exposed publicly. Offset stays within 0.6–1.5 km (and <= 35% of radius).
 */
export function computeApproximateCenter(
  lat: number,
  lng: number,
  seed: string,
  radiusKm: OperatingRadiusKm = 10,
): { lat: number; lng: number } {
  const normalizedSeed = seed.trim() || `${lat.toFixed(3)},${lng.toFixed(3)}`;
  const angleHash = fnv1aHash(`angle:${normalizedSeed}`);
  const distHash = fnv1aHash(`dist:${normalizedSeed}`);

  const angleRad = ((angleHash % 36000) / 36000) * Math.PI * 2;
  const minOffsetKm = Math.min(0.65, radiusKm * 0.2);
  const maxOffsetKm = Math.min(1.5, radiusKm * 0.35);
  const ratio = (distHash % 10000) / 10000;
  const offsetKm = minOffsetKm + ratio * Math.max(0.1, maxOffsetKm - minOffsetKm);

  const deltaLat = (offsetKm * Math.cos(angleRad)) / 111.32;
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const deltaLng = (offsetKm * Math.sin(angleRad)) / (111.32 * cosLat);

  return {
    lat: Number((lat + deltaLat).toFixed(4)),
    lng: Number((lng + deltaLng).toFixed(4)),
  };
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

type NominatimAddress = {
  borough?: string;
  city_district?: string;
  suburb?: string;
  county?: string;
  city?: string;
  town?: string;
  state?: string;
  province?: string;
};

type NominatimResult = {
  place_id?: number | string;
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: NominatimAddress;
};

type PhotonFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_id?: number | string;
    name?: string;
    district?: string;
    locality?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
    countrycode?: string;
  };
};

export function extractPublicAreaLabel(
  address: NominatimAddress | undefined,
  fallbackDisplayName?: string,
): { label: string; city: string } {
  const district =
    address?.borough ||
    address?.city_district ||
    address?.suburb ||
    address?.county ||
    '';
  const city = address?.city || address?.town || address?.state || address?.province || '';

  const cleanDistrict = district.trim();
  const cleanCity = city.trim();

  if (cleanDistrict && cleanCity && cleanDistrict.toLowerCase() !== cleanCity.toLowerCase()) {
    return { label: `${cleanDistrict}, ${cleanCity}`, city: cleanCity };
  }
  if (cleanCity) {
    return { label: cleanCity, city: cleanCity };
  }
  if (cleanDistrict) {
    return { label: cleanDistrict, city: cleanDistrict };
  }

  // Fallback: take only coarse region parts from comma-separated display_name (never street/building)
  const parts = (fallbackDisplayName ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && !/^\d/.test(part) && !/south korea|대한민국/i.test(part));

  if (parts.length >= 2) {
    const coarseCity = parts[parts.length - 1];
    const coarseDistrict = parts[parts.length - 2];
    return { label: `${coarseDistrict}, ${coarseCity}`, city: coarseCity };
  }
  if (parts.length === 1) {
    return { label: parts[0], city: parts[0] };
  }
  return { label: 'Busan', city: 'Busan' };
}

export function searchKoreaDistrictPresets(query: string): KoreaAddressSuggestion[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return KOREA_DISTRICT_PRESETS.slice(0, 6);
  }
  return KOREA_DISTRICT_PRESETS.filter(
    (item) =>
      item.publicAreaLabel.toLowerCase().includes(normalized) ||
      item.fullAddress.toLowerCase().includes(normalized) ||
      item.city.toLowerCase().includes(normalized),
  );
}

function isInSouthKoreaBounds(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= 33.0 && lat <= 38.9 && lng >= 124.5 && lng <= 131.9;
}

export async function searchKoreaAddresses(
  rawQuery: string,
  options?: { fetchImpl?: typeof fetch; signal?: AbortSignal },
): Promise<KoreaAddressSuggestion[]> {
  const query = rawQuery.trim();
  if (query.length < 2) {
    return searchKoreaDistrictPresets(query);
  }

  const fetchFn = options?.fetchImpl ?? fetch;

  // 1. Primary: OpenStreetMap Nominatim (open-source, Korea-scoped)
  try {
    const url = `https://nominatim.openstreetmap.org/search?countrycodes=kr&format=json&addressdetails=1&limit=5&q=${encodeURIComponent(query)}`;
    const response = await fetchFn(url, {
      signal: options?.signal,
      headers: {
        Accept: 'application/json',
        'Accept-Language': 'en,ko',
        'User-Agent': 'K-Assist-Mobile/0.1 (operating-area-lookup)',
      },
    });
    if (response.ok) {
      const payload = (await response.json()) as NominatimResult[];
      const mapped = (Array.isArray(payload) ? payload : [])
        .map((item, idx): KoreaAddressSuggestion | null => {
          const lat = Number(item.lat);
          const lng = Number(item.lon);
          if (!isInSouthKoreaBounds(lat, lng) || !item.display_name) return null;
          const { label, city } = extractPublicAreaLabel(item.address, item.display_name);
          return {
            id: `nom-${item.place_id ?? idx}`,
            fullAddress: item.display_name,
            publicAreaLabel: label,
            city,
            lat,
            lng,
            source: 'nominatim',
          };
        })
        .filter((entry): entry is KoreaAddressSuggestion => entry !== null);

      if (mapped.length > 0) {
        return mapped;
      }
    }
  } catch {
    // Fall through to Photon / presets
  }

  // 2. Secondary: Komoot Photon (open-source OSM geocoder)
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(`${query} South Korea`)}&limit=5&lat=35.1796&lon=129.0756`;
    const response = await fetchFn(url, {
      signal: options?.signal,
      headers: { Accept: 'application/json' },
    });
    if (response.ok) {
      const payload = (await response.json()) as { features?: PhotonFeature[] };
      const mapped = (payload.features ?? [])
        .map((feature, idx): KoreaAddressSuggestion | null => {
          const coords = feature.geometry?.coordinates;
          if (!coords || coords.length < 2) return null;
          const [lng, lat] = coords;
          if (!isInSouthKoreaBounds(lat, lng)) return null;
          const props = feature.properties ?? {};
          if (props.countrycode && props.countrycode.toUpperCase() !== 'KR') return null;
          const fullAddress = [props.name, props.district, props.city, props.state, 'South Korea']
            .filter(Boolean)
            .join(', ');
          const { label, city } = extractPublicAreaLabel(
            {
              city_district: props.district || props.locality,
              city: props.city || props.county,
              state: props.state,
            },
            fullAddress,
          );
          return {
            id: `photon-${props.osm_id ?? idx}`,
            fullAddress: fullAddress || label,
            publicAreaLabel: label,
            city,
            lat,
            lng,
            source: 'photon',
          };
        })
        .filter((entry): entry is KoreaAddressSuggestion => entry !== null);

      if (mapped.length > 0) {
        return mapped;
      }
    }
  } catch {
    // Fall through to offline district presets
  }

  // 3. Safe offline/rate-limit fallback: Korean district presets
  return searchKoreaDistrictPresets(query);
}

/**
 * Generates self-contained HTML for Leaflet (open-source map renderer) inside
 * react-native-webview. Renders a non-interactive approximate operating-area
 * blue circle (Facebook Marketplace style — no center pin, never exposing exact
 * home location).
 */
export function buildOperatingAreaLeafletHtml(params: {
  lat: number;
  lng: number;
  radiusKm: OperatingRadiusKm;
  label?: string;
}): string {
  const safeLat = Number.isFinite(params.lat) ? params.lat : 35.1587;
  const safeLng = Number.isFinite(params.lng) ? params.lng : 129.1003;
  const safeRadiusMeters = Math.round(params.radiusKm * 1000);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #EAF0FF;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    .leaflet-control-attribution {
      font-size: 9px !important;
      background: rgba(255, 255, 255, 0.78) !important;
      padding: 1px 5px !important;
      color: #6D7C95 !important;
    }
    .leaflet-control-attribution a {
      color: #6D7C95 !important;
      pointer-events: none;
      text-decoration: none;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    function postStatus(type) {
      try {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: type }));
        }
      } catch (e) {}
    }
    function initMap() {
      if (typeof L === 'undefined') {
        postStatus('map_error');
        return;
      }
      try {
        var map = L.map('map', {
          center: [${safeLat}, ${safeLng}],
          zoom: 12,
          zoomControl: false,
          dragging: false,
          touchZoom: false,
          scrollWheelZoom: false,
          doubleClickZoom: false,
          boxZoom: false,
          keyboard: false,
          tap: false,
          attributionControl: true
        });
        var tileErrors = 0;
        var tiles = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
          maxZoom: 18,
          subdomains: 'abcd',
          attribution: '&copy; OpenStreetMap &copy; CARTO'
        });
        tiles.on('tileerror', function () {
          tileErrors += 1;
          if (tileErrors === 4) {
            L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
              maxZoom: 18,
              attribution: '&copy; OpenStreetMap'
            }).addTo(map);
          }
        });
        tiles.addTo(map);

        var circle = L.circle([${safeLat}, ${safeLng}], {
          radius: ${safeRadiusMeters},
          color: '#2F63E8',
          weight: 2,
          opacity: 0.9,
          fillColor: '#2F63E8',
          fillOpacity: 0.18,
          interactive: false
        }).addTo(map);

        map.fitBounds(circle.getBounds(), { padding: [22, 22], animate: false });
        postStatus('map_ready');
      } catch (err) {
        postStatus('map_error');
      }
    }
  </script>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" onload="initMap()" onerror="postStatus('map_error')"></script>
</body>
</html>`;
}
