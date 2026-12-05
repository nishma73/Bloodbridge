import { CheckCircle2, Clock, Droplet, Zap } from 'lucide-react'
import { STATUS_META, urgencyMeta } from '../lib/constants'

export function BloodBadge({ group, className = '' }) {
  return (
    <span
      className={`badge border-primary/20 bg-softpink font-display font-bold text-primary ${className}`}
    >
      <Droplet className="h-3 w-3 fill-primary/80 text-primary" aria-hidden="true" />
      {group || '—'}
    </span>
  )
}

export function UrgencyBadge({ level = 'normal' }) {
  const meta = urgencyMeta(level)
  const isCritical = level === 'critical' || level === 'high'
  return (
    <span className={`badge ${meta.className}`}>
      {isCritical && <Zap className="h-3 w-3 fill-current" aria-hidden="true" />}
      {meta.label} urgency
    </span>
  )
}

export function StatusBadge({ status = 'pending' }) {
  const meta = STATUS_META[status] || STATUS_META.pending
  return <span className={`badge ${meta.className}`}>{meta.label}</span>
}

export function VerifiedBadge({ verified }) {
  if (verified) {
    return (
      <span className="badge border-emerald-200 bg-emerald-50 text-success">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Verified
      </span>
    )
  }
  return (
    <span className="badge border-amber-200 bg-amber-50 text-amber-800">
      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
      Pending verification
    </span>
  )
}

export function AvailabilityBadge({ available }) {
  return available ? (
    <span className="badge border-emerald-200 bg-emerald-50 text-success">
      <span className="relative flex h-2 w-2" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
      </span>
      Available
    </span>
  ) : (
    <span className="badge border-slate-200 bg-slate-100 text-slate-600">
      <span className="h-2 w-2 rounded-full bg-slate-400" aria-hidden="true" />
      Unavailable
    </span>
  )
}
