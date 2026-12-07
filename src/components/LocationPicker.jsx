import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import { AlertCircle, Crosshair, Loader2, MapPin, Navigation, Search, SlidersHorizontal, X } from 'lucide-react'
import { reverseGeocode, searchLocations } from '../lib/photon'

// Ensure default Leaflet asset URLs resolve correctly under Vite bundling
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
})

const DEFAULT_CENTER = { lat: 12.9716, lng: 77.5946 }

const crimsonMarkerIcon = L.divIcon({
  className: 'bloodbridge-map-pin',
  html: `
    <div style="position:relative;width:34px;height:44px;display:flex;align-items:center;justify-content:center;">
      <svg width="34" height="44" viewBox="0 0 34 44" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 4px 8px rgba(166,30,50,0.35));">
        <path d="M17 1C8.16344 1 1 8.16344 1 17C1 28.5 17 43 17 43C17 43 33 28.5 33 17C33 8.16344 25.8366 1 17 1Z" fill="#A61E32" stroke="#FFFFFF" stroke-width="2.5"/>
        <circle cx="17" cy="17" r="6.5" fill="#FFFFFF"/>
        <circle cx="17" cy="17" r="3" fill="#D94352"/>
      </svg>
    </div>
  `,
  iconSize: [34, 44],
  iconAnchor: [17, 43],
  popupAnchor: [0, -40],
})

function MapController({ center, zoom = 14 }) {
  const map = useMap()

  useEffect(() => {
    // Recompute tile geometry after animated parent containers settle
    const timer = setTimeout(() => {
      map.invalidateSize()
    }, 180)
    return () => clearTimeout(timer)
  }, [map])

  useEffect(() => {
    const current = map.getCenter()
    const moved =
      Math.abs(current.lat - center[0]) > 0.0002 ||
      Math.abs(current.lng - center[1]) > 0.0002

    if (moved) {
      map.setView(center, Math.max(map.getZoom(), zoom), { animate: true })
    }
  }, [center, map, zoom])

  return null
}

function MapClickHandler({ onSelectPoint }) {
  useMapEvents({
    click(event) {
      onSelectPoint(event.latlng.lat, event.latlng.lng)
    },
  })
  return null
}

function DraggablePin({ position, onDragEnd }) {
  const markerRef = useRef(null)

  const eventHandlers = useMemo(
    () => ({
      dragend() {
        const marker = markerRef.current
        if (marker) {
          const { lat, lng } = marker.getLatLng()
          onDragEnd(lat, lng)
        }
      },
    }),
    [onDragEnd],
  )

  return (
    <Marker
      ref={markerRef}
      draggable
      position={position}
      icon={crimsonMarkerIcon}
      eventHandlers={eventHandlers}
    />
  )
}

