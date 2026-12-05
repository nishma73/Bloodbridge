// ---------------------------------------------------------------------------
// Google Maps JavaScript API loader & address parsing helpers.
// Requires VITE_GOOGLE_MAPS_API_KEY in Bloodbridge/.env with:
//   - Maps JavaScript API
//   - Places API
//   - Geocoding API
// ---------------------------------------------------------------------------

let loadPromise = null
const authFailureListeners = new Set()

export function getGoogleMapsApiKey() {
  return (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim()
}

export function isGoogleMapsConfigured() {
  return Boolean(getGoogleMapsApiKey())
}

export function onGoogleMapsAuthFailure(callback) {
  authFailureListeners.add(callback)
  return () => authFailureListeners.delete(callback)
}

/**
 * Loads Google Maps JS API (with Places library) once per page session.
 */
export function loadGoogleMaps() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Maps can only be loaded in a browser environment.'))
  }

  if (window.google && window.google.maps && window.google.maps.places) {
    return Promise.resolve(window.google.maps)
  }

  const apiKey = getGoogleMapsApiKey()
  if (!apiKey) {
    const err = new Error(
      'Google Maps API key is not configured. Add VITE_GOOGLE_MAPS_API_KEY to Bloodbridge/.env.',
    )
    err.code = 'MISSING_API_KEY'
    return Promise.reject(err)
  }

  if (loadPromise) return loadPromise

  loadPromise = new Promise((resolve, reject) => {
    // Capture Google Maps authentication / billing / referrer errors
    const previousAuthFailure = window.gm_authFailure
    window.gm_authFailure = () => {
      if (typeof previousAuthFailure === 'function') previousAuthFailure()
      authFailureListeners.forEach((cb) => cb())
      const err = new Error(
        'Google Maps authentication failed. Check that your API key is valid and Maps JavaScript API, Places API, and Geocoding API are enabled.',
      )
      err.code = 'AUTH_FAILURE'
      reject(err)
    }

    const existingScript = document.querySelector('script[data-bloodbridge-gmaps="true"]')
    if (existingScript) {
      existingScript.addEventListener('load', () => {
        if (window.google?.maps?.places) resolve(window.google.maps)
        else reject(new Error('Google Maps Places library failed to initialize.'))
      })
      existingScript.addEventListener('error', () => {
        loadPromise = null
        reject(new Error('Failed to load Google Maps script. Check your network connection.'))
      })
      return
    }

    const callbackName = '__bbInitGoogleMaps'
    window[callbackName] = () => {
      delete window[callbackName]
      if (window.google?.maps?.places) {
        resolve(window.google.maps)
      } else {
        loadPromise = null
        reject(new Error('Google Maps Places library did not load properly.'))
      }
    }

    const script = document.createElement('script')
    script.dataset.bloodbridgeGmaps = 'true'
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey,
    )}&libraries=places&callback=${callbackName}`
    script.async = true
    script.defer = true
    script.onerror = () => {
      delete window[callbackName]
      loadPromise = null
      const err = new Error('Could not load Google Maps. Please check your internet connection.')
      err.code = 'LOAD_ERROR'
      reject(err)
    }

    document.head.appendChild(script)
  })

  return loadPromise
}

/**
 * Extracts a clean city/locality string from Google address_components.
 */
export function extractCityFromComponents(components = []) {
  if (!Array.isArray(components)) return ''
  const findType = (type) => components.find((c) => c.types && c.types.includes(type))?.long_name

  const sublocality = findType('sublocality_level_1') || findType('sublocality')
  const locality = findType('locality') || findType('administrative_area_level_2')
  const state = findType('administrative_area_level_1')

  if (sublocality && locality && sublocality !== locality) {
    return `${sublocality}, ${locality}`
  }
  return locality || sublocality || state || ''
}

/**
 * Parses a Google Maps GeocoderResult or PlaceResult into BloodBridge location fields.
 */
export function parseGoogleLocationResult(result) {
  if (!result) return null
  const loc = result.geometry?.location
  if (!loc) return null

  const latitude = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat)
  const longitude = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng)
  const city = extractCityFromComponents(result.address_components)

  let formattedAddress = result.formatted_address || ''
  if (result.name && formattedAddress && !formattedAddress.toLowerCase().includes(result.name.toLowerCase())) {
    formattedAddress = `${result.name}, ${formattedAddress}`
  } else if (!formattedAddress && result.name) {
    formattedAddress = result.name
  }

  return {
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
    city: city || formattedAddress,
    address: formattedAddress || city,
  }
}

/**
 * Reverse geocodes a lat/lng pair using Google Maps Geocoder.
 */
export function reverseGeocodeCoords(maps, latitude, longitude) {
  return new Promise((resolve, reject) => {
    if (!maps || !maps.Geocoder) {
      reject(new Error('Google Maps Geocoder is unavailable.'))
      return
    }
    const geocoder = new maps.Geocoder()
    geocoder.geocode({ location: { lat: latitude, lng: longitude } }, (results, status) => {
      if (status === 'OK' && results && results.length > 0) {
        resolve(parseGoogleLocationResult(results[0]))
      } else {
        reject(new Error(`Unable to determine address for selected pin (${status}).`))
      }
    })
  })
}
