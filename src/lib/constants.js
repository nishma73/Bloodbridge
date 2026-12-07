// Shared UI constants and small formatting helpers.

export const URGENCY_LEVELS = ['critical', 'urgent', 'normal']

export const URGENCY_META = {
  critical: { label: 'Critical', className: 'bg-primary/10 text-primary-dark border-primary/30', rank: 3 },
  urgent: { label: 'Urgent', className: 'bg-amber-100 text-amber-800 border-amber-200', rank: 2 },
  normal: { label: 'Normal', className: 'bg-slate-100 text-slate-700 border-slate-200', rank: 1 },
  // Legacy aliases — records created before the vocabulary change (and the old
  // backend) use low/medium/high. Rendering them must never crash the app.
  high: { label: 'High', className: 'bg-primary/10 text-primary-dark border-primary/30', rank: 3 },
  medium: { label: 'Medium', className: 'bg-amber-100 text-amber-800 border-amber-200', rank: 2 },
  low: { label: 'Low', className: 'bg-slate-100 text-slate-700 border-slate-200', rank: 1 },
}

/**
 * Always-safe lookup: known values return their meta, unknown values degrade
 * to a neutral badge showing the raw level instead of throwing.
 */
export function urgencyMeta(level) {
  if (URGENCY_META[level]) return URGENCY_META[level]
  return {
    label: level ? String(level) : 'Unknown',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
    rank: 0,
  }
}

export const REQUEST_STATUSES = [
  'pending',
  'sent',
  'accepted',
  'declined',
  'completed',
  'fulfilled',
  'cancelled',
  'expired',
]

export const STATUS_META = {
  pending:   { label: 'Pending',   className: 'bg-slate-100 text-slate-700 border-slate-200' },
  sent:      { label: 'Sent',      className: 'bg-sky-100 text-sky-800 border-sky-200' },
  accepted:  { label: 'Accepted',  className: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  declined:  { label: 'Declined',  className: 'bg-rose-100 text-rose-800 border-rose-200' },
  completed: { label: 'Completed', className: 'bg-violet-100 text-violet-800 border-violet-200' },
  fulfilled: { label: 'Fulfilled', className: 'bg-teal-100 text-teal-800 border-teal-200' },
  cancelled: { label: 'Cancelled', className: 'bg-slate-200 text-slate-600 border-slate-300' },
  expired:   { label: 'Expired',   className: 'bg-amber-100 text-amber-900 border-amber-300' },
}

export const HISTORY_ACTION_META = {
  REQUEST_CREATED:   { label: 'Request Created',   tone: 'bg-sky-100 text-sky-800 border-sky-200' },
  DONOR_MATCHED:     { label: 'Donors Matched',    tone: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  DONOR_APPLIED:     { label: 'Donor Applied',     tone: 'bg-teal-100 text-teal-800 border-teal-200' },
  DONOR_ACCEPTED:    { label: 'Donor Accepted',    tone: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  DONOR_DECLINED:    { label: 'Donor Declined',    tone: 'bg-rose-100 text-rose-800 border-rose-200' },
  REQUEST_COMPLETED: { label: 'Completed',         tone: 'bg-violet-100 text-violet-800 border-violet-200' },
  REQUEST_CANCELLED: { label: 'Cancelled',         tone: 'bg-slate-200 text-slate-700 border-slate-300' },
  REQUEST_EXPIRED:   { label: 'Expired (UTC)',     tone: 'bg-amber-100 text-amber-900 border-amber-300' },
  REQUEST_UPDATED:   { label: 'Updated',           tone: 'bg-slate-100 text-slate-700 border-slate-200' },
}

export const RESPONSE_STATUSES = ['sent', 'accepted', 'declined', 'completed']

export const ROLES = { DONOR: 'donor', HOSPITAL: 'hospital' }

/** Relative time like "3h ago", falling back to a short date. */
export function timeAgo(iso) {
  if (!iso) return '—'
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return '—'
  const diff = Date.now() - then
  const min = Math.round(diff / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min}m ago`
  const hrs = Math.round(min / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.round(hrs / 24)
  if (days < 7) return `${days}d ago`
  return new Date(iso).toLocaleDateString()
}

export function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString()
}

export function formatDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
}