export default function LocationPicker({
  city = '',
  address = '',
  latitude,
  longitude,
  radiusKm = 25,
  showRadius = true,
  onLocationChange,
  onRadiusChange,
  error = '',
  label = 'Search location, street, hospital, or area',
  placeholder = 'e.g. Manipal Hospital, Indiranagar, Bengaluru',
}) {
  const baseId = useId()
  const searchInputId = `${baseId}-search`
  const cityInputId = `${baseId}-city`
  const radiusInputId = `${baseId}-radius`

  const hasValidCoords =
    Number.isFinite(Number(latitude)) &&
    Number.isFinite(Number(longitude)) &&
    (Number(latitude) !== 0 || Number(longitude) !== 0)

  const activeLat = hasValidCoords ? Number(latitude) : DEFAULT_CENTER.lat
  const activeLng = hasValidCoords ? Number(longitude) : DEFAULT_CENTER.lng

  const [query, setQuery] = useState(address || city || '')
  const [suggestions, setSuggestions] = useState([])
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)
  const [searching, setSearching] = useState(false)
  const [noResults, setNoResults] = useState(false)
  const [geolocating, setGeolocating] = useState(false)
  const [reverseBusy, setReverseBusy] = useState(false)
  const [localError, setLocalError] = useState('')

  const containerRef = useRef(null)
  const suppressSearchRef = useRef(false)
  const reverseAbortRef = useRef(null)
  const userEditedSearchRef = useRef(false)

  // Hydrate search bar once from initial parent location before user edits it
  useEffect(() => {
    if (userEditedSearchRef.current) return
    const incoming = (address || city || '').trim()
    if (incoming && !query) {
      suppressSearchRef.current = true
      setQuery(incoming)
    }
  }, [address, city]) // eslint-disable-line react-hooks/exhaustive-deps

  // Close suggestion dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  // Debounced Photon autocomplete lookup
  useEffect(() => {
    if (suppressSearchRef.current) {
      suppressSearchRef.current = false
      return undefined
    }

    const trimmed = query.trim()
    if (trimmed.length < 3) {
      setSuggestions([])
      setNoResults(false)
      setSearching(false)
      setDropdownOpen(false)
      return undefined
    }

    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setSearching(true)
      setLocalError('')
      setNoResults(false)

      try {
        const results = await searchLocations(trimmed, {
          limit: 6,
          lat: activeLat,
          lng: activeLng,
          signal: controller.signal,
        })
        setSuggestions(results)
        setHighlightedIndex(results.length > 0 ? 0 : -1)
        setNoResults(results.length === 0)
        setDropdownOpen(true)
      } catch (err) {
        if (err.name === 'AbortError') return
        setSuggestions([])
        setDropdownOpen(false)
        setLocalError(
          'Address lookup is temporarily unavailable. You can still click or drag the map marker to set your location.',
        )
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false)
        }
      }
    }, 380)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query]) // eslint-disable-line react-hooks/exhaustive-deps

  const commitLocation = ({ lat, lng, nextCity, nextAddress, syncQuery = true }) => {
    const normalizedLat = Number(Number(lat).toFixed(6))
    const normalizedLng = Number(Number(lng).toFixed(6))
    const resolvedAddress = (nextAddress || nextCity || '').trim()
    const resolvedCity = (nextCity || city || '').trim()

    if (syncQuery && resolvedAddress) {
      suppressSearchRef.current = true
      setQuery(resolvedAddress)
    }

    onLocationChange({
      latitude: normalizedLat,
      longitude: normalizedLng,
      city: resolvedCity,
      address: resolvedAddress,
    })
  }

  const applyReverseGeocode = async (lat, lng) => {
    if (reverseAbortRef.current) {
      reverseAbortRef.current.abort()
    }
    const controller = new AbortController()
    reverseAbortRef.current = controller

    setReverseBusy(true)
    setLocalError('')

    // Immediately move marker position so map feels snappy
    commitLocation({
      lat,
      lng,
      nextCity: city,
      nextAddress: address,
      syncQuery: false,
    })

    try {
      const place = await reverseGeocode(lat, lng, { signal: controller.signal })
      if (place) {
        commitLocation({
          lat,
          lng,
          nextCity: place.city || city,
          nextAddress: place.address || place.label,
          syncQuery: true,
        })
      } else {
        const fallbackLabel = `Pinned location (${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)})`
        commitLocation({
          lat,
          lng,
          nextCity: city || 'Selected Area',
          nextAddress: fallbackLabel,
          syncQuery: true,
        })
      }
    } catch (err) {
      if (err.name === 'AbortError') return
      setLocalError('Marker moved, but street details could not be fetched automatically. You can enter the city below.')
    } finally {
      if (!controller.signal.aborted) {
        setReverseBusy(false)
      }
    }
  }

  const handleSelectSuggestion = (item) => {
    setDropdownOpen(false)
    setNoResults(false)
    setLocalError('')
    commitLocation({
      lat: item.latitude,
      lng: item.longitude,
      nextCity: item.city || city || item.label,
      nextAddress: item.address || item.label,
      syncQuery: true,
    })
  }

  const handleSearchKeyDown = (event) => {
    if (!dropdownOpen || suggestions.length === 0) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setHighlightedIndex((prev) => (prev + 1) % suggestions.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlightedIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1))
    } else if (event.key === 'Enter' && highlightedIndex >= 0) {
      event.preventDefault()
      handleSelectSuggestion(suggestions[highlightedIndex])
    } else if (event.key === 'Escape') {
      setDropdownOpen(false)
    }
  }

  const handleUseCurrentLocation = () => {
    setLocalError('')
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocalError(
        'Geolocation is not supported in this browser. Search above or click directly on the map.',
      )
      return
    }

    setGeolocating(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: gpsLat, longitude: gpsLng } = pos.coords
        await applyReverseGeocode(gpsLat, gpsLng)
        setGeolocating(false)
      },
      (geoErr) => {
        setGeolocating(false)
        if (geoErr.code === 1) {
          setLocalError(
            'Location permission was denied. Enable browser location access or search/click on the map.',
          )
        } else if (geoErr.code === 2) {
          setLocalError(
            'Your GPS location is currently unavailable. Please search for your address or drag the pin.',
          )
        } else if (geoErr.code === 3) {
          setLocalError('GPS location lookup timed out. Please try again or search manually.')
        } else {
          setLocalError('Unable to retrieve your current location.')
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    )
  }

  const clearSearch = () => {
    userEditedSearchRef.current = true
    suppressSearchRef.current = true
    setQuery('')
    setSuggestions([])
    setNoResults(false)
    setDropdownOpen(false)
  }

  const displayedError = error || localError
  const position = useMemo(() => [activeLat, activeLng], [activeLat, activeLng])

  return (
    <div ref={containerRef} className="space-y-4">
      {/* Search + Use My Current Location */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={searchInputId} className="block text-sm font-medium text-heading">
            {label} <span className="text-primary">*</span>
          </label>
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={geolocating}
            className="inline-flex items-center gap-1.5 rounded-xl border border-primary/25 bg-softpink px-3 py-1.5 text-xs font-semibold text-primary transition hover:border-primary/40 hover:bg-primary/10 disabled:opacity-60"
          >
            {geolocating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {geolocating ? 'Locating…' : 'Use My Current Location'}
          </button>
        </div>

        <div className="relative">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id={searchInputId}
              type="text"
              role="combobox"
              aria-expanded={dropdownOpen}
              aria-autocomplete="list"
              aria-controls={`${baseId}-suggestions`}
              className={`input-field pl-10 pr-10 ${displayedError ? 'border-rose-400 focus:ring-rose-200' : ''}`}
              placeholder={placeholder}
              value={query}
              onChange={(event) => {
                setLocalError('')
                setQuery(event.target.value)
              }}
              onFocus={() => {
                if (suggestions.length > 0 || noResults) {
                  setDropdownOpen(true)
                }
              }}
              onKeyDown={handleSearchKeyDown}
              autoComplete="off"
            />
            {searching ? (
              <Loader2
                className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-primary"
                aria-hidden="true"
              />
            ) : (
              query && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="Clear location search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-heading"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )
            )}
          </div>

          {dropdownOpen && (
            <ul
              id={`${baseId}-suggestions`}
              role="listbox"
              aria-label="Location suggestions"
              className="absolute left-0 right-0 z-30 mt-1.5 max-h-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl"
            >
              {suggestions.length > 0 ? (
                suggestions.map((item, idx) => (
                  <li key={item.id} role="option" aria-selected={idx === highlightedIndex}>
                    <button
                      type="button"
                      onClick={() => handleSelectSuggestion(item)}
                      className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition ${
                        idx === highlightedIndex ? 'bg-softpink text-primary' : 'hover:bg-slate-50'
                      }`}
                    >
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-heading">{item.label}</p>
                        {item.subtitle && (
                          <p className="truncate text-xs text-slate-500">{item.subtitle}</p>
                        )}
                      </div>
                    </button>
                  </li>
                ))
              ) : noResults ? (
                <li className="px-3 py-2.5 text-xs text-slate-500">
                  No matching addresses found. Try adding your city name or click directly on the map below.
                </li>
              ) : null}
            </ul>
          )}
        </div>
      </div>

      {/* Inline error feedback */}
      {displayedError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <span>{displayedError}</span>
        </div>
      )}

      {/* Interactive OpenStreetMap Canvas */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-sm">
        <div className="relative h-64 w-full sm:h-72 z-0">
          <MapContainer
            center={position}
            zoom={14}
            scrollWheelZoom
            className="h-full w-full z-0"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapController center={position} zoom={14} />
            <MapClickHandler onSelectPoint={applyReverseGeocode} />
            <DraggablePin position={position} onDragEnd={applyReverseGeocode} />
            {showRadius && (
              <Circle
                center={position}
                radius={Math.max(1, Number(radiusKm) || 25) * 1000}
                pathOptions={{
                  color: '#A61E32',
                  fillColor: '#D94352',
                  fillOpacity: 0.1,
                  weight: 1.5,
                }}
              />
            )}
          </MapContainer>

          <div className="pointer-events-none absolute left-3 top-3 z-[400] inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1 text-[11px] font-semibold text-heading shadow-sm backdrop-blur-sm">
            <Crosshair className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Click map or drag pin to fine-tune
          </div>
        </div>

        {/* Selected Address & Editable City Strip */}
        <div className="border-t border-slate-100 bg-white px-4 py-3.5">
          <div className="grid gap-3 sm:grid-cols-[1fr_180px] sm:items-center">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-softpink text-primary">
                {reverseBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Selected Address
                </p>
                <p className="mt-0.5 truncate text-xs font-medium text-heading sm:text-sm" title={address || city}>
                  {address || city || 'Search above, click the map, or use GPS to select a location'}
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor={cityInputId}
                className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400"
              >
                City / Area <span className="text-primary">*</span>
              </label>
              <input
                id={cityInputId}
                type="text"
                className="input-field py-1.5 text-xs"
                placeholder="e.g. Bengaluru"
                value={city}
                onChange={(event) => {
                  const nextCity = event.target.value
                  onLocationChange({
                    latitude: activeLat,
                    longitude: activeLng,
                    city: nextCity,
                    address,
                  })
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Radius Slider (Blood Request Matching) */}
      {showRadius && (
        <div className="rounded-2xl border border-slate-200/90 bg-surface/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor={radiusInputId}
              className="flex items-center gap-2 text-sm font-semibold text-heading"
            >
              <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
              Donor Search Radius
            </label>
            <span className="inline-flex items-center rounded-full border border-primary/20 bg-softpink px-3 py-0.5 font-display text-sm font-bold text-primary">
              {radiusKm} km
            </span>
          </div>

          <input
            id={radiusInputId}
            type="range"
            min={5}
            max={100}
            step={5}
            value={radiusKm}
            onChange={(event) => onRadiusChange && onRadiusChange(Number(event.target.value))}
            className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-primary"
          />

          <div className="mt-1.5 flex items-center justify-between text-[11px] font-medium text-slate-400">
            <span>5 km (Local)</span>
            <span>25 km</span>
            <span>50 km</span>
            <span>100 km (Metro)</span>
          </div>
        </div>
      )}
    </div>
  )
}
