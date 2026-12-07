import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Droplet,
  History,
  Inbox,
  MapPin,
  Phone,
  Search,
  Send,
  Shield,
  UserCheck,
  XCircle,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { service } from '../services'
import { formatDateTime, HISTORY_ACTION_META, timeAgo } from '../lib/constants'
import { BloodBadge, StatusBadge, UrgencyBadge } from '../components/Badges'
import { Alert, EmptyState, Modal, PageHeader, TextAreaField } from '../components/ui'
import { AnimatedCounter, DashboardSkeleton, PageTransition } from '../components/MotionPrimitives'

const FLOW = ['pending', 'sent', 'accepted', 'completed']
const FLOW_LABELS = {
  pending: 'Request Created',
  sent: 'Requests Sent to Donors',
  accepted: 'Donor Accepted',
  completed: 'Donation Completed',
}
const FLOW_ICONS = {
  pending: ClipboardCheck,
  sent: Send,
  accepted: UserCheck,
  completed: CheckCircle2,
}

export default function RequestStatus() {
  const { id } = useParams()
  const { user } = useAuth()
  const toast = useToast()
  const reduced = useReducedMotion()

  const [request, setRequest] = useState(null)
  const [responses, setResponses] = useState([])
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [cancelConfirm, setCancelConfirm] = useState(false)
  const [cancelReason, setCancelReason] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [req, res, hist] = await Promise.all([
        service.requests.get(id),
        service.responses.listForRequest(id),
        service.requests.getHistory(id).catch(() => []),
      ])
      setRequest(req)
      setResponses(res)
      setHistory(Array.isArray(hist) ? hist : [])
    } catch (err) {
      toast.error(err.message || 'Could not load the request.')
    } finally {
      setLoading(false)
    }
  }, [id, toast])

  useEffect(() => {
    load()
  }, [load])

  const currentStep = useMemo(() => {
    if (!request) return 0
    if (request.status === 'cancelled' || request.status === 'expired' || request.status === 'declined') {
      return request.status === 'declined' ? 2 : 0
    }
    if (request.status === 'fulfilled') return FLOW.length - 1
    const index = FLOW.indexOf(request.status)
    return index === -1 ? 0 : index
  }, [request])

  const summary = useMemo(
    () => ({
      total: responses.length,
      awaiting: responses.filter((r) => r.status === 'sent').length,
      accepted: responses.filter((r) => r.status === 'accepted').length,
      declined: responses.filter((r) => r.status === 'declined').length,
      completed: responses.filter((r) => r.status === 'completed').length,
    }),
    [responses],
  )

  const markCompleted = async (response) => {
    setBusy(true)
    try {
      await service.responses.markCompleted(response.id)
      toast.success('Donation marked as completed. Thank you!')
      await load()
    } catch (err) {
      toast.error(err.message || 'Could not update the donation.')
    } finally {
      setBusy(false)
    }
  }

  const cancelRequest = async () => {
    setBusy(true)
    try {
      await service.requests.update(request.id, {
        status: 'cancelled',
        reason: cancelReason.trim() || 'Cancelled by hospital staff.',
      })
      toast.info('Request cancelled.')
      setCancelConfirm(false)
      setCancelReason('')
      await load()
    } catch (err) {
      toast.error(err.message || 'Could not cancel the request.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <DashboardSkeleton cards={4} />

  if (!request) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          icon={Search}
          title="Request not found"
          message="This blood request may have been removed."
          action={
            <Link to={user?.role === 'admin' ? '/admin' : '/hospital'} className="btn-primary">
              Back to dashboard
            </Link>
          }
        />
      </div>
    )
  }

  const terminal = ['completed', 'fulfilled', 'cancelled', 'expired'].includes(request.status)
  const progressPercent =
    request.status === 'cancelled' || request.status === 'expired'
      ? 0
      : Math.round((currentStep / (FLOW.length - 1)) * 100)
  const backPath = user?.role === 'admin' ? '/admin' : '/hospital'

  return (
    <PageTransition>
      <div className="mx-auto max-w-5xl px-4 py-8">
        <PageHeader
          title="Request tracking"
          subtitle={`Tracking a ${request.bloodGroup} request for ${request.units} unit(s).`}
          actions={
            <>
              <Link to={backPath} className="btn-outline">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </Link>
              {!terminal && (
                <Link to={`/hospital/requests/${request.id}/donors`} className="btn-primary">
                  <Search className="h-4 w-4" aria-hidden="true" />
                  Find more donors
                </Link>
              )}
            </>
          }
        />

        {/* Summary card */}
        <div className="card mb-6 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <BloodBadge group={request.bloodGroup} className="px-3 py-1 text-sm" />
              <UrgencyBadge level={request.urgency} />
              <StatusBadge status={request.status} />
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Posted {timeAgo(request.createdAt)}
            </span>
          </div>

          <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-4">
            {[
              { icon: Droplet, label: 'Units needed', value: request.units },
              { icon: MapPin, label: 'Location', value: request.city || '—' },
              { icon: Search, label: 'Search radius', value: `${request.radiusKm || '—'} km` },
              {
                icon: Calendar,
                label: 'Needed by',
                value: request.requiredBy ? formatDateTime(request.requiredBy) : '—',
              },
            ].map((item) => {
              const IconComp = item.icon
              return (
                <div key={item.label}>
                  <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <IconComp className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    {item.label}
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-heading">{item.value}</dd>
                </div>
              )
            })}
          </dl>

          {request.notes && (
            <p className="mt-4 rounded-xl border border-primary/10 bg-softpink/60 px-4 py-3 text-sm text-heading">
              {request.notes}
            </p>
          )}
        </div>

        {/* Animated Progress Timeline */}
        <div className="card mb-6 p-6">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="section-title">Progress timeline</h2>
            <span className="text-xs font-bold text-primary">{progressPercent}% complete</span>
          </div>

          <div className="relative">
            <div
              className="pointer-events-none absolute left-8 right-8 top-5 hidden h-1 rounded-full bg-slate-100 sm:block"
              aria-hidden="true"
            >
              <motion.div
                initial={reduced ? false : { width: 0 }}
                animate={{ width: `${progressPercent}%` }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full bg-gradient-to-r from-primary via-coral to-success"
              />
            </div>

            <ol className="relative grid gap-5 sm:grid-cols-4">
              {FLOW.map((step, index) => {
                const isHalted = request.status === 'cancelled' || request.status === 'expired'
                const done = index <= currentStep && !isHalted
                const active = index === currentStep && !isHalted
                const IconComp = FLOW_ICONS[step]
                const isCompletedStep = step === 'completed' && done

                return (
                  <li key={step} className="flex items-center gap-3.5 sm:flex-col sm:items-center sm:text-center">
                    <motion.span
                      initial={reduced ? false : { scale: 0.85, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.3, delay: index * 0.08 }}
                      className={`relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold transition-all ${
                        isCompletedStep
                          ? 'border-success bg-success text-white shadow-sm'
                          : done
                            ? 'border-primary bg-primary text-white shadow-glow'
                            : 'border-slate-200 bg-white text-slate-400'
                      }`}
                    >
                      {done && index < currentStep ? (
                        <Check className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
                      ) : (
                        <IconComp className="h-4 w-4" aria-hidden="true" />
                      )}
                      {active && !isCompletedStep && !reduced && (
                        <span className="absolute inset-0 animate-ping rounded-full bg-primary/30" />
                      )}
                    </motion.span>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Step {index + 1}
                      </p>
                      <p
                        className={`text-sm ${
                          active
                            ? 'font-bold text-primary'
                            : done
                              ? 'font-semibold text-heading'
                              : 'text-slate-400'
                        }`}
                      >
                        {FLOW_LABELS[step]}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>

          {request.status === 'cancelled' && (
            <Alert tone="error" className="mt-5">
              This request was cancelled.
            </Alert>
          )}
          {request.status === 'expired' && (
            <Alert tone="warning" className="mt-5">
              This request automatically expired after passing its required-by deadline
              {request.expiredAt ? ` (${formatDateTime(request.expiredAt)})` : ''}. Donors can no
              longer accept, decline, or match to it, and the record is preserved for history &
              reporting.
            </Alert>
          )}
          {request.status === 'declined' && (
            <Alert tone="warning" className="mt-5">
              All contacted donors declined this request. Try widening the radius or contacting more
              donors.
            </Alert>
          )}
        </div>

        {/* Colour-coded Response Counts */}
        <div className="mb-6 grid grid-cols-2 gap-3.5 sm:grid-cols-5">
          {[
            {
              label: 'Sent',
              value: summary.total,
              tone: 'border-slate-200 bg-white text-heading',
              badge: 'text-slate-500',
            },
            {
              label: 'Awaiting',
              value: summary.awaiting,
              tone: 'border-amber-200/80 bg-amber-50/70 text-amber-800',
              badge: 'text-amber-700',
            },
            {
              label: 'Accepted',
              value: summary.accepted,
              tone: 'border-emerald-200/80 bg-emerald-50/70 text-success',
              badge: 'text-success',
            },
            {
              label: 'Declined',
              value: summary.declined,
              tone: 'border-rose-200/80 bg-rose-50/70 text-rose-700',
              badge: 'text-rose-600',
            },
            {
              label: 'Completed',
              value: summary.completed,
              tone: 'border-primary/20 bg-softpink/80 text-primary',
              badge: 'text-primary',
            },
          ].map((item) => (
            <div key={item.label} className={`rounded-2xl border p-4 text-center shadow-card ${item.tone}`}>
              <p className="font-display text-2xl font-extrabold">
                <AnimatedCounter value={item.value} />
              </p>
              <p className={`mt-1 text-[11px] font-bold uppercase tracking-wider ${item.badge}`}>
                {item.label}
              </p>
            </div>
          ))}
        </div>

        {/* Donor responses */}
        <section>
          <h2 className="section-title mb-3">Donor responses</h2>
          {responses.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title="No donors contacted yet"
              message="Find compatible donors and send them a donation request."
              action={
                !terminal ? (
                  <Link to={`/hospital/requests/${request.id}/donors`} className="btn-primary">
                    <Search className="h-4 w-4" aria-hidden="true" />
                    Find donors
                  </Link>
                ) : null
              }
            />
          ) : (
            <div className="card divide-y divide-slate-100 overflow-hidden">
              {responses.map((response) => (
                <div
                  key={response.id}
                  className="flex flex-col gap-3 p-4 transition hover:bg-surface/60 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <BloodBadge group={response.donorBloodGroup} />
                    <div>
                      <p className="text-sm font-bold text-heading">{response.donorName}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                        <Phone className="h-3 w-3 text-slate-400" aria-hidden="true" />
                        {response.donorPhone || 'No phone'} · sent {timeAgo(response.createdAt)}
                      </p>
                      {response.message && (
                        <p className="mt-1.5 rounded-lg bg-surface px-2.5 py-1 text-xs italic text-slate-600">
                          “{response.message}”
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={response.status} />
                    {response.status === 'accepted' && !terminal && (
                      <button
                        type="button"
                        className="btn-success text-xs"
                        onClick={() => markCompleted(response)}
                        disabled={busy}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Mark completed
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Chronological Immutable Audit History Timeline */}
        <section className="mt-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="section-title mb-0 flex items-center gap-2">
              <History className="h-5 w-5 text-primary" aria-hidden="true" />
              Status & Audit History
            </h2>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
              <Shield className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Immutable chronological log
            </span>
          </div>

          <div className="card p-5 sm:p-6">
            {history.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500">
                No audit history entries recorded for this request yet.
              </p>
            ) : (
              <ol className="relative space-y-5 border-l-2 border-slate-200 pl-6">
                {history.map((entry) => {
                  const actionMeta = HISTORY_ACTION_META[entry.action] || {
                    label: entry.action,
                    tone: 'bg-slate-100 text-slate-700 border-slate-200',
                  }
                  return (
                    <li key={entry.id} className="relative">
                      <span
                        className="absolute -left-[31px] top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-white bg-primary shadow-sm"
                        aria-hidden="true"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`badge ${actionMeta.tone}`}>{actionMeta.label}</span>
                          <span className="text-xs font-semibold text-slate-500">
                            {entry.previousStatus ? `${entry.previousStatus} → ` : ''}
                            <strong className="text-heading">{entry.newStatus}</strong>
                          </span>
                        </div>
                        <time
                          dateTime={entry.createdAt}
                          className="text-xs font-medium text-slate-400"
                        >
                          {formatDateTime(entry.createdAt)}
                        </time>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500">
                        Performed by <strong className="text-heading">{entry.performedByName}</strong>{' '}
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                          {entry.performedByRole}
                        </span>
                      </p>
                      {entry.reason && (
                        <p className="mt-1.5 rounded-xl bg-surface px-3 py-2 text-xs text-heading">
                          {entry.reason}
                        </p>
                      )}
                    </li>
                  )
                })}
              </ol>
            )}
          </div>
        </section>

        {!terminal && (
          <div className="mt-8 flex justify-end">
            <button
              type="button"
              className="btn-danger"
              onClick={() => setCancelConfirm(true)}
              disabled={busy}
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              Cancel request
            </button>
          </div>
        )}

        <Modal
          open={cancelConfirm}
          onClose={() => setCancelConfirm(false)}
          title="Cancel this request?"
          footer={
            <>
              <button type="button" className="btn-ghost" onClick={() => setCancelConfirm(false)}>
                Keep request
              </button>
              <button type="button" className="btn-danger" onClick={cancelRequest} disabled={busy}>
                {busy ? 'Cancelling…' : 'Yes, cancel'}
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            This will stop new donors from being contacted and remove this request from active
            matching. This cannot be undone.
          </p>
          <div className="mt-4">
            <TextAreaField
              id="cancelReason"
              label="Cancellation reason (recorded in audit log)"
              placeholder="e.g. Requirement fulfilled internally / patient transferred"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            />
          </div>
        </Modal>
      </div>
    </PageTransition>
  )
}
