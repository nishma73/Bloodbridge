const PHOTON_BASE_URL = 'https://photon.komoot.io';

/**
 * Extracts the most relevant city/locality name from Photon GeoJSON properties.
 */
export function extractCityFromPhotonProps(props = {}) {
  return (
    props.city ||
    props.town ||
    props.village ||
    props.municipality ||
    props.locality ||
    props.district ||
    props.county ||
    props.state_district ||
    props.state ||
    ''
  ).trim();
}

/**
 * Formats a clean human-readable address string from Photon GeoJSON properties.
 */
export function formatPhotonAddress(props = {}) {
  const streetLine = [props.housenumber, props.street].filter(Boolean).join(' ').trim();
  const parts = [
    props.name,
    streetLine,
    props.locality || props.district || props.suburb,
    props.city || props.town || props.village,
    props.state,
    props.postcode,
    props.country,
  ]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean);

  // Deduplicate adjacent or repeated tokens while preserving order (case-insensitive)
  const seen = new Set();
  const unique = [];
  for (const part of parts) {
    const key = part.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(part);
    }
  }

  return unique.join(', ');
}

/**
 * Parses a single Photon GeoJSON feature into BloodBridge location format.
 * Photon returns coordinates in GeoJSON [longitude, latitude] order.
 */
export function parsePhotonFeature(feature) {
  if (!feature || !feature.geometry || !Array.isArray(feature.geometry.coordinates)) {
    return null;
  }

  const [rawLng, rawLat] = feature.geometry.coordinates;
  const latitude = Number(rawLat);
  const longitude = Number(rawLng);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  const props = feature.properties || {};
  const address = formatPhotonAddress(props);
  const city = extractCityFromPhotonProps(props);
  const label = props.name || address || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
  const subtitleParts = [
    props.street ? [props.housenumber, props.street].filter(Boolean).join(' ') : '',
    props.locality || props.district,
    city,
    props.state,
    props.country,
  ]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter((part) => part && part.toLowerCase() !== label.toLowerCase());

  const subtitleSeen = new Set();
  const subtitleUnique = [];
  for (const part of subtitleParts) {
    const key = part.toLowerCase();
    if (!subtitleSeen.has(key)) {
      subtitleSeen.add(key);
      subtitleUnique.push(part);
    }
  }

  return {
    id: `${props.osm_type || 'N'}-${props.osm_id || `${latitude},${longitude}`}`,
    label,
    subtitle: subtitleUnique.join(', '),
    address: address || label,
    city: city || props.name || '',
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
    type: props.osm_value || props.type || '',
  };
}

/**
 * Searches locations via Photon forward geocoding API.
 * Optionally biases results toward a current lat/lng pair.
 */
export async function searchLocations(query, options = {}) {
  const trimmed = String(query || '').trim();
  if (trimmed.length < 3) {
    return [];
  }

  const { limit = 6, lat, lng, signal } = options;
  const params = new URLSearchParams({
    q: trimmed,
    limit: String(limit),
    lang: 'en',
  });

  if (Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) {
    params.set('lat', String(lat));
    params.set('lon', String(lng));
  }

  const response = await fetch(`${PHOTON_BASE_URL}/api/?${params.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Location search failed (HTTP ${response.status})`);
  }

  const data = await response.json();
  const features = Array.isArray(data?.features) ? data.features : [];
  return features.map(parsePhotonFeature).filter(Boolean);
}

/**
 * Reverse geocodes a latitude/longitude pair using Photon reverse API.
 */
export async function reverseGeocode(latitude, longitude, options = {}) {
  const lat = Number(latitude);
  const lng = Number(longitude);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error('Valid coordinates are required for reverse geocoding.');
  }

  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lng),
    lang: 'en',
  });

  const response = await fetch(`${PHOTON_BASE_URL}/reverse?${params.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: options.signal,
  });

  if (!response.ok) {
    throw new Error(`Reverse geocoding failed (HTTP ${response.status})`);
  }

  const data = await response.json();
  const firstFeature = Array.isArray(data?.features) ? data.features[0] : null;
  if (!firstFeature) {
    return null;
  }

  return parsePhotonFeature(firstFeature);
}
