import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  Activity,
  ArrowRight,
  BellRing,
  Building2,
  CheckCircle2,
  ClipboardPlus,
  Droplet,
  HeartPulse,
  MapPin,
  Radio,
  SearchCheck,
  ShieldCheck,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { service } from '../services'
import { BLOOD_GROUPS, compatibleDonorGroups } from '../lib/blood'
import {
  AnimatedCounter,
  BloodDropHeroGraphic,
  FadeInSection,
  PageTransition,
} from '../components/MotionPrimitives'

const FEATURES = [
  {
    icon: Zap,
    title: 'Emergency Priority Routing',
    text: 'High-urgency trauma and ICU requests are flagged so critical hospital needs surface first.',
    tone: 'bg-softpink text-primary',
  },
  {
    icon: MapPin,
    title: 'Geolocation Radius Search',
    text: 'Locate compatible donors within a customizable 5–100 km radius using Haversine distance.',
    tone: 'bg-sky-50 text-sky-700',
  },
  {
    icon: Radio,
    title: 'Live Donor Availability',
    text: 'Donors toggle availability in one click so hospitals only reach people ready to donate.',
    tone: 'bg-emerald-50 text-success',
  },
  {
    icon: BellRing,
    title: 'Instant Dispatch Alerts',
    text: 'Targeted donors receive immediate dashboard notifications the moment a hospital selects them.',
    tone: 'bg-amber-50 text-amber-700',
  },
  {
    icon: ShieldCheck,
    title: 'Verified Medical Profiles',
    text: 'Administrators verify hospital registrations to safeguard clinical trust across the network.',
    tone: 'bg-violet-50 text-violet-700',
  },
  {
    icon: Activity,
    title: 'Real-Time Progress Tracking',
    text: 'Follow every request across a transparent timeline from creation through confirmed donation.',
    tone: 'bg-rose-50 text-coral',
  },
]

const STEPS = [
  {
    n: 1,
    icon: UserPlus,
    title: 'Register',
    text: 'Hospitals and donors create verified accounts with blood group and location.',
  },
  {
    n: 2,
    icon: ClipboardPlus,
    title: 'Create Request',
    text: 'Hospitals post blood group, units needed, urgency level, and radius.',
  },
  {
    n: 3,
    icon: SearchCheck,
    title: 'Match Donors',
    text: 'BloodBridge computes ABO/Rh compatibility and ranks nearby available donors.',
  },
  {
    n: 4,
    icon: Activity,
    title: 'Respond & Track',
    text: 'Donors accept or decline; hospitals track every response to completion.',
  },
]

