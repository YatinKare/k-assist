// @ts-ignore Node's built-in test runner resolves these at runtime.
import test from 'node:test';
// @ts-ignore Node's built-in assertion module resolves these at runtime.
import assert from 'node:assert/strict';
import {
  buildOperatingAreaLeafletHtml,
  computeApproximateCenter,
  extractPublicAreaLabel,
  haversineDistanceKm,
  isValidOperatingRadiusKm,
  OPERATING_RADII_KM,
  searchKoreaAddresses,
  searchKoreaDistrictPresets,
// @ts-ignore Node 22+ strips TypeScript and requires the explicit extension.
} from './operatingArea.ts';

test('supports the fixed operating radii list', () => {
  assert.deepEqual([...OPERATING_RADII_KM], [5, 10, 20, 30, 50]);
  assert.equal(isValidOperatingRadiusKm(5), true);
  assert.equal(isValidOperatingRadiusKm(50), true);
  assert.equal(isValidOperatingRadiusKm(15), false);
  assert.equal(isValidOperatingRadiusKm(null), false);
});

test('computeApproximateCenter deterministically offsets away from exact home coordinates', () => {
  const homeLat = 35.1365;
  const homeLng = 129.0844;
  const a = computeApproximateCenter(homeLat, homeLng, 'user-123:Nam-gu', 10);
  const b = computeApproximateCenter(homeLat, homeLng, 'user-123:Nam-gu', 10);
  const c = computeApproximateCenter(homeLat, homeLng, 'user-999:Nam-gu', 10);

  // Deterministic for same seed
  assert.deepEqual(a, b);
  // Different seed produces different offset
  assert.notDeepEqual(a, c);
  // Never equal to exact home coordinate and stays strictly within 0.5–1.6 km
  const distKm = haversineDistanceKm(homeLat, homeLng, a.lat, a.lng);
  assert.ok(distKm >= 0.5, `expected offset >= 0.5 km, got ${distKm}`);
  assert.ok(distKm <= 1.6, `expected offset <= 1.6 km, got ${distKm}`);

  // Even for smallest 5 km radius, exact home remains well inside the circle
  const small = computeApproximateCenter(homeLat, homeLng, 'user-123:Nam-gu', 5);
  const smallDistKm = haversineDistanceKm(homeLat, homeLng, small.lat, small.lng);
  assert.ok(smallDistKm >= 0.5 && smallDistKm <= 1.6);
});

test('extractPublicAreaLabel strips street details and keeps only coarse district/city', () => {
  assert.deepEqual(
    extractPublicAreaLabel(
      { borough: 'Haeundae-gu', city: 'Busan' },
      '123 Centum Jungang-ro, Haeundae-gu, Busan, South Korea',
    ),
    { label: 'Haeundae-gu, Busan', city: 'Busan' },
  );

  assert.deepEqual(
    extractPublicAreaLabel(undefined, '101-dong 402-ho, Nam-gu, Busan, South Korea'),
    { label: 'Nam-gu, Busan', city: 'Busan' },
  );
});

test('searchKoreaAddresses parses Nominatim and falls back safely to presets on error', async () => {
  const mockNominatimFetch = (async () => ({
    ok: true,
    json: async () => [
      {
        place_id: 42,
        display_name: 'Suyeong-ro, Nam-gu, Busan, South Korea',
        lat: '35.1365',
        lon: '129.0844',
        address: { borough: 'Nam-gu', city: 'Busan' },
      },
    ],
  })) as unknown as typeof fetch;

  const liveResults = await searchKoreaAddresses('Nam-gu Busan', {
    fetchImpl: mockNominatimFetch,
  });
  assert.equal(liveResults.length, 1);
  assert.equal(liveResults[0].source, 'nominatim');
  assert.equal(liveResults[0].publicAreaLabel, 'Nam-gu, Busan');

  const failingFetch = (async () => {
    throw new Error('network down');
  }) as unknown as typeof fetch;

  const fallbackResults = await searchKoreaAddresses('Haeundae', {
    fetchImpl: failingFetch,
  });
  assert.ok(fallbackResults.length >= 1);
  assert.equal(fallbackResults[0].source, 'preset');
  assert.match(fallbackResults[0].publicAreaLabel, /Haeundae/);

  const presets = searchKoreaDistrictPresets('Seoul');
  assert.ok(presets.length >= 2);
});

test('buildOperatingAreaLeafletHtml renders non-interactive Leaflet blue circle with no center pin', () => {
  const html = buildOperatingAreaLeafletHtml({
    lat: 35.1456,
    lng: 129.1132,
    radiusKm: 20,
    label: 'Suyeong-gu, Busan',
  });
  assert.match(html, /leaflet@1\.9\.4/);
  assert.match(html, /radius:\s*20000/);
  assert.match(html, /dragging:\s*false/);
  assert.match(html, /L\.circle\(/);
  assert.doesNotMatch(html, /L\.marker\(/);
});
