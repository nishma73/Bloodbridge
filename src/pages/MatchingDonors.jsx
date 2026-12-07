import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Check, MapPin, Phone, Search, Send, ShieldCheck } from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { service } from '../services'
import { compatibleDonorGroups } from '../lib/blood'
import { formatDistance } from '../lib/geo'
import { timeAgo } from '../lib/constants'
import {
  AvailabilityBadge,
  BloodBadge,
  StatusBadge,
  UrgencyBadge,
  VerifiedBadge,
} from '../components/Badges'
import {
  Alert,
  EmptyState,
  Modal,
  PageHeader,
  TextAreaField,
  TextField,
} from '../components/ui'
import { DashboardSkeleton, PageTransition } from '../components/MotionPrimitives'

export default function MatchingDonors() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()

  const [request, setRequest] = useState(null)
  const [donors, setDonors] = useState([])
  const [existing, setExisting] = useState([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(() => new Set())
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [radiusKm, setRadiusKm] = useState(25)
  const [availableOnly, setAvailableOnly] = useState(true)
  const [verifiedOnly, setVerifiedOnly] = useState(true)
  const [composeOpen, setComposeOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [loadError, setLoadError] = useState('')

  // Debounce search input to avoid a backend fetch on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400)
    return () => clearTimeout(timer)
  }, [search])

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const [matchResult, responses] = await Promise.all([
        service.requests.getMatchingDonors(id, {
          radiusKm: Number(radiusKm),
          availableOnly,
          verifiedOnly,
          search: debouncedSearch,
        }),
        service.responses.listForRequest(id),
      ])
      setRequest(matchResult.request || matchResult)
      setDonors(matchResult.matches || [])
      setExisting(responses)
      // Sync radiusKm from the request on first load only
      if (matchResult.request?.radiusKm && !radiusKm) {
        setRadiusKm(matchResult.request.radiusKm)
      }
    } catch (err) {
      setLoadError(err.message || 'Could not load matching donors.')
      toast.error(err.message || 'Could not load matching donors.')
    } finally {
      setLoading(false)
    }
  }, [id, radiusKm, availableOnly, verifiedOnly, debouncedSearch, toast])

  useEffect(() => {
    load()
  }, [load])

  const invitedIds = useMemo(() => new Set(existing.map((r) => r.donorId)), [existing])

  // donors is already the filtered + scored result from the server
  const matched = useMemo(() => donors, [donors])

  const toggle = (donorId) => {
    if (invitedIds.has(donorId)) return
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(donorId)) next.delete(donorId)
      else next.add(donorId)
      return next
    })
  }

  const sendRequests = async () => {
    const ids = [...selected]
    if (ids.length === 0) return
    setBusy(true)
    try {
      await service.responses.sendToDonors(request.id, ids, message)
      toast.success(`Request sent to ${ids.length} donor${ids.length > 1 ? 's' : ''}.`)
      setComposeOpen(false)
      setSelected(new Set())
      setMessage('')
      navigate(`/hospital/requests/${request.id}`)
    } catch (err) {
      toast.error(err.message || 'Could not send requests.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <DashboardSkeleton cards={3} />

  if (!request) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          icon={Search}
          title={loadError ? 'Donor matching unavailable' : 'Request not found'}
          message={loadError || 'This blood request may have expired or been removed.'}
          action={
            <div className="flex flex-wrap justify-center gap-2.5">
              <Link to={`/hospital/requests/${id}`} className="btn-outline">
                View request status
              </Link>
              <Link to="/hospital" className="btn-primary">
                Back to dashboard
              </Link>
            </div>
          }
        />
      </div>
    )
  }

  const compatibleGroups = compatibleDonorGroups(request.bloodGroup)

  return (
    <PageTransition>
      <div className="mx-auto max-w-6xl px-4 py-8 pb-32">
        <PageHeader
          title="Matching donors"
          subtitle={`Compatible, available donors for a ${request.bloodGroup} request of ${request.units} unit(s).`}
          actions={
            <Link to={`/hospital/requests/${request.id}`} className="btn-outline">
              Track request
            </Link>
          }
        />

        {/* Request Banner */}
        <div className="card mb-5 flex flex-wrap items-center gap-3 p-4 sm:px-5">
          <BloodBadge group={request.bloodGroup} className="px-3 py-1 text-sm" />
          <UrgencyBadge level={request.urgency} />
          <StatusBadge status={request.status} />
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500">
            <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            {request.city} · posted {timeAgo(request.createdAt)}
          </span>
        </div>

        {/* Filters */}
        <div className="card mb-6 p-5">
          <div className="grid gap-5 lg:grid-cols-4">
            <TextField
              id="search"
              icon={Search}
              label="Search donors"
              placeholder="Name, area or blood group"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div>
              <label className="label" htmlFor="radius">
                Search radius: <span className="text-primary">{radiusKm} km</span>
              </label>
              <input
                id="radius"
                type="range"
                min="5"
                max="100"
                step="5"
                value={radiusKm}
                onChange={(e) => setRadiusKm(e.target.value)}
                className="mt-3 w-full accent-primary"
              />
              <div className="mt-1 flex justify-between text-[10px] font-medium text-slate-400">
                <span>5 km</span>
                <span>50 km</span>
                <span>100 km</span>
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200/80 bg-surface/60 px-4 py-3 lg:mt-6">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
              />
              <span className="text-sm font-medium text-heading">Available only</span>
            </label>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200/80 bg-surface/60 px-4 py-3 lg:mt-6">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => setVerifiedOnly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
              />
              <span className="text-sm font-medium text-heading">Verified only</span>
            </label>
          </div>
          <p className="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              Matching blood groups for <strong>{request.bloodGroup}</strong>:{' '}
              {compatibleGroups.join(', ')}. Preliminary matching only — confirm clinically before
              transfusion.
            </span>
          </p>
        </div>

        {existing.length > 0 && (
          <Alert tone="info" className="mb-5">
            {existing.length} donor{existing.length > 1 ? 's have' : ' has'} already been contacted
            for this request.
          </Alert>
        )}

        {matched.length === 0 ? (
          <EmptyState
            icon={MapPin}
            title="No compatible donors found"
            message="Try widening the search radius or turning off the availability and verification filters."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {matched.map((donor) => {
              const donorId = donor.uid || donor.id
              const invited = invitedIds.has(donorId)
              const isSelected = selected.has(donorId)
              return (
                <button
                  key={donorId}
                  type="button"
                  onClick={() => toggle(donorId)}
                  disabled={invited}
                  className={`card-hover flex h-full flex-col justify-between p-5 text-left ${
                    invited
                      ? 'cursor-not-allowed opacity-70'
                      : isSelected
                        ? 'border-primary bg-softpink/30 ring-2 ring-primary'
                        : ''
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <BloodBadge group={donor.bloodGroup} className="px-3 py-1 text-sm" />
                        <div>
                          <p className="font-bold text-heading">{donor.name}</p>
                          <p className="text-xs text-slate-500">
                            {donor.city || 'Location unknown'}
                          </p>
                        </div>
                      </div>
                      {!invited && (
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition ${
                            isSelected
                              ? 'border-primary bg-primary text-white shadow-sm'
                              : 'border-slate-300 bg-white'
                          }`}
                          aria-hidden="true"
                        >
                          {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </span>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <AvailabilityBadge available={donor.available} />
                      <VerifiedBadge verified={donor.verified} />
                    </div>
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <dl className="flex items-center justify-between text-xs text-slate-500">
                      <div className="flex items-center gap-1 font-medium text-heading">
                        <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        <dt className="sr-only">Distance</dt>
                        <dd>{formatDistance(donor.distanceKm)} away</dd>
                      </div>
                      <div className="flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        <dt className="sr-only">Phone</dt>
                        <dd>{donor.phone || '—'}</dd>
                      </div>
                    </dl>

                    {invited && (
                      <p className="mt-2.5 text-xs font-bold text-primary">Request already sent</p>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        )}

        {/* Sticky action bar */}
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5">
            <p className="text-sm text-slate-600">
              <span className="font-display text-base font-extrabold text-primary">
                {selected.size}
              </span>{' '}
              donor{selected.size === 1 ? '' : 's'} selected
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                className="btn-ghost"
                onClick={() =>
                  setSelected(
                    new Set(matched.map((d) => d.uid || d.id).filter((v) => !invitedIds.has(v))),
                  )
                }
                disabled={matched.length === 0}
              >
                Select all
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setComposeOpen(true)}
                disabled={selected.size === 0}
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Send donation request{selected.size === 1 ? '' : 's'}
              </button>
            </div>
          </div>
        </div>

        <Modal
          open={composeOpen}
          onClose={() => setComposeOpen(false)}
          title={`Send request to ${selected.size} donor${selected.size === 1 ? '' : 's'}`}
          footer={
            <>
              <button type="button" className="btn-ghost" onClick={() => setComposeOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn-primary" onClick={sendRequests} disabled={busy}>
                <Send className="h-4 w-4" aria-hidden="true" />
                {busy ? 'Sending…' : 'Send requests'}
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            Each selected donor will be notified immediately and can accept or decline. You can add
            an optional message.
          </p>
          <div className="mt-4">
            <TextAreaField
              id="requestMessage"
              label="Message (optional)"
              placeholder="Please contact the blood bank desk on arrival."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>
        </Modal>
      </div>
    </PageTransition>
  )
}
