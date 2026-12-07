import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  Award,
  BarChart3,
  Building2,
  Clock,
  Droplet,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { service } from '../services'
import { useToast } from '../context/ToastContext'
import { timeAgo, formatDate } from '../lib/constants'
import {
  AvailabilityBadge,
  BloodBadge,
  StatusBadge,
  UrgencyBadge,
  VerifiedBadge,
} from '../components/Badges'
import { Alert, Modal, PageHeader, Stat, TextField } from '../components/ui'
import { DashboardSkeleton, PageTransition } from '../components/MotionPrimitives'
import AnalyticsPanel from '../components/AnalyticsPanel'

export default function AdminDashboard() {
  const toast = useToast()

  const [activeTab, setActiveTab] = useState('hospitals')
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState(null)
  const [hospitals, setHospitals] = useState([])
  const [donors, setDonors] = useState([])
  const [requests, setRequests] = useState([])
  const [actionBusyId, setActionBusyId] = useState(null)

  const [verifyTarget, setVerifyTarget] = useState(null)
  const [verifyNotes, setVerifyNotes] = useState('')

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [statsData, hospList, donorList, reqList] = await Promise.all([
        service.admin.getStats(),
        service.admin.listHospitals(),
        service.admin.listDonors(),
        service.admin.listRequests(),
      ])

      setStats(statsData)
      setHospitals(hospList)
      setDonors(donorList)
      setRequests(reqList)
    } catch (err) {
      toast.error(err.message || 'Failed to load administrative data.')
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const handleVerify = async (hospitalId, status, notes = '') => {
    setActionBusyId(hospitalId)
    try {
      await service.admin.verifyHospital(hospitalId, status, notes)
      toast.success(status ? 'Hospital verified successfully.' : 'Hospital verification revoked.')
      setVerifyTarget(null)
      setVerifyNotes('')
      await loadAll()
    } catch (err) {
      toast.error(err.message || 'Could not update verification status.')
    } finally {
      setActionBusyId(null)
    }
  }

  const toggleUserActive = async (userId, currentActive) => {
    setActionBusyId(userId)
    try {
      await service.admin.updateUserStatus(userId, { isActive: !currentActive })
      toast.success(!currentActive ? 'Account reactivated.' : 'Account suspended.')
      await loadAll()
    } catch (err) {
      toast.error(err.message || 'Could not update account status.')
    } finally {
      setActionBusyId(null)
    }
  }

  const toggleUserReported = async (userId, currentReported) => {
    setActionBusyId(userId)
    try {
      await service.admin.updateUserStatus(userId, { isReported: !currentReported })
      toast.info(!currentReported ? 'Account marked as reported.' : 'Report flag cleared.')
      await loadAll()
    } catch (err) {
      toast.error(err.message || 'Could not update reported status.')
    } finally {
      setActionBusyId(null)
    }
  }

  const pendingHospitals = useMemo(
    () => hospitals.filter((h) => !h.verified),
    [hospitals],
  )

  if (loading) return <DashboardSkeleton cards={6} />

  return (
    <PageTransition>
      <div className="mx-auto max-w-6xl px-4 py-8">
        <PageHeader
          title="Platform Administration"
          subtitle="Manage donors, verify hospitals, review blood requests, and monitor network health."
          actions={
            <button type="button" onClick={loadAll} className="btn-outline">
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh Data
            </button>
          }
        />

        {/* Top Level Stats */}
        {stats && (
          <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <Stat label="Total Users" value={stats.totalUsers || 0} icon={Users} />
            <Stat label="Donors" value={stats.totalDonors || 0} tone="success" icon={Droplet} />
            <Stat label="Hospitals" value={stats.totalHospitals || 0} icon={Building2} />
            <Stat
              label="Pending"
              value={stats.pendingHospitals ?? pendingHospitals.length}
              tone={(stats.pendingHospitals ?? pendingHospitals.length) > 0 ? 'danger' : 'default'}
              icon={Clock}
            />
            <Stat
              label="Active Requests"
              value={stats.activeRequests || 0}
              tone="danger"
              icon={Activity}
            />
            <Stat
              label="Completed"
              value={stats.completedRequests || 0}
              tone="success"
              icon={Award}
            />
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {[
            {
              id: 'hospitals',
              label: `Hospitals (${hospitals.length})`,
              badge: pendingHospitals.length,
              icon: Building2,
            },
            { id: 'donors', label: `Donors (${donors.length})`, icon: Users },
            { id: 'requests', label: `Blood Requests (${requests.length})`, icon: Activity },
            {
              id: 'moderation',
              label: `Moderation (${stats?.reportedUsers || 0} reported)`,
              icon: ShieldAlert,
            },
            {
              id: 'analytics',
              label: 'Analytics',
              icon: BarChart3,
            },
          ].map((tab) => {
            const IconComp = tab.icon
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                  active
                    ? 'bg-primary text-white shadow-sm'
                    : 'bg-white text-heading hover:bg-softpink/60 hover:text-primary'
                }`}
              >
                <IconComp className="h-4 w-4" aria-hidden="true" />
                {tab.label}
                {tab.badge > 0 && (
                  <span className="rounded-full bg-coral px-1.5 py-0.5 text-[11px] font-bold text-white">
                    {tab.badge}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* TAB 1: HOSPITALS & VERIFICATION */}
        {activeTab === 'hospitals' && (
          <div className="space-y-4">
            {pendingHospitals.length > 0 && (
              <Alert tone="warning" className="mb-4">
                <strong>Action required:</strong> {pendingHospitals.length} hospital(s) are awaiting
                verification before they can post requests.
              </Alert>
            )}

            <div className="card overflow-hidden">
              <div className="border-b border-slate-100 p-5">
                <h2 className="text-base font-bold text-heading">
                  Registered Hospitals & Blood Banks
                </h2>
                <p className="text-xs text-slate-500">
                  Verify hospital licenses and manage medical privileges.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-100 bg-surface text-xs font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3.5">Hospital / Facility</th>
                      <th className="px-4 py-3.5">Reg. Number</th>
                      <th className="px-4 py-3.5">Contact Person</th>
                      <th className="px-4 py-3.5">City</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {hospitals.map((hosp) => (
                      <tr key={hosp.id || hosp._id} className="transition hover:bg-surface/60">
                        <td className="px-4 py-3.5">
                          <div className="font-bold text-heading">{hosp.hospitalName}</div>
                          <div className="text-xs text-slate-400">
                            {hosp.email} · {hosp.phone}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                          {hosp.registrationNumber || 'N/A'}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">{hosp.contactPerson}</td>
                        <td className="px-4 py-3.5 text-slate-600">{hosp.city}</td>
                        <td className="px-4 py-3.5">
                          <VerifiedBadge verified={hosp.verified} />
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {hosp.verified ? (
                            <button
                              type="button"
                              onClick={() => handleVerify(hosp.id || hosp._id, false)}
                              disabled={actionBusyId === (hosp.id || hosp._id)}
                              className="btn-ghost text-xs text-rose-600 hover:bg-rose-50"
                            >
                              Revoke Verification
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setVerifyTarget(hosp)
                                setVerifyNotes('')
                              }}
                              className="btn-primary py-1.5 text-xs"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              Approve Verification
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DONOR DIRECTORY */}
        {activeTab === 'donors' && (
          <div className="card overflow-hidden">
            <div className="border-b border-slate-100 p-5">
              <h2 className="text-base font-bold text-heading">Registered Blood Donors</h2>
              <p className="text-xs text-slate-500">
                Monitor donor eligibility, blood group distribution, and account status.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-surface text-xs font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">Donor Name</th>
                    <th className="px-4 py-3.5">Blood Group</th>
                    <th className="px-4 py-3.5">City / Area</th>
                    <th className="px-4 py-3.5">Age / Gender</th>
                    <th className="px-4 py-3.5">Availability</th>
                    <th className="px-4 py-3.5">Last Donation</th>
                    <th className="px-4 py-3.5 text-right">Account</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {donors.map((donor) => (
                    <tr key={donor.id || donor._id} className="transition hover:bg-surface/60">
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-heading">{donor.name}</div>
                        <div className="text-xs text-slate-400">
                          {donor.email} · {donor.phone}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <BloodBadge group={donor.bloodGroup} />
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{donor.city}</td>
                      <td className="px-4 py-3.5 capitalize text-slate-600">
                        {donor.age || '—'} / {donor.gender || '—'}
                      </td>
                      <td className="px-4 py-3.5">
                        <AvailabilityBadge available={donor.available} />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        {donor.lastDonationDate ? formatDate(donor.lastDonationDate) : 'Never'}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => toggleUserActive(donor.uid, donor.isActive)}
                          className={`text-xs font-bold ${
                            donor.isActive
                              ? 'text-rose-600 hover:underline'
                              : 'text-success hover:underline'
                          }`}
                        >
                          {donor.isActive ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: BLOOD REQUESTS */}
        {activeTab === 'requests' && (
          <div className="card overflow-hidden">
            <div className="border-b border-slate-100 p-5">
              <h2 className="text-base font-bold text-heading">Platform Blood Requests</h2>
              <p className="text-xs text-slate-500">
                Active and past blood requests across all registered hospitals.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-surface text-xs font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">Hospital / Patient</th>
                    <th className="px-4 py-3.5">Required Group</th>
                    <th className="px-4 py-3.5">Units</th>
                    <th className="px-4 py-3.5">Urgency</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Date Posted</th>
                    <th className="px-4 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requests.map((req) => (
                    <tr key={req.id || req._id} className="transition hover:bg-surface/60">
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-heading">{req.hospitalName}</div>
                        <div className="text-xs text-slate-500">
                          {req.patientName || 'Emergency Ward'} · {req.city}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <BloodBadge group={req.bloodGroup} />
                      </td>
                      <td className="px-4 py-3.5 font-bold text-heading">{req.units} unit(s)</td>
                      <td className="px-4 py-3.5">
                        <UrgencyBadge level={req.urgency} />
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={req.status} />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        {timeAgo(req.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Link
                          to={`/hospital/requests/${req.id || req._id}`}
                          className="link text-xs"
                        >
                          View Request
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: MODERATION & SUSPICIOUS ACCOUNTS */}
        {activeTab === 'moderation' && (
          <div className="card p-6">
            <h2 className="text-base font-bold text-heading">Account Moderation & Security</h2>
            <p className="mt-1 text-xs text-slate-500">
              Review reported or suspended accounts to ensure trust and safety across BloodBridge.
            </p>

            <div className="mt-4 divide-y divide-slate-100">
              {[...donors, ...hospitals]
                .filter((u) => u.isReported || !u.isActive)
                .map((account) => (
                  <div
                    key={account.id || account._id}
                    className="flex flex-wrap items-center justify-between gap-4 py-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-heading">
                          {account.name || account.hospitalName}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold uppercase text-slate-600">
                          {account.role || (account.hospitalName ? 'hospital' : 'donor')}
                        </span>
                        {account.isReported && (
                          <span className="rounded-md bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-800">
                            Reported
                          </span>
                        )}
                        {!account.isActive && (
                          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                            Suspended
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {account.email} · {account.phone} · {account.city}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleUserActive(account.uid, account.isActive)}
                        className="btn-outline text-xs"
                      >
                        {account.isActive ? 'Suspend Account' : 'Reactivate Account'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleUserReported(account.uid, account.isReported)}
                        className="btn-ghost text-xs text-slate-600"
                      >
                        {account.isReported ? 'Clear Report' : 'Flag Account'}
                      </button>
                    </div>
                  </div>
                ))}

              {[...donors, ...hospitals].filter((u) => u.isReported || !u.isActive).length === 0 && (
                <p className="py-10 text-center text-sm text-slate-400">
                  No flagged or suspended accounts. All accounts are in good standing.
                </p>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: HISTORICAL ANALYTICS */}
        {activeTab === 'analytics' && <AnalyticsPanel />}

        {/* Verification Modal */}
        <Modal
          open={Boolean(verifyTarget)}
          onClose={() => setVerifyTarget(null)}
          title={verifyTarget ? `Verify ${verifyTarget.hospitalName}` : ''}
          footer={
            <>
              <button
                type="button"
                onClick={() => setVerifyTarget(null)}
                className="btn-outline text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  handleVerify(verifyTarget.id || verifyTarget._id, true, verifyNotes)
                }
                disabled={actionBusyId === (verifyTarget?.id || verifyTarget?._id)}
                className="btn-primary text-xs"
              >
                Confirm Verification
              </button>
            </>
          }
        >
          {verifyTarget && (
            <div className="space-y-4 text-sm">
              <p>
                You are about to verify <strong>{verifyTarget.hospitalName}</strong> (License:{' '}
                {verifyTarget.registrationNumber}).
              </p>
              <p className="text-xs text-slate-500">
                Verified facilities are authorized to broadcast emergency blood requests and initiate
                contact with compatible donors.
              </p>
              <TextField
                id="verifyNotes"
                label="Verification Notes (optional)"
                placeholder="e.g. Verified with state medical council database"
                value={verifyNotes}
                onChange={(e) => setVerifyNotes(e.target.value)}
              />
            </div>
          )}
        </Modal>
      </div>
    </PageTransition>
  )
}
