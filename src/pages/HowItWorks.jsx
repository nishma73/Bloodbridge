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
  HeartHandshake,
  MapPin,
  SearchCheck,
  ShieldCheck,
  UserPlus,
} from 'lucide-react'
import { BLOOD_GROUPS, compatibleDonorGroups } from '../lib/blood'
import { useAuth } from '../context/AuthContext'
import { FadeInSection, PageTransition } from '../components/MotionPrimitives'

const STEPS = [
  {
    n: '01',
    icon: UserPlus,
    title: 'Register',
    subtitle: 'Verified onboarding',
    text: 'Hospitals and blood donors create accounts with verified medical license numbers, blood group, contact details, and city coordinates.',
    highlights: ['Donor blood group & availability', 'Hospital license verification by admin'],
    accent: 'bg-softpink text-primary border-primary/20',
  },
  {
    n: '02',
    icon: ClipboardPlus,
    title: 'Create Request',
    subtitle: 'Urgent clinical posting',
    text: 'Hospitals submit blood requirements specifying the required ABO/Rh group, number of units, urgency level, and geographic search radius.',
    highlights: ['Routine, medium & high emergency levels', 'Custom radius from 5 km to 100 km'],
    accent: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    n: '03',
    icon: SearchCheck,
    title: 'Match Donors',
    subtitle: 'ABO/Rh & proximity engine',
    text: 'BloodBridge automatically identifies compatible, available, and verified donors nearby using red-cell compatibility and Haversine distance.',
    highlights: ['Full red-cell ABO/Rh compatibility matrix', 'Prioritizes same-city & available donors'],
    accent: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  {
    n: '04',
    icon: Activity,
    title: 'Respond and Track',
    subtitle: 'Real-time coordination',
    text: 'Selected donors receive instant notifications to accept or decline, while hospitals track every step from dispatch to completed donation.',
    highlights: ['One-tap Accept / Decline responses', '4-stage live progress tracking timeline'],
    accent: 'bg-emerald-50 text-success border-emerald-200',
  },
]

export default function HowItWorks() {
  const { user } = useAuth()
  const reduced = useReducedMotion()
  const ctaTarget = user
    ? user.role === 'donor'
      ? '/donor'
      : user.role === 'admin'
        ? '/admin'
        : '/hospital'
    : '/register'

  return (
    <PageTransition>
      {/* Header */}
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-gradient-to-b from-softpink/80 via-white to-surface py-16 sm:py-20">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-coral/10 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-5xl px-4 text-center">
          <span className="badge border-primary/20 bg-white px-3.5 py-1 text-primary shadow-sm">
            <HeartHandshake className="h-3.5 w-3.5" aria-hidden="true" />
            End-to-End Coordination Workflow
          </span>
          <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-heading sm:text-5xl">
            How <span className="text-primary">BloodBridge</span> Works
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
            Four structured, transparent steps that connect verified hospitals with compatible blood
            donors when every minute matters.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to={ctaTarget} className="btn-primary px-6 py-3">
              {user ? 'Go to Dashboard' : 'Get Started Now'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to="/register?role=hospital" className="btn-outline px-6 py-3">
              <Building2 className="h-4 w-4" aria-hidden="true" />
              Register Hospital
            </Link>
          </div>
        </div>
      </section>

      {/* 4-Step Animated Connecting Flow */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="relative">
          {/* Desktop animated connecting line */}
          <div
            className="pointer-events-none absolute left-12 right-12 top-16 hidden h-0.5 bg-slate-200 lg:block"
            aria-hidden="true"
          >
            <motion.div
              initial={reduced ? false : { scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              style={{ originX: 0 }}
              className="h-full w-full bg-gradient-to-r from-primary via-coral to-success"
            />
          </div>

          <ol className="relative grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => {
              const IconComp = step.icon
              return (
                <FadeInSection key={step.n} delay={index * 0.1}>
                  <li className="card-hover relative flex h-full flex-col p-6">
                    <div className="flex items-center justify-between">
                      <span
                        className={`relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl border shadow-sm ${step.accent}`}
                      >
                        <IconComp className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="font-display text-2xl font-extrabold text-slate-200">
                        {step.n}
                      </span>
                    </div>

                    <p className="mt-5 text-xs font-bold uppercase tracking-wider text-primary">
                      {step.subtitle}
                    </p>
                    <h2 className="mt-1 text-xl font-bold text-heading">{step.title}</h2>
                    <p className="mt-2.5 flex-1 text-sm leading-relaxed text-slate-600">
                      {step.text}
                    </p>

                    <ul className="mt-5 space-y-2 border-t border-slate-100 pt-4">
                      {step.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-xs text-slate-600">
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                </FadeInSection>
              )
            })}
          </ol>
        </div>
      </section>

      {/* Compatibility Matrix Overview */}
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <FadeInSection>
          <div className="card overflow-hidden p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <span className="badge border-primary/20 bg-softpink text-primary">
                  <Droplet className="h-3 w-3" aria-hidden="true" />
                  Preliminary ABO / Rh(D) Reference
                </span>
                <h2 className="mt-2 text-2xl font-bold text-heading">
                  Intelligent Red-Cell Compatibility Matching
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  BloodBridge matches compatible donor blood groups — not just exact matches.
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                  Haversine Radius
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <BellRing className="h-4 w-4 text-coral" aria-hidden="true" />
                  Instant Alerts
                </span>
              </div>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {BLOOD_GROUPS.map((group) => {
                const compatible = compatibleDonorGroups(group)
                return (
                  <div
                    key={group}
                    className="rounded-xl border border-slate-200/80 bg-surface/60 p-4 transition hover:border-primary/25 hover:bg-softpink/40"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-lg font-extrabold text-primary">
                        {group}
                      </span>
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        Recipient
                      </span>
                    </div>
                    <p className="mt-2 text-xs font-medium text-slate-500">Compatible donors:</p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {compatible.map((d) => (
                        <span
                          key={d}
                          className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-bold text-heading"
                        >
                          {d}
                        </span>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-primary/15 bg-softpink px-4 py-3 text-xs leading-relaxed text-heading">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <p>
                <strong>Clinical Safety Notice:</strong> Compatibility matching is preliminary and
                intended solely for rapid donor outreach. Accredited hospital blood banks must
                always confirm ABO/Rh typing, antibody screening, and crossmatching prior to
                transfusion.
              </p>
            </div>
          </div>
        </FadeInSection>
      </section>
    </PageTransition>
  )
}
