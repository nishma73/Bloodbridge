import test from 'node:test';
import assert from 'node:assert/strict';
import { extractCityFromComponents, parseGoogleLocationResult } from './googleMaps.js';

test('extractCityFromComponents extracts sublocality + locality cleanly', () => {
  const components = [
    { long_name: 'Koramangala', types: ['sublocality_level_1', 'sublocality', 'political'] },
    { long_name: 'Bengaluru', types: ['locality', 'political'] },
    { long_name: 'Karnataka', types: ['administrative_area_level_1', 'political'] },
  ];
  assert.equal(extractCityFromComponents(components), 'Koramangala, Bengaluru');
});

test('extractCityFromComponents falls back to locality when sublocality absent', () => {
  const components = [
    { long_name: 'Bengaluru', types: ['locality', 'political'] },
    { long_name: 'Karnataka', types: ['administrative_area_level_1', 'political'] },
  ];
  assert.equal(extractCityFromComponents(components), 'Bengaluru');
});

test('parseGoogleLocationResult parses place geometry, city, and address', () => {
  const place = {
    name: 'Manipal Hospital',
    formatted_address: '98, HAL Old Airport Rd, Bengaluru, Karnataka 560017, India',
    address_components: [
      { long_name: 'HAL', types: ['sublocality_level_1', 'sublocality'] },
      { long_name: 'Bengaluru', types: ['locality'] },
    ],
    geometry: {
      location: {
        lat: () => 12.9591724,
        lng: () => 77.6487592,
      },
    },
  };

  const parsed = parseGoogleLocationResult(place);
  assert.equal(parsed.latitude, 12.959172);
  assert.equal(parsed.longitude, 77.648759);
  assert.equal(parsed.city, 'HAL, Bengaluru');
  assert.equal(
    parsed.address,
    'Manipal Hospital, 98, HAL Old Airport Rd, Bengaluru, Karnataka 560017, India',
  );
});

test('parseGoogleLocationResult returns null when geometry is missing', () => {
  assert.equal(parseGoogleLocationResult({ name: 'Incomplete' }), null);
});
