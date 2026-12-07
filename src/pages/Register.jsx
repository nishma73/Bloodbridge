import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Building2,
  FileText,
  Heart,
  Lock,
  Mail,
  MapPin,
  User,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { BLOOD_GROUPS } from '../lib/blood'
import { Alert, PhoneField, SelectField, TextField } from '../components/ui'
import { PageTransition } from '../components/MotionPrimitives'
import LocationPicker from '../components/LocationPicker'
import { validateIndianPhoneNumber } from '../lib/validation'
import Logo from '../components/Logo'

const DEFAULT_COORDS = { latitude: 12.9716, longitude: 77.5946 } // Bengaluru centre

const emptyForm = {
  email: '',
  password: '',
  confirm: '',
  phone: '',
  city: '',
  latitude: DEFAULT_COORDS.latitude,
  longitude: DEFAULT_COORDS.longitude,
  // donor
  name: '',
  bloodGroup: 'O+',
  available: true,
  // hospital
  hospitalName: '',
  registrationNumber: '',
  contactPerson: '',
  address: '',
}

export default function Register() {
  const [params] = useSearchParams()
  const { register } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [role, setRole] = useState(params.get('role') === 'hospital' ? 'hospital' : 'donor')
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const [locationError, setLocationError] = useState('')
  const [busy, setBusy] = useState(false)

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

  const handlePhoneChange = (event, digits) => {
    const formattedVal = event.target.value
    setForm((f) => ({ ...f, phone: formattedVal }))

    if (phoneError) {
      if (digits.length === 10) {
        const check = validateIndianPhoneNumber(formattedVal)
        if (check.isValid) {
          setPhoneError('')
        }
      } else if (digits.length === 0) {
        setPhoneError('')
      }
    }
  }

  const handlePhoneBlur = () => {
    if (!form.phone || form.phone.trim() === '') {
      setPhoneError('Phone number is required.')
      return
    }
    const check = validateIndianPhoneNumber(form.phone)
    setPhoneError(check.isValid ? '' : check.error)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLocationError('')

    const phoneCheck = validateIndianPhoneNumber(form.phone)
    if (!phoneCheck.isValid) {
      setPhoneError(phoneCheck.error)
      setError(phoneCheck.error)
      const phoneInput = document.getElementById('phone')
      if (phoneInput) phoneInput.focus()
      return
    }
    setPhoneError('')

    if (form.password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }
    if (form.password !== form.confirm) {
      setError('Passwords do not match.')
      return
    }

    const resolvedCity = (form.city || form.address || '').trim()
    if (!resolvedCity) {
      const msg = 'Please select or enter a location.'
      setLocationError(msg)
      setError(msg)
      return
    }

    const base = {
      email: form.email.trim(),
      password: form.password,
      phone: phoneCheck.formatted,
      city: resolvedCity,
      address: (form.address || resolvedCity).trim(),
      latitude: Number(form.latitude),
      longitude: Number(form.longitude),
    }

    const profile =
      role === 'donor'
        ? {
            ...base,
            name: form.name.trim(),
            bloodGroup: form.bloodGroup,
            available: form.available,
          }
        : {
            ...base,
            hospitalName: form.hospitalName.trim(),
            registrationNumber: form.registrationNumber.trim(),
            contactPerson: form.contactPerson.trim(),
          }

    setBusy(true)
    try {
      await register({ ...profile, role })
      toast.success('Account created! Complete your profile any time.')
      navigate(role === 'donor' ? '/donor' : '/hospital', { replace: true })
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageTransition>
      <div className="relative px-4 py-12">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-softpink/70 to-transparent"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-2xl">
          <div className="mb-7 text-center">
            <Logo className="justify-center" />
            <h1 className="mt-5 font-display text-3xl font-extrabold text-heading">
              Create your account
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Join as a voluntary blood donor or register your hospital / blood bank.
            </p>
          </div>

          <div className="mb-6 grid grid-cols-2 gap-2 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-card">
            {[
              { key: 'donor', label: 'I am a Donor', icon: Heart },
              { key: 'hospital', label: 'I am a Hospital', icon: Building2 },
            ].map((option) => {
              const IconComp = option.icon
              const active = role === option.key
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => setRole(option.key)}
                  className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-all duration-150 ${
                    active
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-heading/75 hover:bg-softpink/60 hover:text-primary'
                  }`}
                  aria-pressed={active}
                >
                  <IconComp className="h-4 w-4" aria-hidden="true" />
                  {option.label}
                </button>
              )
            })}
          </div>

          <div className="card p-6 sm:p-8">
            {error && (
              <Alert tone="error" className="mb-5">
                {error}
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {role === 'donor' ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    id="name"
                    icon={User}
                    label="Full name"
                    required
                    value={form.name}
                    onChange={update('name')}
                    placeholder="Aarav Sharma"
                  />
                  <SelectField
                    id="bloodGroup"
                    label="Blood group"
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
                </div>
              ) : (
                <>
                  <TextField
                    id="hospitalName"
                    icon={Building2}
                    label="Hospital name"
                    required
                    value={form.hospitalName}
                    onChange={update('hospitalName')}
                    placeholder="Sunrise Multispeciality Hospital"
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField
                      id="registrationNumber"
                      icon={FileText}
                      label="Registration number"
                      value={form.registrationNumber}
                      onChange={update('registrationNumber')}
                      placeholder="KA-HOSP-0000"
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
                </>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  id="email"
                  type="email"
                  icon={Mail}
                  label="Email address"
                  required
                  autoComplete="email"
                  value={form.email}
                  onChange={update('email')}
                  placeholder="you@example.com"
                />
                <PhoneField
                  id="phone"
                  label="Phone number"
                  required
                  value={form.phone}
                  onChange={handlePhoneChange}
                  onBlur={handlePhoneBlur}
                  error={phoneError}
                  hint="Enter 10-digit mobile number"
                  placeholder="98765 43210"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  id="password"
                  type="password"
                  icon={Lock}
                  label="Password"
                  required
                  autoComplete="new-password"
                  hint="At least 6 characters."
                  value={form.password}
                  onChange={update('password')}
                />
                <TextField
                  id="confirm"
                  type="password"
                  icon={Lock}
                  label="Confirm password"
                  required
                  autoComplete="new-password"
                  value={form.confirm}
                  onChange={update('confirm')}
                />
              </div>

              <fieldset className="rounded-2xl border border-slate-200/80 bg-surface/70 p-4 sm:p-5">
                <legend className="flex items-center gap-1.5 px-2 text-sm font-bold text-heading">
                  <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                  {role === 'donor' ? 'Your Location' : 'Hospital Location'}
                </legend>
                <div className="mt-3">
                  <LocationPicker
                    city={form.city}
                    address={form.address}
                    latitude={form.latitude}
                    longitude={form.longitude}
                    showRadius={false}
                    onLocationChange={handleLocationChange}
                    error={locationError}
                    label={
                      role === 'donor'
                        ? 'Search your area, street, or city'
                        : 'Search hospital name, street, or area'
                    }
                    placeholder={
                      role === 'donor'
                        ? 'e.g. Koramangala, Bengaluru'
                        : 'e.g. Sunrise Multispeciality Hospital, Bengaluru'
                    }
                  />
                </div>
              </fieldset>

              {role === 'donor' && (
                <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-primary/15 bg-softpink/60 p-4 transition hover:bg-softpink">
                  <input
                    type="checkbox"
                    checked={form.available}
                    onChange={update('available')}
                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                  <span className="text-sm font-medium text-heading">
                    I am currently available to donate blood.
                  </span>
                </label>
              )}

              <button type="submit" className="btn-primary w-full py-3" disabled={busy}>
                {busy ? 'Creating account…' : 'Create account'}
                {!busy && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>
            </form>

            <p className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-500">
              Already have an account?{' '}
              <Link to="/login" className="link">
                Log in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </PageTransition>
  )
}
