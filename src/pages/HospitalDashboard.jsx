import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  Droplet,
  FileBadge2,
  History,
  Inbox,
  MapPin,
  Phone,
  Plus,
  Search,
  User,
  Zap,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { service } from '../services'
import { formatDateTime, timeAgo } from '../lib/constants'
import { BloodBadge, StatusBadge, UrgencyBadge, VerifiedBadge } from '../components/Badges'
import { Alert, EmptyState, PageHeader, Stat } from '../components/ui'
import { DashboardSkeleton, FadeInSection, PageTransition } from '../components/MotionPrimitives'

export default function HospitalDashboard() {
  const { user } = useAuth()
  const toast = useToast()

  const [requests, setRequests] = useState([])
  const [responsesByRequest, setResponsesByRequest] = useState({})
  const [responseFilter, setResponseFilter] = useState('all')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const list = await service.requests.listForHospital(user.uid)
      const responseLists = await Promise.all(
        list.map((r) => service.responses.listForRequest(r.id)),
      )
      const map = {}
      list.forEach((r, index) => {
        map[r.id] = responseLists[index]
      })
      setRequests(list)
      setResponsesByRequest(map)
    } catch (err) {
      toast.error(err.message || 'Could not load your requests.')
    } finally {
      setLoading(false)
    }
  }, [user.uid, toast])

  useEffect(() => {
    load()
  }, [load])

  const allResponses = useMemo(
    () => Object.values(responsesByRequest).flat(),
    [responsesByRequest],
  )

  const active = useMemo(
    () =>
      requests.filter(
        (r) => !['completed', 'fulfilled', 'cancelled', 'expired'].includes(r.status),
      ),
    [requests],
  )
  const previous = useMemo(
    () =>
      requests.filter((r) =>
        ['completed', 'fulfilled', 'cancelled', 'expired'].includes(r.status),
      ),
    [requests],
  )

  const stats = useMemo(() => {
    const accepted = allResponses.filter((r) => ['accepted', 'completed'].includes(r.status)).length
    const units = requests.reduce((sum, r) => sum + (Number(r.units) || 0), 0)
    return { active: active.length, responses: allResponses.length, accepted, units }
  }, [allResponses, requests, active])

  const filteredResponses = useMemo(() => {
    const list =
      responseFilter === 'all'
        ? allResponses
        : allResponses.filter((r) => r.status === responseFilter)
    return list.slice(0, 12)
  }, [allResponses, responseFilter])

  const responseSummary = (requestId) => {
    const list = responsesByRequest[requestId] || []
    return {
      total: list.length,
      accepted: list.filter((r) => r.status === 'accepted').length,
      declined: list.filter((r) => r.status === 'declined').length,
      completed: list.filter((r) => r.status === 'completed').length,
      awaiting: list.filter((r) => r.status === 'sent').length,
    }
  }

  if (loading) return <DashboardSkeleton cards={4} />

  return (
    <PageTransition>
      <div className="mx-auto max-w-6xl px-4 py-8">
        <PageHeader
          title={user.hospitalName || 'Hospital dashboard'}
          subtitle={user.address || user.city || 'Manage blood requests and donor responses.'}
          actions={
            <>
              <Link to="/profile" className="btn-outline">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                Hospital profile
              </Link>
              {user.verified ? (
                <Link to="/hospital/requests/new" className="btn-primary">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  New blood request
                </Link>
              ) : (
                <span
                  title="Verification by an administrator is required before posting blood requests"
                  className="btn-primary cursor-not-allowed opacity-55"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  New blood request
                </span>
              )}
            </>
          }
        />

        {/* Facility strip */}
        <div className="card mb-6 flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <VerifiedBadge verified={user.verified} />
            {user.registrationNumber && (
              <span className="badge border-slate-200 bg-slate-50 text-slate-600">
                <FileBadge2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                Reg. {user.registrationNumber}
              </span>
            )}
            {user.contactPerson && (
              <span className="badge border-slate-200 bg-slate-50 text-slate-600">
                <User className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {user.contactPerson}
              </span>
            )}
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500">
            <Phone className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            {user.phone || 'No phone on file'}
          </span>
        </div>

        {!user.verified && (
          <Alert tone="warning" className="mb-6">
            Your hospital profile is pending administrator verification. Creating blood requests and
            contacting donors will be enabled once your registration is verified.
          </Alert>
        )}

        {/* Statistic cards */}
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label="Active requests"
            value={stats.active}
            tone={stats.active ? 'danger' : 'default'}
            icon={Activity}
          />
          <Stat label="Donor responses" value={stats.responses} icon={Inbox} />
          <Stat
            label="Accepted donations"
            value={stats.accepted}
            tone="success"
            icon={CheckCircle2}
          />
          <Stat label="Units requested" value={stats.units} icon={Droplet} />
        </div>

        {/* Active requests */}
        <section className="mb-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="section-title">Active requests</h2>
            <span className="text-xs font-semibold text-slate-400">
              {active.length} active
            </span>
          </div>

          {active.length === 0 ? (
            <EmptyState
              icon={Droplet}
              title="No active requests"
              message="Create a blood request to find compatible donors near your hospital."
              action={
                <Link to="/hospital/requests/new" className="btn-primary">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create blood request
                </Link>
              }
            />
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              {active.map((request, idx) => {
                const summary = responseSummary(request.id)
                const urgent = request.urgency === 'critical' || request.urgency === 'high'
                return (
                  <FadeInSection key={request.id} delay={idx * 0.05}>
                    <div
                      className={`card-hover flex h-full flex-col justify-between p-5 ${
                        urgent ? 'border-primary/30 ring-2 ring-primary/15' : ''
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <BloodBadge group={request.bloodGroup} className="px-3 py-1 text-sm" />
                            <div>
                              <p className="text-sm font-bold text-heading">
                                {request.units} unit{request.units > 1 ? 's' : ''} needed
                              </p>
                              <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                                <MapPin className="h-3 w-3" aria-hidden="true" />
                                {request.city} · Posted {timeAgo(request.createdAt)}
                              </p>
                              {request.requiredBy && (
                                <p className="mt-0.5 text-[11px] font-medium text-amber-700">
                                  Needed by {formatDateTime(request.requiredBy)}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1.5">
                            <StatusBadge status={request.status} />
                            <UrgencyBadge level={request.urgency} />
                          </div>
                        </div>

                        {urgent && (
                          <p className="mt-3.5 flex items-center gap-1.5 rounded-xl border border-primary/15 bg-softpink px-3 py-2 text-xs font-semibold text-primary">
                            <Zap className="h-3.5 w-3.5 fill-primary" aria-hidden="true" />
                            Critical urgency — prioritise donor outreach.
                          </p>
                        )}

                        <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                          {[
                            { label: 'Sent', value: summary.total, color: 'text-heading' },
                            { label: 'Awaiting', value: summary.awaiting, color: 'text-amber-700' },
                            { label: 'Accepted', value: summary.accepted, color: 'text-success' },
                            { label: 'Declined', value: summary.declined, color: 'text-rose-600' },
                          ].map((item) => (
                            <div
                              key={item.label}
                              className="rounded-xl border border-slate-100 bg-surface py-2.5"
                            >
                              <p className={`font-display text-lg font-extrabold ${item.color}`}>
                                {item.value}
                              </p>
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                {item.label}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="mt-5 flex flex-wrap gap-2.5 border-t border-slate-100 pt-4">
                        <Link
                          to={`/hospital/requests/${request.id}/donors`}
                          className="btn-primary flex-1 sm:flex-none"
                        >
                          <Search className="h-4 w-4" aria-hidden="true" />
                          Find donors
                        </Link>
                        <Link
                          to={`/hospital/requests/${request.id}`}
                          className="btn-outline flex-1 sm:flex-none"
                        >
                          Track status
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </FadeInSection>
                )
              })}
            </div>
          )}
        </section>

        {/* Donor responses with filters */}
        {allResponses.length > 0 && (
          <section className="mb-10">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="section-title mb-0">Donor responses</h2>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { key: 'all', label: 'All' },
                    { key: 'sent', label: 'Pending' },
                    { key: 'accepted', label: 'Accepted' },
                    { key: 'declined', label: 'Declined' },
                    { key: 'completed', label: 'Completed' },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setResponseFilter(tab.key)}
                      className={`badge border transition ${
                        responseFilter === tab.key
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

            <div className="card divide-y divide-slate-100 overflow-hidden">
              {filteredResponses.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-500">
                  No donor responses match this filter.
                </p>
              ) : (
                filteredResponses.map((response) => (
                  <div
                    key={response.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4 transition hover:bg-surface/60"
                  >
                    <div className="flex items-center gap-3">
                      <BloodBadge group={response.donorBloodGroup} />
                      <div>
                        <p className="text-sm font-bold text-heading">{response.donorName}</p>
                        <p className="text-xs text-slate-500">
                          For {response.requestBloodGroup} · {timeAgo(response.createdAt)}
                        </p>
                        {response.message && (
                          <p className="mt-1 text-xs italic text-slate-500">“{response.message}”</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <StatusBadge status={response.status} />
                      {response.status === 'accepted' && (
                        <span className="text-xs font-semibold text-success">
                          Awaiting donation
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* Previous requests */}
        <section>
          <h2 className="section-title mb-3">Previous requests</h2>
          {previous.length === 0 ? (
            <EmptyState
              icon={History}
              title="No past requests"
              message="Completed, expired, and cancelled requests will appear here."
            />
          ) : (
            <div className="card divide-y divide-slate-100 overflow-hidden">
              {previous.map((request) => (
                <div
                  key={request.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4 transition hover:bg-surface/60"
                >
                  <div className="flex items-center gap-3">
                    <BloodBadge group={request.bloodGroup} />
                    <div>
                      <p className="text-sm font-bold text-heading">
                        {request.units} unit{request.units > 1 ? 's' : ''} · {request.city}
                      </p>
                      <p className="text-xs text-slate-500">Posted {timeAgo(request.createdAt)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={request.status} />
                    <Link to={`/hospital/requests/${request.id}`} className="link text-sm">
                      View
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </PageTransition>
  )
}
