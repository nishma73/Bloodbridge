import { Link } from 'react-router-dom'
import { HeartPulse, ShieldCheck } from 'lucide-react'
import Logo from './Logo'

export default function Footer() {
  return (
    <footer className="mt-20 border-t border-slate-200/80 bg-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <Logo />
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-500">
            Connecting hospitals with compatible, available and verified blood donors — built for
            clinical speed and safety.
          </p>
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-softpink px-3 py-1 text-xs font-semibold text-primary">
            <HeartPulse className="h-3.5 w-3.5" aria-hidden="true" />
            24/7 Coordination Network
          </div>
        </div>
        <div>
          <h4 className="text-sm font-bold text-heading">Platform</h4>
          <ul className="mt-3.5 space-y-2.5 text-sm text-slate-500">
            <li>
              <Link to="/" className="transition hover:text-primary">
                Home
              </Link>
            </li>
            <li>
              <Link to="/how-it-works" className="transition hover:text-primary">
                How it works
              </Link>
            </li>
            <li>
              <Link to="/register" className="transition hover:text-primary">
                Register
              </Link>
            </li>
            <li>
              <Link to="/login" className="transition hover:text-primary">
                Login
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-bold text-heading">For hospitals</h4>
          <ul className="mt-3.5 space-y-2.5 text-sm text-slate-500">
            <li>
              <Link to="/register?role=hospital" className="transition hover:text-primary">
                Register blood bank / hospital
              </Link>
            </li>
            <li>Create urgent blood requests</li>
            <li>Radius & ABO/Rh donor matching</li>
            <li>Live response progress tracking</li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-bold text-heading">For donors</h4>
          <ul className="mt-3.5 space-y-2.5 text-sm text-slate-500">
            <li>
              <Link to="/register?role=donor" className="transition hover:text-primary">
                Become a blood donor
              </Link>
            </li>
            <li>Toggle availability anytime</li>
            <li>View nearby hospital requests</li>
            <li>Track verified donation history</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-100 bg-surface/70 px-4 py-5">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
          <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              BloodBridge provides preliminary ABO/Rh compatibility matching only. All transfusion
              decisions must be confirmed by qualified hospital professionals through proper blood
              grouping, antibody screening and crossmatching.
            </span>
          </p>
        </div>
      </div>
    </footer>
  )
}