export default function Home() {
  const { user } = useAuth()
  const reduced = useReducedMotion()
  const [selectedGroup, setSelectedGroup] = useState('O-')
  const [liveStats, setLiveStats] = useState({
    donors: null,
    hospitals: null,
    openRequests: null,
  })

  useEffect(() => {
    let active = true
    Promise.allSettled([
      service.profiles.listDonors(),
      service.profiles.listHospitals(),
      service.requests.listOpen(),
    ]).then(([donorRes, hospRes, reqRes]) => {
      if (!active) return
      setLiveStats({
        donors: donorRes.status === 'fulfilled' && Array.isArray(donorRes.value) ? donorRes.value.length : null,
        hospitals: hospRes.status === 'fulfilled' && Array.isArray(hospRes.value) ? hospRes.value.length : null,
        openRequests: reqRes.status === 'fulfilled' && Array.isArray(reqRes.value) ? reqRes.value.length : null,
      })
    })
    return () => {
      active = false
    }
  }, [])

  const dashboard =
    user?.role === 'donor'
      ? '/donor'
      : user?.role === 'hospital'
        ? '/hospital'
        : user?.role === 'admin'
          ? '/admin'
          : '/register'

  const compatibleForSelected = compatibleDonorGroups(selectedGroup)

  return (
    <PageTransition>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-gradient-to-br from-softpink via-white to-surface">
        {/* Subtle decorative background accents */}
        <div
          className="pointer-events-none absolute -left-28 top-10 h-72 w-72 rounded-full bg-primary/10 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-coral/10 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:py-20 lg:grid-cols-12">
          {/* Left Copy */}
          <div className="lg:col-span-6">
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-white px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-primary shadow-sm">
                <HeartPulse className="h-3.5 w-3.5 text-coral" aria-hidden="true" />
                Real-Time Blood Donation Network
              </span>

              <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.12] tracking-tight text-heading sm:text-5xl lg:text-[3.4rem]">
                Every Drop <span className="text-primary">Connects a Life.</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                BloodBridge links verified hospitals and blood banks with compatible, available blood
                donors nearby — turning urgent searches into coordinated, life-saving action.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link to={dashboard} className="btn-primary px-6 py-3.5 text-base">
                  {user ? 'Go to Dashboard' : 'Get Started'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link to="/how-it-works" className="btn-outline px-6 py-3.5 text-base">
                  How It Works
                </Link>
              </div>

              {/* Trust Strip */}
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                  ABO & Rh(D) Compatibility
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                  Admin-Verified Hospitals
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-coral" aria-hidden="true" />
                  Radius-Based Matching
                </span>
              </div>
            </motion.div>
          </div>

          {/* Right Animated Blood Drop + Floating Live Stat Cards */}
          <div className="relative flex items-center justify-center lg:col-span-6">
            <div className="relative w-full max-w-[440px]">
              <BloodDropHeroGraphic />

              {/* Floating Card 1: Registered Donors */}
              <motion.div
                initial={reduced ? false : { opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="card absolute -left-2 top-6 z-20 flex items-center gap-3 px-4 py-3 sm:left-0"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-softpink text-primary">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Registered Donors
                  </p>
                  <p className="font-display text-lg font-extrabold text-heading">
                    {liveStats.donors !== null ? <AnimatedCounter value={liveStats.donors} /> : '—'}
                  </p>
                </div>
              </motion.div>

              {/* Floating Card 2: Partner Hospitals */}
              <motion.div
                initial={reduced ? false : { opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.35 }}
                className="card absolute -right-2 bottom-16 z-20 flex items-center gap-3 px-4 py-3 sm:right-0"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-success">
                  <Building2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Hospitals Connected
                  </p>
                  <p className="font-display text-lg font-extrabold text-heading">
                    {liveStats.hospitals !== null ? (
                      <AnimatedCounter value={liveStats.hospitals} />
                    ) : (
                      '—'
                    )}
                  </p>
                </div>
              </motion.div>

              {/* Floating Card 3: Active Requests */}
              <motion.div
                initial={reduced ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.45 }}
                className="card absolute bottom-0 left-4 z-20 flex items-center gap-2.5 px-3.5 py-2 sm:left-8"
              >
                <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-coral opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
                </span>
                <p className="text-xs font-semibold text-heading">
                  {liveStats.openRequests !== null ? (
                    <>
                      <AnimatedCounter value={liveStats.openRequests} /> open request
                      {liveStats.openRequests === 1 ? '' : 's'} active
                    </>
                  ) : (
                    'Live coordination active'
                  )}
                </p>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Blood Groups Interactive Section */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <FadeInSection>
          <div className="card overflow-hidden p-6 sm:p-8">
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <span className="badge border-primary/20 bg-softpink text-primary">
                  <Droplet className="h-3.5 w-3.5" aria-hidden="true" />
                  Supported Blood Groups
                </span>
                <h2 className="mt-3 text-2xl font-extrabold text-heading sm:text-3xl">
                  All 8 ABO & Rh(D) Groups Supported
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                  Select a recipient blood group to preview which donor blood types our matching
                  engine prioritizes for red-cell compatibility.
                </p>
                <div className="mt-5 rounded-xl border border-primary/15 bg-softpink/70 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-primary">
                    Compatible Donors for {selectedGroup}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {compatibleForSelected.map((g) => (
                      <span
                        key={g}
                        className="rounded-lg border border-primary/20 bg-white px-3 py-1 font-display text-sm font-bold text-primary shadow-sm"
                      >
                        {g}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-7">
                {BLOOD_GROUPS.map((group) => {
                  const isSelected = selectedGroup === group
                  const roleHint =
                    group === 'O-'
                      ? 'Universal Donor'
                      : group === 'AB+'
                        ? 'Universal Recipient'
                        : 'Compatible Match'
                  return (
                    <button
                      key={group}
                      type="button"
                      onClick={() => setSelectedGroup(group)}
                      className={`flex flex-col items-center justify-center rounded-2xl border p-4 text-center transition-all duration-150 ${
                        isSelected
                          ? 'border-primary bg-primary text-white shadow-glow'
                          : 'border-slate-200/80 bg-surface/60 text-heading hover:-translate-y-0.5 hover:border-primary/30 hover:bg-softpink/50'
                      }`}
                    >
                      <Droplet
                        className={`h-5 w-5 ${isSelected ? 'fill-white/25 text-white' : 'fill-primary/15 text-primary'}`}
                        aria-hidden="true"
                      />
                      <span className="mt-1.5 font-display text-xl font-extrabold">{group}</span>
                      <span
                        className={`mt-0.5 text-[11px] font-medium ${
                          isSelected ? 'text-white/85' : 'text-slate-400'
                        }`}
                      >
                        {roleHint}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </FadeInSection>
      </section>

      {/* How BloodBridge Works */}
      <section id="how-it-works" className="border-y border-slate-200/70 bg-white py-16">
        <div className="mx-auto max-w-6xl px-4">
          <FadeInSection>
            <div className="flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
              <div>
                <span className="badge border-primary/20 bg-softpink text-primary">
                  4-Step Workflow
                </span>
                <h2 className="mt-2 text-2xl font-extrabold text-heading sm:text-3xl">
                  How BloodBridge Works
                </h2>
                <p className="mt-1.5 max-w-2xl text-sm text-slate-500">
                  From urgent hospital request to verified donation completion in four clear steps.
                </p>
              </div>
              <Link to="/how-it-works" className="btn-outline shrink-0">
                Explore Full Guide
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </FadeInSection>

          <div className="relative mt-12">
            {/* Connecting line on large screens */}
            <div
              className="pointer-events-none absolute left-10 right-10 top-10 hidden h-0.5 bg-gradient-to-r from-primary/30 via-coral/50 to-success/40 lg:block"
              aria-hidden="true"
            />
            <ol className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((s, idx) => {
                const IconComp = s.icon
                return (
                  <FadeInSection key={s.n} delay={idx * 0.08}>
                    <li className="card-hover relative flex h-full flex-col p-6">
                      <div className="flex items-center justify-between">
                        <span className="relative z-10 flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
                          <IconComp className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="font-display text-lg font-extrabold text-slate-300">
                          0{s.n}
                        </span>
                      </div>
                      <h3 className="mt-4 text-base font-bold text-heading">{s.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{s.text}</p>
                    </li>
                  </FadeInSection>
                )
              })}
            </ol>
          </div>
        </div>
      </section>

      {/* Key Features */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <FadeInSection>
          <div className="text-center">
            <span className="badge border-primary/20 bg-softpink text-primary">
              Platform Capabilities
            </span>
            <h2 className="mt-3 text-2xl font-extrabold text-heading sm:text-3xl">
              Built for Clinical Speed and Trust
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-500 sm:text-base">
              Purpose-built tools so hospitals, blood banks, and voluntary donors coordinate without
              friction.
            </p>
          </div>
        </FadeInSection>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, idx) => {
            const IconComp = f.icon
            return (
              <FadeInSection key={f.title} delay={idx * 0.06}>
                <div className="card-hover h-full p-6">
                  <span
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${f.tone}`}
                    aria-hidden="true"
                  >
                    <IconComp className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-base font-bold text-heading">{f.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{f.text}</p>
                </div>
              </FadeInSection>
            )
          })}
        </div>
      </section>

      {/* Role CTAs */}
      <section className="mx-auto max-w-6xl px-4 pb-12">
        <div className="grid gap-6 lg:grid-cols-2">
          <FadeInSection>
            <div className="card-hover flex h-full flex-col justify-between p-7">
              <div>
                <span className="badge border-primary/20 bg-softpink text-primary">
                  Voluntary Donors
                </span>
                <h3 className="mt-3 text-2xl font-extrabold text-heading">For Blood Donors</h3>
                <ul className="mt-5 space-y-3 text-sm text-slate-600">
                  {[
                    'Create a profile with your blood group and location',
                    'Toggle your availability whenever your schedule changes',
                    'View nearby compatible hospital blood requests',
                    'Accept or decline invitations in one tap and track history',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-success"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-7">
                <Link to="/register?role=donor" className="btn-primary">
                  Register as a Donor
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </FadeInSection>

          <FadeInSection delay={0.1}>
            <div className="card-hover flex h-full flex-col justify-between p-7">
              <div>
                <span className="badge border-emerald-200 bg-emerald-50 text-success">
                  Verified Medical Facilities
                </span>
                <h3 className="mt-3 text-2xl font-extrabold text-heading">
                  For Hospitals & Blood Banks
                </h3>
                <ul className="mt-5 space-y-3 text-sm text-slate-600">
                  {[
                    'Maintain an admin-verified hospital & blood bank profile',
                    'Create emergency or scheduled requests in seconds',
                    'Filter compatible donors by distance, availability & verification',
                    'Track responses and confirm donations to completion',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-success"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-7">
                <Link to="/register?role=hospital" className="btn-outline">
                  Register as a Hospital
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </FadeInSection>
        </div>
      </section>

      {/* Clinical Disclaimer */}
      <section className="mx-auto max-w-6xl px-4 pb-4">
        <div className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-softpink px-5 py-4 text-sm text-heading">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Important Medical Notice:</strong> BloodBridge's compatibility matching is
            preliminary and for coordination only. Actual transfusion decisions must always be
            confirmed by qualified hospital professionals through proper blood grouping, antibody
            screening and crossmatching.
          </p>
        </div>
      </section>
    </PageTransition>
  )
}
