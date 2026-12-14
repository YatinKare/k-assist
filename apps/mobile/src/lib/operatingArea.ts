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
  // Busan (all 16 gu/gun)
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
    id: 'preset-busan-seo',
    fullAddress: 'Seo-gu, Busan, South Korea',
    publicAreaLabel: 'Seo-gu, Busan',
    city: 'Busan',
    lat: 35.0979,
    lng: 129.0242,
    source: 'preset',
  },
  {
    id: 'preset-busan-dong',
    fullAddress: 'Dong-gu, Busan, South Korea',
    publicAreaLabel: 'Dong-gu, Busan',
    city: 'Busan',
    lat: 35.1293,
    lng: 129.0454,
    source: 'preset',
  },
  {
    id: 'preset-busan-yeongdo',
    fullAddress: 'Yeongdo-gu, Busan, South Korea',
    publicAreaLabel: 'Yeongdo-gu, Busan',
    city: 'Busan',
    lat: 35.0912,
    lng: 129.0679,
    source: 'preset',
  },
  {
    id: 'preset-busan-yeonje',
    fullAddress: 'Yeonje-gu, Busan, South Korea',
    publicAreaLabel: 'Yeonje-gu, Busan',
    city: 'Busan',
    lat: 35.1762,
    lng: 129.0798,
    source: 'preset',
  },
  {
    id: 'preset-busan-buk',
    fullAddress: 'Buk-gu, Busan, South Korea',
    publicAreaLabel: 'Buk-gu, Busan',
    city: 'Busan',
    lat: 35.1972,
    lng: 128.9901,
    source: 'preset',
  },
  {
    id: 'preset-busan-sasang',
    fullAddress: 'Sasang-gu, Busan, South Korea',
    publicAreaLabel: 'Sasang-gu, Busan',
    city: 'Busan',
    lat: 35.1526,
    lng: 128.9912,
    source: 'preset',
  },
  {
    id: 'preset-busan-saha',
    fullAddress: 'Saha-gu, Busan, South Korea',
    publicAreaLabel: 'Saha-gu, Busan',
    city: 'Busan',
    lat: 35.1045,
    lng: 128.9748,
    source: 'preset',
  },
  {
    id: 'preset-busan-gangseo',
    fullAddress: 'Gangseo-gu, Busan, South Korea',
    publicAreaLabel: 'Gangseo-gu, Busan',
    city: 'Busan',
    lat: 35.2122,
    lng: 128.9806,
    source: 'preset',
  },
  {
    id: 'preset-busan-gijang',
    fullAddress: 'Gijang-gun, Busan, South Korea',
    publicAreaLabel: 'Gijang-gun, Busan',
    city: 'Busan',
    lat: 35.2446,
    lng: 129.2223,
    source: 'preset',
  },
  // Seoul major districts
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
    id: 'preset-seoul-jongno',
    fullAddress: 'Jongno-gu, Seoul, South Korea',
    publicAreaLabel: 'Jongno-gu, Seoul',
    city: 'Seoul',
    lat: 37.573,
    lng: 126.9794,
    source: 'preset',
  },
  {
    id: 'preset-seoul-songpa',
    fullAddress: 'Songpa-gu, Seoul, South Korea',
    publicAreaLabel: 'Songpa-gu, Seoul',
    city: 'Seoul',
    lat: 37.5145,
    lng: 127.1059,
    source: 'preset',
  },
  {
    id: 'preset-seoul-seocho',
    fullAddress: 'Seocho-gu, Seoul, South Korea',
    publicAreaLabel: 'Seocho-gu, Seoul',
    city: 'Seoul',
    lat: 37.4837,
    lng: 127.0324,
    source: 'preset',
  },
  {
    id: 'preset-seoul-seodaemun',
    fullAddress: 'Seodaemun-gu, Seoul, South Korea',
    publicAreaLabel: 'Seodaemun-gu, Seoul',
    city: 'Seoul',
    lat: 37.5791,
    lng: 126.9368,
    source: 'preset',
  },
  // Other major Korean cities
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
    id: 'preset-gwangju-seo',
    fullAddress: 'Seo-gu, Gwangju, South Korea',
    publicAreaLabel: 'Seo-gu, Gwangju',
    city: 'Gwangju',
    lat: 35.152,
    lng: 126.8895,
    source: 'preset',
  },
  {
    id: 'preset-ulsan-nam',
    fullAddress: 'Nam-gu, Ulsan, South Korea',
    publicAreaLabel: 'Nam-gu, Ulsan',
    city: 'Ulsan',
    lat: 35.544,
    lng: 129.33,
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

const COARSE_GRID_STEP_DEG = 0.032; // ~3.5 km lat x ~2.9 km lng non-invertible public grid cell

function normalizeAreaToken(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

function findMatchingDistrictCenter(
  areaHint?: string | null,
  cityHint?: string | null,
): { lat: number; lng: number } | null {
  const normalizedArea = normalizeAreaToken(areaHint ?? '');
  const normalizedCity = normalizeAreaToken(cityHint ?? '');
  if (!normalizedArea && !normalizedCity) return null;

  // Prefer exact "District, City" match first
  for (const preset of KOREA_DISTRICT_PRESETS) {
    const presetLabel = normalizeAreaToken(preset.publicAreaLabel);
    if (normalizedArea && (normalizedArea === presetLabel || normalizedArea.includes(presetLabel))) {
      return { lat: preset.lat, lng: preset.lng };
    }
  }

  // Next match district token + city token (e.g. "Haeundae" + "Busan")
  for (const preset of KOREA_DISTRICT_PRESETS) {
    const [districtPart] = preset.publicAreaLabel.split(',');
    const districtNorm = normalizeAreaToken(districtPart ?? '');
    const cityNorm = normalizeAreaToken(preset.city);
    const cityMatches =
      (normalizedCity && normalizedCity.includes(cityNorm)) ||
      (normalizedArea && normalizedArea.includes(cityNorm));
    if (districtNorm && normalizedArea.includes(districtNorm) && cityMatches) {
      return { lat: preset.lat, lng: preset.lng };
    }
  }

  return null;
}

/**
 * Resolves a safe, non-reversible public approximate center that is completely
 * independent of an assistant's exact residential address:
 * 1. Uses the official district center when the district matches a known Korean district.
 * 2. Otherwise snaps to a coarse ~3.5 km public grid cell center (many-to-one, non-invertible).
 */
export function computeApproximateCenter(
  lat: number,
  lng: number,
  areaLabelOrSeed?: string,
  _radiusKm: OperatingRadiusKm = 10,
  cityHint?: string,
): { lat: number; lng: number } {
  const cleanedHint = (areaLabelOrSeed ?? '').includes(':')
    ? (areaLabelOrSeed ?? '').split(':').slice(1).join(':').trim()
    : (areaLabelOrSeed ?? '').trim();

  const matchedDistrict = findMatchingDistrictCenter(cleanedHint, cityHint);
  if (matchedDistrict) {
    return matchedDistrict;
  }

  // Non-invertible coarse grid cell center (~3.5 km grid)
  const cellLat = Math.floor(lat / COARSE_GRID_STEP_DEG) * COARSE_GRID_STEP_DEG + COARSE_GRID_STEP_DEG / 2;
  const cellLng = Math.floor(lng / COARSE_GRID_STEP_DEG) * COARSE_GRID_STEP_DEG + COARSE_GRID_STEP_DEG / 2;

  return {
    lat: Number(cellLat.toFixed(4)),
    lng: Number(cellLng.toFixed(4)),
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
    return [];
  }
  const tokens = normalized.split(/[\s,]+/).filter((token) => token.length >= 2);
  if (tokens.length === 0) {
    return [];
  }
  return KOREA_DISTRICT_PRESETS.filter((item) => {
    const haystack = `${item.publicAreaLabel} ${item.fullAddress} ${item.city}`.toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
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
    return [];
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
    // Fall through to Photon / matching district presets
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
    // Fall through to matching Korean district presets only
  }

  // 3. Only return presets that actually match the user's query (never unrelated districts)
  return searchKoreaDistrictPresets(query);
}

const DEFAULT_TILE_URL_TEMPLATE =
  'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

export function getBasemapTileUrlTemplate(): string {
  const configured = process.env.EXPO_PUBLIC_MAP_TILE_URL_TEMPLATE?.trim();
  if (configured && /^https:\/\//i.test(configured)) {
    return configured;
  }
  return DEFAULT_TILE_URL_TEMPLATE;
}

/**
 * Generates self-contained HTML for Leaflet (open-source map renderer) inside
 * react-native-webview (or iframe on web). Renders a non-interactive approximate
 * operating-area blue circle (Facebook Marketplace style — no center pin, never
 * exposing exact home location), backed by our server-proxied CARTO Voyager
 * tiles with clean OSM fallback and error reporting.
 */
export function buildOperatingAreaLeafletHtml(params: {
  lat: number;
  lng: number;
  radiusKm: OperatingRadiusKm;
  label?: string;
  tileUrlTemplate?: string;
}): string {
  const safeLat = Number.isFinite(params.lat) ? params.lat : 35.1587;
  const safeLng = Number.isFinite(params.lng) ? params.lng : 129.1003;
  const safeRadiusMeters = Math.round(params.radiusKm * 1000);
  const tileUrl = JSON.stringify(params.tileUrlTemplate || getBasemapTileUrlTemplate());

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
      var payload = JSON.stringify({ type: type });
      try {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(payload);
        }
      } catch (e) {}
      try {
        if (window.parent && window.parent !== window && window.parent.postMessage) {
          window.parent.postMessage(payload, '*');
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
        var primaryErrors = 0;
        var fallbackAdded = false;
        var fallbackErrors = 0;
        var tiles = L.tileLayer(${tileUrl}, {
          subdomains: 'abcd',
          maxZoom: 18,
          attribution: '&copy; OpenStreetMap &copy; CARTO'
        });
        tiles.on('tileerror', function () {
          primaryErrors += 1;
          if (!fallbackAdded && primaryErrors >= 3) {
            fallbackAdded = true;
            map.removeLayer(tiles);
            var osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
              maxZoom: 18,
              attribution: '&copy; OpenStreetMap'
            });
            osm.on('tileerror', function () {
              fallbackErrors += 1;
              if (fallbackErrors >= 4) {
                postStatus('map_error');
              }
            });
            osm.addTo(map);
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
