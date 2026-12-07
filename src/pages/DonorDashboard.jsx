import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Award,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Droplet,
  HandHeart,
  History,
  Inbox,
  MapPin,
  Phone,
  UserCheck,
  UserCog,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { service } from '../services'
import { isCompatible } from '../lib/blood'
import { distanceKm, formatDistance } from '../lib/geo'
import { timeAgo, formatDateTime } from '../lib/constants'
import {
  AvailabilityBadge,
  BloodBadge,
  StatusBadge,
  UrgencyBadge,
  VerifiedBadge,
} from '../components/Badges'
import { Alert, EmptyState, Modal, PageHeader, Stat, TextAreaField } from '../components/ui'
import { DashboardSkeleton, FadeInSection, PageTransition } from '../components/MotionPrimitives'

export default function DonorDashboard() {
  const { user, updateProfile } = useAuth()
  const toast = useToast()

  const [responses, setResponses] = useState([])
  const [openRequests, setOpenRequests] = useState([])
  const [requestFilter, setRequestFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [availabilityBusy, setAvailabilityBusy] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [applyingId, setApplyingId] = useState(null)
  const [declineTarget, setDeclineTarget] = useState(null)
  const [declineMessage, setDeclineMessage] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [res, reqs] = await Promise.all([
        service.responses.listForDonor(user.uid),
        service.requests.listOpen(),
      ])
      setResponses(res)
      setOpenRequests(reqs)
    } catch (err) {
      toast.error(err.message || 'Could not load your dashboard.')
    } finally {
      setLoading(false)
    }
  }, [user.uid, toast])

  useEffect(() => {
    load()
  }, [load])

  const pending = useMemo(() => responses.filter((r) => r.status === 'sent'), [responses])
  const history = useMemo(() => responses.filter((r) => r.status !== 'sent'), [responses])
  const acceptedCount = useMemo(
    () => responses.filter((r) => ['accepted', 'completed'].includes(r.status)).length,
    [responses],
  )
  const completedCount = useMemo(
    () => responses.filter((r) => r.status === 'completed').length,
    [responses],
  )

  const filteredResponses = useMemo(
    () =>
      requestFilter === 'all'
        ? responses
        : responses.filter((r) => r.status === requestFilter),
    [responses, requestFilter],
  )

  const respondedIds = useMemo(() => new Set(responses.map((r) => r.requestId)), [responses])

  const nearby = useMemo(() => {
    if (!user.bloodGroup) return []
    return openRequests
      .filter((r) => isCompatible(user.bloodGroup, r.bloodGroup) && !respondedIds.has(r.id))
      .map((r) => ({
        ...r,
        distanceKm: distanceKm(user.latitude, user.longitude, r.latitude, r.longitude),
      }))
      .filter((r) => r.distanceKm == null || r.radiusKm == null || r.distanceKm <= r.radiusKm)
      .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))
  }, [openRequests, respondedIds, user])

  const incomingRequest = useCallback(
    (response) => openRequests.find((r) => r.id === response.requestId) || null,
    [openRequests],
  )

  const toggleAvailability = async () => {
    if (availabilityBusy) return
    setAvailabilityBusy(true)
    try {
      await updateProfile({ available: !user.available })
      toast.success(!user.available ? 'You are now marked available.' : 'You are now marked unavailable.')
    } catch (err) {
      toast.error(err.message || 'Could not update availability.')
    } finally {
      setAvailabilityBusy(false)
    }
  }

  const accept = async (response) => {
    setBusyId(response.id)
    try {
      await service.responses.respond(response.id, 'accepted')
      toast.success('Request accepted. The hospital can now see your response.')
      await load()
    } catch (err) {
      toast.error(err.message || 'Could not accept the request.')
    } finally {
      setBusyId(null)
    }
  }

  const confirmDecline = async () => {
    if (!declineTarget) return
    setBusyId(declineTarget.id)
    try {
      await service.responses.respond(declineTarget.id, 'declined', declineMessage)
      toast.info('Request declined.')
      setDeclineTarget(null)
      setDeclineMessage('')
      await load()
    } catch (err) {
      toast.error(err.message || 'Could not decline the request.')
    } finally {
      setBusyId(null)
    }
  }

  const applyToNearby = async (request) => {
    setApplyingId(request.id)
    try {
      await service.requests.apply(request.id)
      toast.success(`Volunteered for ${request.hospitalName}'s ${request.bloodGroup} request.`)
      await load()
    } catch (err) {
      toast.error(err.message || 'Could not submit your volunteer offer.')
    } finally {
      setApplyingId(null)
    }
  }

  if (loading) return <DashboardSkeleton cards={4} />

  return (
    <PageTransition>
      <div className="mx-auto max-w-6xl px-4 py-8">
        <PageHeader
          title={`Hello, ${user.name?.split(' ')[0] || 'Donor'}`}
          subtitle="Manage your availability, respond to hospital requests and review your donation history."
          actions={
            <Link to="/profile" className="btn-outline">
              <UserCog className="h-4 w-4" aria-hidden="true" />
              Edit profile
            </Link>
          }
        />

        {/* Donor Profile & Animated Availability Card */}
        <div className="card mb-6 overflow-hidden p-5 sm:p-6">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <div className="relative flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-coral text-white shadow-glow">
                <Droplet className="h-4 w-4 fill-white/30" aria-hidden="true" />
                <span className="font-display text-lg font-extrabold leading-none">
                  {user.bloodGroup || '—'}
                </span>
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-extrabold text-heading">{user.name}</h2>
                  <VerifiedBadge verified={user.verified} />
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    {user.city || 'Location not set'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {user.phone || 'No phone on file'}
                  </span>
                </div>
              </div>
            </div>

            {/* Interactive Availability Control */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-surface/70 px-4 py-3 md:justify-end">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Donation Status
                </p>
                <div className="mt-1">
                  <AvailabilityBadge available={user.available} />
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(user.available)}
                aria-label={user.available ? 'Mark unavailable' : 'Mark available'}
                disabled={availabilityBusy}
                onClick={toggleAvailability}
                className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors duration-200 focus:outline-none ${
                  user.available ? 'bg-success' : 'bg-slate-300'
                } ${availabilityBusy ? 'opacity-60' : ''}`}
              >
                <motion.span
                  layout
                  transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                  className={`flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-sm ${
                    user.available ? 'ml-auto' : 'mr-auto'
                  }`}
                >
                  {user.available ? (
                    <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                  ) : (
                    <X className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  )}
                </motion.span>
              </button>
            </div>
          </div>
        </div>

        {/* Stat cards */}
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label="Requests awaiting you"
            value={pending.length}
            tone={pending.length ? 'danger' : 'default'}
            icon={Clock}
          />
          <Stat label="Requests received" value={responses.length} icon={Inbox} />
          <Stat label="Requests accepted" value={acceptedCount} tone="success" icon={UserCheck} />
          <Stat label="Completed donations" value={completedCount} tone="success" icon={Award} />
        </div>

        {!user.verified && (
          <Alert tone="warning" className="mb-6">
            Your profile is pending verification. You can still respond to requests, but hospitals
            prioritise verified donors in matching.
          </Alert>
        )}

        {/* Requests for you (filterable) */}
        <section className="mb-10">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="section-title mb-0">Requests for you</h2>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: 'all', label: 'All' },
                  { key: 'sent', label: 'Pending' },
                  { key: 'accepted', label: 'Accepted' },
                  { key: 'declined', label: 'Rejected' },
                  { key: 'completed', label: 'Completed' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setRequestFilter(tab.key)}
                    className={`badge border transition ${
                      requestFilter === tab.key
                        ? 'border-primary bg-softpink text-primary'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            <span className="text-xs font-semibold text-slate-400">
              {filteredResponses.length} response{filteredResponses.length !== 1 ? 's' : ''}
            </span>
          </div>

          {filteredResponses.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title={requestFilter === 'all' ? 'No requests yet' : 'No responses in this view'}
              message="When a hospital sends you a donation request it will appear here for you to accept or decline."
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {filteredResponses.map((response, idx) => {
                const request = incomingRequest(response)
                const dist = request
                  ? distanceKm(user.latitude, user.longitude, request.latitude, request.longitude)
                  : null

                return (
                  <FadeInSection key={response.id} delay={idx * 0.05}>
                    <div className="card-hover flex h-full flex-col justify-between border-primary/20 p-5">
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-base font-bold text-heading">
                              {response.hospitalName}
                            </h3>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {request
                                ? request.address || request.city || 'Location not set'
                                : `Requested ${timeAgo(response.createdAt)}`}
                            </p>
                          </div>
                          <BloodBadge group={response.requestBloodGroup} className="px-3 py-1" />
                        </div>

                        {request && (
                          <dl className="mt-4 grid gap-2 rounded-xl border border-slate-100 bg-surface/70 p-3 text-xs sm:grid-cols-2">
                            <div className="flex justify-between gap-2">
                              <dt className="text-slate-500">Units needed</dt>
                              <dd className="font-bold text-heading">{request.units}</dd>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <dt className="text-slate-500">Urgency</dt>
                              <dd>
                                <UrgencyBadge level={request.urgency} />
                              </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                              <dt className="text-slate-500">Your distance</dt>
                              <dd className="font-bold text-heading">{formatDistance(dist)}</dd>
                            </div>
                            <div className="flex justify-between gap-2">
                              <dt className="text-slate-500">Posted</dt>
                              <dd className="font-medium text-heading">
                                {timeAgo(request.createdAt)}
                              </dd>
                            </div>
                          </dl>
                        )}

                        {response.message && (
                          <p className="mt-3.5 rounded-xl border border-primary/10 bg-softpink/60 px-3.5 py-2.5 text-sm text-heading">
                            “{response.message}”
                          </p>
                        )}
                      </div>

                      <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
                        {response.status === 'sent' &&
                        request?.status !== 'expired' &&
                        request?.status !== 'cancelled' &&
                        request?.status !== 'completed' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => accept(response)}
                              disabled={busyId === response.id}
                              className="btn-success flex-1 sm:flex-none"
                            >
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              {busyId === response.id ? 'Saving…' : 'Accept Request'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeclineTarget(response)}
                              disabled={busyId === response.id}
                              className="btn-danger flex-1 sm:flex-none"
                            >
                              <X className="h-4 w-4" aria-hidden="true" />
                              Decline
                            </button>
                          </>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge
                              status={
                                request?.status === 'expired' ? 'expired' : response.status
                              }
                            />
                            {response.status === 'cancelled' && (
                              <span className="text-xs text-slate-400">
                                Request closed or expired
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </FadeInSection>
                )
              })}
            </div>
          )}
        </section>

        {/* Nearby compatible requests */}
        <section className="mb-10">
          <h2 className="section-title mb-1">Nearby compatible blood requests</h2>
          <p className="mb-4 text-sm text-slate-500">
            Open requests your <strong>{user.bloodGroup}</strong> blood can help with, within the
            hospital's search radius.
          </p>
          {nearby.length === 0 ? (
            <EmptyState
              icon={Compass}
              title="No nearby compatible requests"
              message="There are no open requests matching your blood group and location right now."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {nearby.map((request) => (
                <div key={request.id} className="card-hover flex h-full flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <BloodBadge group={request.bloodGroup} />
                      <UrgencyBadge level={request.urgency} />
                    </div>
                    <h3 className="mt-3.5 text-sm font-bold text-heading">{request.hospitalName}</h3>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3 w-3 text-primary" aria-hidden="true" />
                      {request.city}
                    </p>
                    <dl className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
                      <div className="flex justify-between">
                        <dt>Units needed</dt>
                        <dd className="font-bold text-heading">{request.units}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Distance</dt>
                        <dd className="font-bold text-heading">{formatDistance(request.distanceKm)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Posted</dt>
                        <dd className="font-medium text-ink">{timeAgo(request.createdAt)}</dd>
                      </div>
                      {request.requiredBy && (
                        <div className="flex justify-between">
                          <dt>Needed by</dt>
                          <dd className="font-semibold text-amber-700">
                            {formatDateTime(request.requiredBy)}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>
                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => applyToNearby(request)}
                      disabled={applyingId === request.id}
                      className="btn-outline w-full py-2 text-xs"
                    >
                      <HandHeart className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      {applyingId === request.id ? 'Submitting…' : 'Volunteer to Donate'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* History */}
        <section>
          <h2 className="section-title mb-3">Donation history</h2>
          {history.length === 0 ? (
            <EmptyState
              icon={History}
              title="No history yet"
              message="Your accepted, declined and completed donations will be listed here."
            />
          ) : (
            <div className="card divide-y divide-slate-100 overflow-hidden">
              {history.map((response) => (
                <div
                  key={response.id}
                  className="flex flex-col gap-2 p-4 transition hover:bg-surface/60 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <BloodBadge group={response.requestBloodGroup} />
                    <div>
                      <p className="text-sm font-bold text-heading">{response.hospitalName}</p>
                      <p className="text-xs text-slate-500">
                        Responded {response.respondedAt ? timeAgo(response.respondedAt) : '—'}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={response.status} />
                </div>
              ))}
            </div>
          )}
        </section>

        <Modal
          open={Boolean(declineTarget)}
          onClose={() => setDeclineTarget(null)}
          title="Decline this request?"
          footer={
            <>
              <button type="button" className="btn-ghost" onClick={() => setDeclineTarget(null)}>
                Cancel
              </button>
              <button type="button" className="btn-danger" onClick={confirmDecline} disabled={busyId}>
                {busyId ? 'Saving…' : 'Confirm decline'}
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            Let {declineTarget?.hospitalName} know why (optional). This helps them find another
            donor quickly.
          </p>
          <div className="mt-4">
            <TextAreaField
              id="declineMessage"
              placeholder="e.g. Out of town this week"
              value={declineMessage}
              onChange={(e) => setDeclineMessage(e.target.value)}
            />
          </div>
        </Modal>
      </div>
    </PageTransition>
  )
}
