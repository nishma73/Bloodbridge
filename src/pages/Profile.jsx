import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Building2, CheckCircle2, MapPin, RotateCcw, Save, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { service, usingFirebase } from '../services'
import { BLOOD_GROUPS } from '../lib/blood'
import { AvailabilityBadge, VerifiedBadge } from '../components/Badges'
import { PageHeader, PhoneField, SelectField, TextField } from '../components/ui'
import { PageTransition } from '../components/MotionPrimitives'
import LocationPicker from '../components/LocationPicker'
import { validateIndianPhoneNumber } from '../lib/validation'

export default function Profile() {
  const { user, updateProfile } = useAuth()
  const toast = useToast()

  const [form, setForm] = useState(user)
  const [phoneError, setPhoneError] = useState('')
  const [locationError, setLocationError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setForm(user)
  }, [user])

  const update = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value
    setForm((f) => ({ ...f, [key]: value }))
  }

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

  const handlePhoneChange = (event) => {
    setForm((f) => ({ ...f, phone: event.target.value }))
    // Clear stale feedback while typing; validate again on blur/submit.
    if (phoneError) setPhoneError('')
  }

  const handlePhoneBlur = () => {
    if (!form.phone || form.phone.trim() === '') {
      setPhoneError('Phone number is required.')
      return
    }
    const check = validateIndianPhoneNumber(form.phone)
    if (!check.isValid) {
      setPhoneError(check.error)
    } else {
      setPhoneError('')
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    // Validate phone number
    const phoneCheck = validateIndianPhoneNumber(form.phone)
    if (!phoneCheck.isValid) {
      setPhoneError(phoneCheck.error)
      toast.error(phoneCheck.error)
      const phoneInput = document.getElementById('phone')
      if (phoneInput) phoneInput.focus()
      return
    }
    setPhoneError('')
    setLocationError('')

    const resolvedCity = (form.city || form.address || '').trim()
    if (!resolvedCity) {
      const msg = 'Please select or enter a location.'
      setLocationError(msg)
      toast.error(msg)
      return
    }

    setBusy(true)
    try {
      const patch =
        user.role === 'donor'
          ? {
              name: form.name,
              bloodGroup: form.bloodGroup,
              phone: phoneCheck.formatted,
              city: resolvedCity,
              address: (form.address || resolvedCity).trim(),
              latitude: Number(form.latitude),
              longitude: Number(form.longitude),
              available: form.available,
            }
          : {
              hospitalName: form.hospitalName,
              registrationNumber: form.registrationNumber,
              contactPerson: form.contactPerson,
              phone: phoneCheck.formatted,
              city: resolvedCity,
              address: (form.address || resolvedCity).trim(),
              latitude: Number(form.latitude),
              longitude: Number(form.longitude),
            }
      await updateProfile(patch)
      toast.success('Profile updated.')
    } catch (err) {
      toast.error(err.message || 'Could not update your profile.')
    } finally {
      setBusy(false)
    }
  }

  const resetDemo = async () => {
    await service.reset()
    toast.info('Demo data reset. Reloading…')
    setTimeout(() => window.location.assign('/'), 600)
  }

  if (!form) return null

  return (
    <PageTransition>
      <div className="mx-auto max-w-2xl px-4 py-8">
        <PageHeader
          title="Your profile"
          subtitle="Keep your details accurate so compatibility and radius matching work accurately."
          actions={
            <Link to={user.role === 'donor' ? '/donor' : '/hospital'} className="btn-outline">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to dashboard
            </Link>
          }
        />

        <div className="card mb-6 flex flex-wrap items-center gap-3 p-4 sm:px-5">
          <VerifiedBadge verified={user.verified} />
          {user.role === 'donor' && <AvailabilityBadge available={user.available} />}
          <span className="badge border-slate-200 bg-slate-50 text-slate-600">
            {user.role === 'donor' ? (
              <>
                <User className="h-3 w-3" aria-hidden="true" />
                Donor
              </>
            ) : (
              <>
                <Building2 className="h-3 w-3" aria-hidden="true" />
                Hospital
              </>
            )}
          </span>
          <span className="ml-auto text-sm font-medium text-slate-500">{user.email}</span>
        </div>

        <div className="card p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {user.role === 'donor' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  id="name"
                  icon={User}
                  label="Full name"
                  required
                  value={form.name || ''}
                  onChange={update('name')}
                />
                <SelectField
                  id="bloodGroup"
                  label="Blood group"
                  required
                  value={form.bloodGroup || 'O+'}
                  onChange={update('bloodGroup')}
                >
                  {BLOOD_GROUPS.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </SelectField>
              </div>
            ) : (
              <>
                <TextField
                  id="hospitalName"
                  icon={Building2}
                  label="Hospital name"
                  required
                  value={form.hospitalName || ''}
                  onChange={update('hospitalName')}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    id="registrationNumber"
                    label="Registration number"
                    value={form.registrationNumber || ''}
                    onChange={update('registrationNumber')}
                  />
                  <TextField
                    id="contactPerson"
                    icon={User}
                    label="Contact person"
                    value={form.contactPerson || ''}
                    onChange={update('contactPerson')}
                  />
                </div>
              </>
            )}

            <div className="sm:max-w-sm">
              <PhoneField
                id="phone"
                label="Phone number"
                required
                value={form.phone || ''}
                onChange={handlePhoneChange}
                onBlur={handlePhoneBlur}
                error={phoneError}
                hint="10-digit mobile number"
                placeholder="98765 43210"
              />
            </div>

            <fieldset className="rounded-2xl border border-slate-200/80 bg-surface/70 p-4 sm:p-5">
              <legend className="flex items-center gap-1.5 px-2 text-sm font-bold text-heading">
                <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                {user.role === 'donor' ? 'Your Location' : 'Hospital Location'}
              </legend>
              <div className="mt-3">
                <LocationPicker
                  city={form.city || ''}
                  address={form.address || ''}
                  latitude={form.latitude}
                  longitude={form.longitude}
                  showRadius={false}
                  onLocationChange={handleLocationChange}
                  error={locationError}
                  label={
                    user.role === 'donor'
                      ? 'Search your area, street, or city'
                      : 'Search hospital name, street, or area'
                  }
                />
              </div>
            </fieldset>

            {user.role === 'donor' && (
              <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-primary/15 bg-softpink/60 p-4 transition hover:bg-softpink">
                <input
                  type="checkbox"
                  checked={Boolean(form.available)}
                  onChange={update('available')}
                  className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                />
                <span className="flex items-center gap-2 text-sm font-medium text-heading">
                  <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />I am
                  available to donate blood immediately.
                </span>
              </label>
            )}

            <button type="submit" className="btn-primary px-6" disabled={busy}>
              <Save className="h-4 w-4" aria-hidden="true" />
              {busy ? 'Saving…' : 'Save changes'}
            </button>
          </form>
        </div>

        {!usingFirebase && (
          <div className="card mt-6 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-heading">Reset session</p>
                <p className="text-xs text-slate-500">
                  Clear local session storage and return to the landing page.
                </p>
              </div>
              <button type="button" onClick={resetDemo} className="btn-outline text-xs">
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset now
              </button>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  )
}
