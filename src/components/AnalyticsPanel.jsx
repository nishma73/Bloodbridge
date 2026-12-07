import { useCallback, useEffect, useState } from 'react'
import {
  Activity,
  BarChart3,
  Building2,
  CalendarRange,
  CheckCircle2,
  Clock,
  Droplet,
  Hourglass,
  RefreshCw,
  Timer,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react'
import { service } from '../services'
import { Alert, EmptyState, Stat } from './ui'

const PRESETS = [
  { id: 'all', label: 'All time', days: null },
  { id: '7d', label: 'Last 7 days', days: 7 },
  { id: '30d', label: 'Last 30 days', days: 30 },
  { id: '180d', label: 'Last 6 months', days: 180 },
]

function toInputDate(date) {
  return date.toISOString().slice(0, 10)
}

function formatDurationMinutes(minutes) {
  if (minutes === null || minutes === undefined || Number.isNaN(Number(minutes))) {
    return 'N/A'
  }
  const m = Number(minutes)
  if (m < 1) return '< 1 min'
  if (m < 60) return `${Math.round(m)} min`
  const hrs = Math.floor(m / 60)
  const remMins = Math.round(m % 60)
  if (hrs < 24) return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`
  const days = Math.floor(hrs / 24)
  const remHrs = hrs % 24
  return remHrs > 0 ? `${days}d ${remHrs}h` : `${days}d`
}

function formatMonthLabel(ym) {
  if (!ym || !ym.includes('-')) return ym || '—'
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1, 1))
  return d.toLocaleDateString(undefined, { month: 'short', year: '2-digit', timeZone: 'UTC' })
}

export default function AnalyticsPanel() {
  const [preset, setPreset] = useState('all')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchAnalytics = useCallback(async (start = startDate, end = endDate) => {
    setLoading(true)
    setError('')
    try {
      const data = await service.admin.getAnalytics({ startDate: start, endDate: end })
      setAnalytics(data)
    } catch (err) {
      setError(err.message || 'Could not load historical analytics.')
    } finally {
      setLoading(false)
    }
  }, [startDate, endDate])

  useEffect(() => {
    fetchAnalytics('', '')
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const applyPreset = (presetId) => {
    setPreset(presetId)
    const found = PRESETS.find((p) => p.id === presetId)
    if (!found || !found.days) {
      setStartDate('')
      setEndDate('')
      fetchAnalytics('', '')
      return
    }
    const end = new Date()
    const start = new Date(end.getTime() - found.days * 24 * 60 * 60 * 1000)
    const startStr = toInputDate(start)
    const endStr = toInputDate(end)
    setStartDate(startStr)
    setEndDate(endStr)
    fetchAnalytics(startStr, endStr)
  }

  const applyCustomRange = (event) => {
    event.preventDefault()
    setPreset('custom')
    fetchAnalytics(startDate, endDate)
  }

  const summary = analytics?.summary || {}
  const acceptance = analytics?.donorAcceptanceRate || {}
  const firstResponse = analytics?.averageFirstResponse || {}
  const demand = analytics?.bloodGroupDemand || []
  const trends = analytics?.monthlyTrends || []

  const maxDemandRequests = Math.max(1, ...demand.map((d) => d.requests || 0))
  const maxTrendTotal = Math.max(1, ...trends.map((t) => t.total || 0))

  const acceptanceDisplay =
    acceptance.decidedPercent !== null && acceptance.decidedPercent !== undefined
      ? `${acceptance.decidedPercent}%`
      : acceptance.overallPercent !== null && acceptance.overallPercent !== undefined
        ? `${acceptance.overallPercent}%`
        : 'N/A'

  const responseTimeDisplay = formatDurationMinutes(firstResponse.averageMinutes)

  return (
    <div className="space-y-6">
      {/* Date Range Controls */}
      <div className="card p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-heading">
              <CalendarRange className="h-4 w-4 text-primary" aria-hidden="true" />
              Historical Analytics & Trends
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Live MongoDB aggregations across donor responses, request outcomes, and monthly demand.
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className={`badge border transition ${
                    preset === p.id
                      ? 'border-primary bg-softpink text-primary'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-surface'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={applyCustomRange} className="flex flex-wrap items-end gap-2.5">
            <div>
              <label htmlFor="analytics-start" className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                From
              </label>
              <input
                id="analytics-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="input-field py-1.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="analytics-end" className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                To
              </label>
              <input
                id="analytics-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="input-field py-1.5 text-xs"
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary py-2 text-xs">
              Apply filter
            </button>
            <button
              type="button"
              onClick={() => applyPreset('all')}
              disabled={loading}
              className="btn-outline py-2 text-xs"
              aria-label="Reset date filter"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Reset
            </button>
          </form>
        </div>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {loading && !analytics ? (
        <div className="card p-10 text-center text-sm text-slate-500">
          Loading historical analytics…
        </div>
      ) : (
        <>
          {/* Core Metrics Grid */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <Stat
              label="Registered Donors"
              value={summary.totalDonors ?? 0}
              tone="success"
              icon={Users}
            />
            <Stat
              label="Registered Hospitals"
              value={summary.totalHospitals ?? 0}
              icon={Building2}
            />
            <Stat
              label="Total Requests"
              value={summary.totalRequests ?? 0}
              icon={Droplet}
            />
            <Stat
              label="Active Requests"
              value={summary.activeRequests ?? 0}
              tone={(summary.activeRequests ?? 0) > 0 ? 'danger' : 'default'}
              icon={Activity}
            />
            <Stat
              label="Completed"
              value={summary.completedRequests ?? 0}
              tone="success"
              icon={CheckCircle2}
            />
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat
              label="Expired Requests"
              value={summary.expiredRequests ?? 0}
              icon={Hourglass}
            />
            <Stat
              label="Cancelled Requests"
              value={summary.cancelledRequests ?? 0}
              icon={XCircle}
            />
            <div className="card flex items-start justify-between gap-3 p-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Donor Acceptance Rate
                </p>
                <p className="mt-2 font-display text-3xl font-extrabold tracking-tight text-heading">
                  {acceptanceDisplay}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {acceptance.totalResponses > 0
                    ? `${acceptance.acceptedOrCompleted} accepted / ${acceptance.totalResponses} sent (${acceptance.declined} declined)`
                    : 'No donor responses recorded in range'}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-success">
                <TrendingUp className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>

            <div className="card flex items-start justify-between gap-3 p-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Avg. First Response
                </p>
                <p className="mt-2 font-display text-3xl font-extrabold tracking-tight text-heading">
                  {responseTimeDisplay}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {firstResponse.sampleCount > 0
                    ? `Across ${firstResponse.sampleCount} request(s) with timestamps`
                    : firstResponse.note || 'Awaiting donor response timestamps'}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-softpink text-primary">
                <Timer className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
          </div>

          {/* Responsive Charts Row */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Blood Group Demand Distribution */}
            <div className="card p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold text-heading">
                    <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
                    Blood Group Demand Distribution
                  </h3>
                  <p className="text-xs text-slate-500">
                    Requests & total units requested per blood group
                  </p>
                </div>
                <span className="badge border-primary/20 bg-softpink text-primary">
                  {summary.totalUnitsRequested ?? 0} unit(s)
                </span>
              </div>

              {(summary.totalRequests ?? 0) === 0 ? (
                <EmptyState
                  icon={Droplet}
                  title="No blood demand data"
                  message="No blood requests were created in the selected date range."
                />
              ) : (
                <div className="space-y-3">
                  {demand.map((row) => {
                    const widthPct = Math.round((row.requests / maxDemandRequests) * 100)
                    return (
                      <div key={row.bloodGroup} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-display font-bold text-heading">
                            {row.bloodGroup}
                          </span>
                          <span className="text-slate-500">
                            <strong className="text-heading">{row.requests}</strong> req
                            {row.requests === 1 ? '' : 's'} · {row.units} unit
                            {row.units === 1 ? '' : 's'}
                          </span>
                        </div>
                        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-primary to-coral transition-all duration-500"
                            style={{ width: `${row.requests > 0 ? Math.max(widthPct, 6) : 0}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Monthly Request Trends (Responsive SVG Chart) */}
            <div className="card p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold text-heading">
                    <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
                    Monthly Request Trends
                  </h3>
                  <p className="text-xs text-slate-500">
                    Total, completed, expired, and cancelled requests by UTC month
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-[11px] font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-primary" /> Total
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-success" /> Completed
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Expired
                  </span>
                </div>
              </div>

              {trends.length === 0 ? (
                <EmptyState
                  icon={TrendingUp}
                  title="No monthly trend data"
                  message="No blood requests exist for the selected timeframe yet."
                />
              ) : (
                <div className="space-y-4">
                  <div className="w-full overflow-x-auto">
                    <svg
                      viewBox={`0 0 ${Math.max(320, trends.length * 86)} 190`}
                      className="h-48 w-full min-w-[280px]"
                      role="img"
                      aria-label="Monthly blood request trends bar chart"
                    >
                      {[0, 0.5, 1].map((frac) => {
                        const y = 148 - frac * 118
                        return (
                          <g key={frac}>
                            <line
                              x1="28"
                              x2={Math.max(300, trends.length * 86 - 10)}
                              y1={y}
                              y2={y}
                              stroke="#E2E8F0"
                              strokeDasharray="3 3"
                            />
                            <text
                              x="4"
                              y={y + 3}
                              fontSize="10"
                              fill="#94A3B8"
                            >
                              {Math.round(frac * maxTrendTotal)}
                            </text>
                          </g>
                        )
                      })}

                      {trends.map((item, idx) => {
                        const xBase = 42 + idx * 82
                        const totalH = (item.total / maxTrendTotal) * 118
                        const compH = (item.completed / maxTrendTotal) * 118
                        const expH = (item.expired / maxTrendTotal) * 118
                        return (
                          <g key={item.month}>
                            <rect
                              x={xBase}
                              y={148 - totalH}
                              width="16"
                              height={Math.max(totalH, item.total > 0 ? 3 : 0)}
                              rx="4"
                              fill="#A61E32"
                            >
                              <title>{`${item.month}: ${item.total} total`}</title>
                            </rect>
                            <rect
                              x={xBase + 20}
                              y={148 - compH}
                              width="16"
                              height={Math.max(compH, item.completed > 0 ? 3 : 0)}
                              rx="4"
                              fill="#2E9B65"
                            >
                              <title>{`${item.month}: ${item.completed} completed`}</title>
                            </rect>
                            <rect
                              x={xBase + 40}
                              y={148 - expH}
                              width="16"
                              height={Math.max(expH, item.expired > 0 ? 3 : 0)}
                              rx="4"
                              fill="#F59E0B"
                            >
                              <title>{`${item.month}: ${item.expired} expired`}</title>
                            </rect>
                            <text
                              x={xBase + 28}
                              y="168"
                              textAnchor="middle"
                              fontSize="11"
                              fontWeight="600"
                              fill="#475569"
                            >
                              {formatMonthLabel(item.month)}
                            </text>
                          </g>
                        )
                      })}
                    </svg>
                  </div>

                  {/* Clean tabular breakdown for exact figures */}
                  <div className="overflow-x-auto rounded-xl border border-slate-100">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-surface font-bold uppercase text-slate-500">
                        <tr>
                          <th className="px-3 py-2">Month</th>
                          <th className="px-3 py-2">Total</th>
                          <th className="px-3 py-2">Active</th>
                          <th className="px-3 py-2">Completed</th>
                          <th className="px-3 py-2">Expired</th>
                          <th className="px-3 py-2">Cancelled</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {trends.map((row) => (
                          <tr key={row.month}>
                            <td className="px-3 py-2 font-semibold text-heading">
                              {formatMonthLabel(row.month)}
                            </td>
                            <td className="px-3 py-2 font-bold text-heading">{row.total}</td>
                            <td className="px-3 py-2 text-sky-700">{row.active}</td>
                            <td className="px-3 py-2 font-semibold text-success">{row.completed}</td>
                            <td className="px-3 py-2 text-amber-700">{row.expired}</td>
                            <td className="px-3 py-2 text-slate-500">{row.cancelled}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
