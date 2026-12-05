import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Building2, Calendar, Droplet, MapPin, ShieldAlert, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { service } from '../services'
import { BLOOD_GROUPS, compatibleDonorGroups } from '../lib/blood'
import { URGENCY_LEVELS, urgencyMeta } from '../lib/constants'
import { Alert, PageHeader, SelectField, TextAreaField, TextField } from '../components/ui'
import { PageTransition } from '../components/MotionPrimitives'
import LocationPicker from '../components/LocationPicker'

const URGENCY_COPY = {
  critical: 'Emergency — critical patient requiring immediate attention.',
  urgent: 'Needed soon — scheduled surgery or a stable patient.',
  normal: 'Routine — stock replenishment or elective procedures.',
}

export default function CreateRequest() {
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    bloodGroup: 'O+',
    units: 1,
    urgency: 'urgent',
    hospitalName: user.hospitalName || '',
    contactPerson: user.contactPerson || '',
    contactPhone: user.phone || '',
    city: user.city || '',
    address: user.address || user.city || '',
    latitude: user.latitude ?? 12.9716,
    longitude: user.longitude ?? 77.5946,
    radiusKm: 25,
    requiredBy: '',
    notes: '',
  })
  const [error, setError] = useState('')
  const [locationError, setLocationError] = useState('')
  const [busy, setBusy] = useState(false)

  const update = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }))

  const handleLocationChange = ({ latitude, longitude, city, address }) => {
    setLocationError('')
    setForm((f) => ({
      ...f,
      latitude: latitude ?? f.latitude,
      longitude: longitude ?? f.longitude,
      city: city !== undefined ? city : f.city,
      address: address !== undefined ? address : f.address,
    }))
  }

  const handleRadiusChange = (radiusKm) => {
    setForm((f) => ({ ...f, radiusKm }))
  }

  const compatible = useMemo(
    () => compatibleDonorGroups(form.bloodGroup),
    [form.bloodGroup],
  )

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLocationError('')

    const units = Number(form.units)
    if (!units || units < 1) {
      setError('Please enter at least 1 unit.')
      return
    }

    const resolvedCity = (form.city || form.address || '').trim()
    if (!resolvedCity) {
      const msg = 'Please select or enter a hospital location.'
      setLocationError(msg)
      setError(msg)
      return
    }

    setBusy(true)
    try {
      const created = await service.requests.create({
        hospitalId: user.uid,
        hospitalName: (form.hospitalName || user.hospitalName || 'Hospital').trim(),
        contactPerson: (form.contactPerson || user.contactPerson || '').trim(),
        contactPhone: (form.contactPhone || user.phone || '').trim(),
        bloodGroup: form.bloodGroup,
        units,
        urgency: form.urgency,
        city: resolvedCity,
        address: (form.address || resolvedCity).trim(),
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        radiusKm: Number(form.radiusKm) || 25,
        notes: form.notes.trim(),
        requiredBy: form.requiredBy ? new Date(form.requiredBy).toISOString() : null,
      })
      toast.success('Blood request created. Matching donors are ready to review.')
      navigate(`/hospital/requests/${created.id}/donors`)
    } catch (err) {
      setError(err.message || 'Could not create the request.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageTransition>
      <div className="mx-auto max-w-3xl px-4 py-8">
        <PageHeader
          title="Create a blood request"
          subtitle="Provide the clinical requirements below. Our matching engine will surface compatible, available donors."
          actions={
            <Link to="/hospital" className="btn-outline">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to dashboard
            </Link>
          }
        />

        <div className="card p-6 sm:p-8">
          {error && (
            <Alert tone="error" className="mb-5">
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Core Requirement */}
            <div>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-400">
                <Droplet className="h-4 w-4 text-primary" aria-hidden="true" />
                Blood Requirement
              </h2>
              <div className="grid gap-4 sm:grid-cols-3">
                <SelectField
                  id="bloodGroup"
                  label="Required blood group"
                  required
                  value={form.bloodGroup}
                  onChange={update('bloodGroup')}
                >
                  {BLOOD_GROUPS.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </SelectField>
                <TextField
                  id="units"
                  type="number"
                  min="1"
                  label="Number of units"
                  required
                  value={form.units}
                  onChange={update('units')}
                />
                <SelectField
                  id="urgency"
                  label="Urgency level"
                  required
                  value={form.urgency}
                  onChange={update('urgency')}
                >
                  {URGENCY_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {urgencyMeta(level).label}
                    </option>
                  ))}
                </SelectField>
              </div>
            </div>

            <div
              className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
                urgencyMeta(form.urgency).className
              }`}
            >
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{URGENCY_COPY[form.urgency] || URGENCY_COPY.urgent}</span>
            </div>

            <div className="rounded-2xl border border-primary/15 bg-softpink/70 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-primary">
                Compatible Donor Blood Groups for {form.bloodGroup}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {compatible.map((g) => (
                  <span
                    key={g}
                    className="rounded-lg border border-primary/20 bg-white px-2.5 py-1 font-display text-xs font-bold text-primary shadow-sm"
                  >
                    {g}
                  </span>
                ))}
              </div>
            </div>

            {/* Hospital Contact Details */}
            <div>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-400">
                <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
                Facility Contact Details
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  id="hospitalName"
                  icon={Building2}
                  label="Hospital name"
                  value={form.hospitalName}
                  onChange={update('hospitalName')}
                  placeholder="Sunrise Multispeciality Hospital"
                />
                <TextField
                  id="contactPerson"
                  icon={User}
                  label="Contact person"
                  value={form.contactPerson}
                  onChange={update('contactPerson')}
                  placeholder="Dr. Priya Menon"
                />
              </div>
            </div>

            {/* Location Picker & Radius Slider */}
            <div>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-400">
                <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                Hospital Location & Search Radius
              </h2>
              <LocationPicker
                city={form.city}
                address={form.address}
                latitude={form.latitude}
                longitude={form.longitude}
                radiusKm={form.radiusKm}
                onLocationChange={handleLocationChange}
                onRadiusChange={handleRadiusChange}
                error={locationError}
              />
            </div>

            {/* Required By & Notes */}
            <div className="grid gap-4">
              <TextField
                id="requiredBy"
                type="datetime-local"
                icon={Calendar}
                label="Needed by (optional)"
                value={form.requiredBy}
                onChange={update('requiredBy')}
              />
              <TextAreaField
                id="notes"
                label="Additional requirements"
                placeholder="e.g. Trauma case in ICU. Platelet-friendly donors preferred."
                value={form.notes}
                onChange={update('notes')}
              />
            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
              <button type="button" className="btn-ghost" onClick={() => navigate('/hospital')}>
                Cancel
              </button>
              <button type="submit" className="btn-primary px-6" disabled={busy}>
                {busy ? 'Creating…' : 'Create request & find donors'}
                {!busy && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </form>
        </div>
      </div>
    </PageTransition>
  )
}
