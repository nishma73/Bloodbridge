import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Loader2,
  MapPin,
  Navigation,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import {
  isGoogleMapsConfigured,
  loadGoogleMaps,
  onGoogleMapsAuthFailure,
  parseGoogleLocationResult,
  reverseGeocodeCoords,
} from '../lib/googleMaps'
import { Alert } from './ui'

export default function LocationPicker({
  city,
  address,
  latitude,
  longitude,
  radiusKm = 25,
  onLocationChange,
  onRadiusChange,
  error,
}) {
  const searchInputRef = useRef(null)
  const mapContainerRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const markerRef = useRef(null)
  const circleRef = useRef(null)
  const mapsApiRef = useRef(null)

  // Keep latest callback ref so Google Maps event listeners never capture stale closures
  const onLocationChangeRef = useRef(onLocationChange)
  onLocationChangeRef.current = onLocationChange

  const [searchText, setSearchText] = useState(address || city || '')
  const [mapStatus, setMapStatus] = useState(
    isGoogleMapsConfigured() ? 'loading' : 'unconfigured',
  ) // 'loading' | 'ready' | 'unconfigured' | 'error'
  const [mapError, setMapError] = useState('')
  const [geocoding, setGeocoding] = useState(false)
  const [locating, setLocating] = useState(false)
  const [geoError, setGeoError] = useState('')

  // Keep searchText in sync if parent initializes address/city asynchronously
  useEffect(() => {
    if (!searchText && (address || city)) {
      setSearchText(address || city)
    }
  }, [address, city]) // eslint-disable-line react-hooks/exhaustive-deps

  const updateMapVisuals = useCallback((lat, lng, radiusVal) => {
    const map = mapInstanceRef.current
    const marker = markerRef.current
    const circle = circleRef.current
    const pos = { lat: Number(lat), lng: Number(lng) }

    if (marker) {
      marker.setPosition(pos)
    }
    if (circle) {
      circle.setCenter(pos)
      if (radiusVal !== undefined) {
        circle.setRadius(Number(radiusVal) * 1000)
      }
    }
    if (map) {
      map.panTo(pos)
    }
  }, [])

  // Handle pin drag or map click -> reverse geocode & notify parent
  const handlePinCoordinates = useCallback(
    async (lat, lng) => {
      const cleanLat = Number(Number(lat).toFixed(6))
      const cleanLng = Number(Number(lng).toFixed(6))
      setGeoError('')
      updateMapVisuals(cleanLat, cleanLng)

      if (!mapsApiRef.current) {
        onLocationChangeRef.current({
          latitude: cleanLat,
          longitude: cleanLng,
          city: city || '',
          address: address || '',
        })
        return
      }

      setGeocoding(true)
      try {
        const parsed = await reverseGeocodeCoords(mapsApiRef.current, cleanLat, cleanLng)
        setSearchText(parsed.address)
        onLocationChangeRef.current(parsed)
      } catch (err) {
        // Still update coordinates even if reverse geocoding fails
        setGeoError(err.message || 'Could not look up street address for this pin.')
        onLocationChangeRef.current({
          latitude: cleanLat,
          longitude: cleanLng,
          city: city || 'Selected location',
          address: address || 'Pinned map location',
        })
      } finally {
        setGeocoding(false)
      }
    },
    [address, city, updateMapVisuals],
  )

  // Initialize Google Maps + Places Autocomplete + Interactive Marker + Circle
  useEffect(() => {
    if (!isGoogleMapsConfigured()) {
      setMapStatus('unconfigured')
      return
    }

    let cancelled = false
    const unsubscribeAuth = onGoogleMapsAuthFailure(() => {
      if (!cancelled) {
        setMapStatus('error')
        setMapError(
          'Google Maps authentication failed. Verify VITE_GOOGLE_MAPS_API_KEY and ensure Maps JavaScript API, Places API, and Geocoding API are enabled.',
        )
      }
    })

    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !mapContainerRef.current) return
        mapsApiRef.current = maps

        const initialPos = {
          lat: Number(latitude) || 12.9716,
          lng: Number(longitude) || 77.5946,
        }

        const map = new maps.Map(mapContainerRef.current, {
          center: initialPos,
          zoom: 13,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: true,
          zoomControl: true,
        })
        mapInstanceRef.current = map

        const marker = new maps.Marker({
          position: initialPos,
          map,
          draggable: true,
          title: 'Drag to adjust hospital / collection point',
          animation: maps.Animation.DROP,
        })
        markerRef.current = marker

        const circle = new maps.Circle({
          map,
          center: initialPos,
          radius: (Number(radiusKm) || 25) * 1000,
          strokeColor: '#A61E32',
          strokeOpacity: 0.75,
          strokeWeight: 1.5,
          fillColor: '#D94352',
          fillOpacity: 0.12,
          clickable: false,
        })
        circleRef.current = circle

        // Allow moving pin by clicking anywhere on the map
        map.addListener('click', (event) => {
          if (!event.latLng) return
          handlePinCoordinates(event.latLng.lat(), event.latLng.lng())
        })

        // Allow moving pin by dragging marker
        marker.addListener('dragend', (event) => {
          if (!event.latLng) return
          handlePinCoordinates(event.latLng.lat(), event.latLng.lng())
        })

        // Attach Places Autocomplete to the search input
        if (searchInputRef.current && maps.places?.Autocomplete) {
          const autocomplete = new maps.places.Autocomplete(searchInputRef.current, {
            fields: ['geometry', 'formatted_address', 'address_components', 'name'],
          })
          autocomplete.bindTo('bounds', map)

          autocomplete.addListener('place_changed', () => {
            const place = autocomplete.getPlace()
            const parsed = parseGoogleLocationResult(place)
            if (!parsed) {
              setGeoError('Please select a location from the dropdown suggestions.')
              return
            }

            setGeoError('')
            setSearchText(parsed.address)
            updateMapVisuals(parsed.latitude, parsed.longitude)
            map.setZoom(14)
            onLocationChangeRef.current(parsed)
          })
        }

        setMapStatus('ready')
      })
      .catch((err) => {
        if (cancelled) return
        if (err.code === 'MISSING_API_KEY') {
          setMapStatus('unconfigured')
        } else {
          setMapStatus('error')
          setMapError(err.message || 'Unable to load Google Maps.')
        }
      })

    return () => {
      cancelled = true
      unsubscribeAuth()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Update search circle dynamically when radiusKm slider changes
  useEffect(() => {
    if (circleRef.current) {
      circleRef.current.setRadius((Number(radiusKm) || 25) * 1000)
    }
  }, [radiusKm])

  // Browser Geolocation ("Use My Current Location")
  const handleUseCurrentLocation = () => {
    setGeoError('')
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser.')
      return
    }

    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6))
        const lng = Number(pos.coords.longitude.toFixed(6))

        updateMapVisuals(lat, lng)
        if (mapInstanceRef.current) {
          mapInstanceRef.current.setZoom(14)
        }

        if (mapsApiRef.current) {
          try {
            const parsed = await reverseGeocodeCoords(mapsApiRef.current, lat, lng)
            setSearchText(parsed.address)
            onLocationChangeRef.current(parsed)
          } catch (err) {
            setGeoError(err.message || 'Coordinates captured, but address lookup failed.')
            onLocationChangeRef.current({
              latitude: lat,
              longitude: lng,
              city: city || 'Current Location',
              address: address || 'Current GPS location',
            })
          }
        } else {
          onLocationChangeRef.current({
            latitude: lat,
            longitude: lng,
            city: city || 'Current Location',
            address: address || 'Current GPS location',
          })
        }

        setLocating(false)
      },
      (err) => {
        setLocating(false)
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError(
            'Location permission was denied. Please allow location access in your browser or search for your hospital above.',
          )
        } else if (err.code === err.TIMEOUT) {
          setGeoError('Location request timed out. Please try again or search manually.')
        } else {
          setGeoError('Unable to retrieve your current location. Please search for your hospital above.')
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    )
  }

  const handleManualSearchInput = (e) => {
    const val = e.target.value
    setSearchText(val)
    // Keep city updated when user types manually (fallback if autocomplete unavailable or skipped)
    onLocationChangeRef.current({
      latitude: Number(latitude) || 12.9716,
      longitude: Number(longitude) || 77.5946,
      city: val,
      address: val,
    })
  }

  // Prevent pressing Enter inside search input from submitting the entire form prematurely
  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
    }
  }

  return (
    <div className="space-y-4">
      {/* Location Search Bar + Use My Current Location Button */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="label" htmlFor="location-search">
            Hospital location or address <span className="text-coral">*</span>
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              id="location-search"
              type="text"
              value={searchText}
              onChange={handleManualSearchInput}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search hospital name, street address, or area..."
              autoComplete="off"
              className={`input pl-10 ${
                error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100' : ''
              }`}
            />
          </div>
          {error && (
            <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-600">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={locating}
          className="btn-outline shrink-0 whitespace-nowrap py-2.5"
        >
          {locating ? (
            <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
          ) : (
            <Navigation className="h-4 w-4 text-primary" aria-hidden="true" />
          )}
          {locating ? 'Locating…' : 'Use My Current Location'}
        </button>
      </div>

      {/* Geolocation / Reverse Geocoding Error */}
      {geoError && <Alert tone="warning">{geoError}</Alert>}

      {/* Interactive Google Map Container OR Honest Setup Notice */}
      {mapStatus === 'unconfigured' ? (
        <Alert tone="info">
          <p className="font-semibold text-heading">Google Maps API key not configured</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            To enable Places Autocomplete and the interactive pin-drop map, add{' '}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-primary">
              VITE_GOOGLE_MAPS_API_KEY
            </code>{' '}
            to <code className="font-mono text-[11px]">Bloodbridge/.env</code> with{' '}
            <strong>Maps JavaScript API</strong>, <strong>Places API</strong>, and{' '}
            <strong>Geocoding API</strong> enabled. You can still type your hospital area above or
            use <strong>Use My Current Location</strong>.
          </p>
        </Alert>
      ) : mapStatus === 'error' ? (
        <Alert tone="error">{mapError}</Alert>
      ) : (
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-sm">
          {mapStatus === 'loading' && (
            <div className="flex h-64 w-full flex-col items-center justify-center gap-2.5 bg-surface text-slate-500 sm:h-72">
              <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
              <p className="text-xs font-medium">Loading interactive Google Map…</p>
            </div>
          )}
          <div
            ref={mapContainerRef}
            className={`h-64 w-full sm:h-72 ${mapStatus === 'loading' ? 'hidden' : 'block'}`}
            aria-label="Interactive hospital location map"
          />
          {mapStatus === 'ready' && (
            <div className="border-t border-slate-100 bg-white px-3.5 py-2 text-[11px] font-medium text-slate-500">
              Tip: Click anywhere on the map or drag the red pin to fine-tune the exact pickup /
              hospital entrance.
            </div>
          )}
        </div>
      )}

      {/* Selected Address Display Below Map */}
      <div className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-surface/75 px-4 py-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-softpink text-primary">
          {geocoding ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <MapPin className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Selected Address
          </p>
          <p className="mt-0.5 text-sm font-semibold text-heading break-words">
            {geocoding
              ? 'Resolving address from map pin…'
              : address || city || 'Search for a hospital or click Use My Current Location'}
          </p>
        </div>
      </div>

      {/* Modern Search Radius Slider */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="radiusKm"
            className="flex items-center gap-2 text-sm font-semibold text-heading"
          >
            <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
            Donor search radius
          </label>
          <span className="rounded-full border border-primary/20 bg-softpink px-3 py-0.5 font-display text-sm font-extrabold text-primary">
            {radiusKm} km
          </span>
        </div>
        <input
          id="radiusKm"
          type="range"
          min="5"
          max="100"
          step="5"
          value={radiusKm}
          onChange={(e) => onRadiusChange(Number(e.target.value))}
          className="mt-3 w-full cursor-pointer accent-primary"
        />
        <div className="mt-1.5 flex justify-between text-[11px] font-medium text-slate-400">
          <span>5 km</span>
          <span>25 km</span>
          <span>50 km</span>
          <span>75 km</span>
          <span>100 km</span>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Matching will prioritize compatible donors within{' '}
          <strong className="text-heading">{radiusKm} km</strong> of the selected location.
        </p>
      </div>
    </div>
  )
}
