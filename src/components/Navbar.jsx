import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { LayoutDashboard, LogOut, Menu, User, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Logo from './Logo'
import NotificationBell from './NotificationBell'

export default function Navbar() {
  const { user, logout, isDonor, isHospital, isAdmin } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const reduced = useReducedMotion()

  const dashboardPath = isDonor ? '/donor' : isHospital ? '/hospital' : isAdmin ? '/admin' : '/'

  const navLinkClass = ({ isActive }) =>
    `whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition-all duration-150 ${
      isActive
        ? 'bg-softpink text-primary'
        : 'text-heading/80 hover:bg-slate-100 hover:text-heading'
    }`

  const handleLogout = async () => {
    setOpen(false)
    await logout()
    navigate('/')
  }

  const close = () => setOpen(false)

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 text-heading backdrop-blur-md">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="flex items-center gap-2 transition hover:opacity-90" onClick={close}>
          <Logo />
        </Link>

        {/* Desktop links */}
        <div className="hidden items-center gap-1 md:flex">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          <NavLink to="/how-it-works" className={navLinkClass}>
            How it works
          </NavLink>
          {user && (
            <NavLink to={dashboardPath} className={navLinkClass}>
              {isAdmin ? 'Admin Console' : 'Dashboard'}
            </NavLink>
          )}
        </div>

        {/* Desktop actions */}
        <div className="hidden items-center gap-2.5 md:flex">
          {user ? (
            <>
              <NotificationBell />
              <div className="h-5 w-px bg-slate-200" aria-hidden="true" />
              <span className="hidden max-w-[10rem] truncate text-sm font-medium text-slate-600 md:inline">
                {user.name || user.hospitalName || (isAdmin ? 'Admin' : 'User')}
              </span>
              {!isAdmin && (
                <Link to="/profile" className="btn-outline py-2 text-xs">
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                  Profile
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="btn-ghost whitespace-nowrap py-2 text-xs text-slate-600 hover:text-primary"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-ghost">
                Login
              </Link>
              <Link to="/register" className="btn-primary">
                Get Started
              </Link>
            </>
          )}
        </div>

        {/* Mobile toggle */}
        <div className="flex items-center gap-1.5 md:hidden">
          {user && <NotificationBell />}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="rounded-xl p-2 text-heading transition hover:bg-slate-100"
            aria-label="Toggle navigation menu"
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {/* Mobile panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={reduced ? false : { height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={reduced ? undefined : { height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="overflow-hidden border-t border-slate-100 bg-white px-4 pb-4 md:hidden"
          >
            <div className="flex flex-col gap-1 pt-3">
              <NavLink to="/" end className={navLinkClass} onClick={close}>
                Home
              </NavLink>
              <NavLink to="/how-it-works" className={navLinkClass} onClick={close}>
                How it works
              </NavLink>
              {user && (
                <NavLink to={dashboardPath} className={navLinkClass} onClick={close}>
                  <span className="inline-flex items-center gap-2">
                    <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                    {isAdmin ? 'Admin Console' : 'Dashboard'}
                  </span>
                </NavLink>
              )}
              {user ? (
                <>
                  {!isAdmin && (
                    <NavLink to="/profile" className={navLinkClass} onClick={close}>
                      <span className="inline-flex items-center gap-2">
                        <User className="h-4 w-4" aria-hidden="true" />
                        Profile
                      </span>
                    </NavLink>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex items-center gap-2 rounded-xl px-3.5 py-2 text-left text-sm font-semibold text-rose-600 transition hover:bg-softpink"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Log out
                  </button>
                </>
              ) : (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Link to="/login" className="btn-outline" onClick={close}>
                    Login
                  </Link>
                  <Link to="/register" className="btn-primary" onClick={close}>
                    Register
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
