import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractCityFromPhotonProps,
  formatPhotonAddress,
  parsePhotonFeature,
  reverseGeocode,
  searchLocations,
} from './photon.js';

test('extractCityFromPhotonProps prefers city, then town/village/district/state', () => {
  assert.equal(
    extractCityFromPhotonProps({ city: 'Bengaluru', district: 'Indiranagar', state: 'Karnataka' }),
    'Bengaluru',
  );
  assert.equal(
    extractCityFromPhotonProps({ locality: 'Koramangala', state: 'Karnataka' }),
    'Koramangala',
  );
  assert.equal(extractCityFromPhotonProps({ state: 'Karnataka' }), 'Karnataka');
  assert.equal(extractCityFromPhotonProps({}), '');
});

test('formatPhotonAddress builds deduplicated readable address lines', () => {
  const formatted = formatPhotonAddress({
    name: 'Manipal Hospital',
    street: 'Old Airport Road',
    district: 'HAL',
    city: 'Bengaluru',
    state: 'Karnataka',
    postcode: '560017',
    country: 'India',
  });
  assert.equal(
    formatted,
    'Manipal Hospital, Old Airport Road, HAL, Bengaluru, Karnataka, 560017, India',
  );

  const deduped = formatPhotonAddress({
    name: 'Bengaluru',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
  });
  assert.equal(deduped, 'Bengaluru, Karnataka, India');
});

test('parsePhotonFeature flips GeoJSON [lon, lat] into latitude/longitude', () => {
  const parsed = parsePhotonFeature({
    geometry: {
      type: 'Point',
      coordinates: [77.6487, 12.9592],
    },
    properties: {
      osm_type: 'W',
      osm_id: 123456,
      name: 'Manipal Hospital',
      street: 'HAL Old Airport Rd',
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
    },
  });

  assert.deepEqual(parsed, {
    id: 'W-123456',
    label: 'Manipal Hospital',
    subtitle: 'HAL Old Airport Rd, Bengaluru, Karnataka, India',
    address: 'Manipal Hospital, HAL Old Airport Rd, Bengaluru, Karnataka, India',
    city: 'Bengaluru',
    latitude: 12.9592,
    longitude: 77.6487,
    type: '',
  });

  assert.equal(parsePhotonFeature(null), null);
  assert.equal(parsePhotonFeature({ geometry: { coordinates: ['bad', 12] } }), null);
});

test('searchLocations skips short queries and queries Photon API with lon/lat order handled', async () => {
  const shortResults = await searchLocations('be');
  assert.deepEqual(shortResults, []);

  const originalFetch = globalThis.fetch;
  let capturedUrl = '';
  globalThis.fetch = async (url) => {
    capturedUrl = String(url);
    return {
      ok: true,
      json: async () => ({
        features: [
          {
            geometry: { coordinates: [77.5946, 12.9716] },
            properties: { osm_id: 99, name: 'St. Martha Hospital', city: 'Bengaluru', country: 'India' },
          },
        ],
      }),
    };
  };

  try {
    const results = await searchLocations('St Martha Bengaluru', { lat: 12.97, lng: 77.59, limit: 4 });
    assert.match(capturedUrl, /https:\/\/photon\.komoot\.io\/api\/\?/);
    assert.match(capturedUrl, /q=St\+Martha\+Bengaluru/);
    assert.match(capturedUrl, /limit=4/);
    assert.match(capturedUrl, /lat=12\.97/);
    assert.match(capturedUrl, /lon=77\.59/);
    assert.equal(results.length, 1);
    assert.equal(results[0].latitude, 12.9716);
    assert.equal(results[0].longitude, 77.5946);
    assert.equal(results[0].city, 'Bengaluru');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('reverseGeocode queries Photon reverse endpoint and parses feature', async () => {
  const originalFetch = globalThis.fetch;
  let capturedUrl = '';
  globalThis.fetch = async (url) => {
    capturedUrl = String(url);
    return {
      ok: true,
      json: async () => ({
        features: [
          {
            geometry: { coordinates: [77.6245, 12.9352] },
            properties: {
              osm_id: 42,
              street: '80 Feet Road',
              locality: 'Koramangala',
              city: 'Bengaluru',
              state: 'Karnataka',
              country: 'India',
            },
          },
        ],
      }),
    };
  };

  try {
    const result = await reverseGeocode(12.9352, 77.6245);
    assert.match(capturedUrl, /https:\/\/photon\.komoot\.io\/reverse\?/);
    assert.match(capturedUrl, /lat=12\.9352/);
    assert.match(capturedUrl, /lon=77\.6245/);
    assert.equal(result.city, 'Bengaluru');
    assert.match(result.address, /Koramangala/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
