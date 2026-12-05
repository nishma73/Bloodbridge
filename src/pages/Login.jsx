import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Lock, Mail, ShieldCheck, Sparkles } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { Alert, TextField } from '../components/ui'
import { PageTransition } from '../components/MotionPrimitives'
import Logo from '../components/Logo'

export default function Login() {
  const { login } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = location.state?.from

  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const update = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const user = await login(form.email.trim(), form.password)
      toast.success(`Welcome back, ${user.name || user.hospitalName || 'User'}!`)
      const fallback =
        user.role === 'donor' ? '/donor' : user.role === 'admin' ? '/admin' : '/hospital'
      navigate(redirectTo || fallback, { replace: true })
    } catch (err) {
      setError(err.message || 'Unable to log in.')
    } finally {
      setBusy(false)
    }
  }

  const fillDemo = (role) => {
    if (role === 'hospital') {
      setForm({ email: 'hospital@example.com', password: 'password123' })
    } else if (role === 'admin') {
      setForm({ email: 'admin@bloodbridge.org', password: 'password123' })
    } else {
      setForm({ email: 'aarav@example.com', password: 'password123' })
    }
  }

  return (
    <PageTransition>
      <div className="relative flex min-h-[calc(100vh-140px)] items-center justify-center px-4 py-12">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-softpink/70 to-transparent"
          aria-hidden="true"
        />

        <div className="relative w-full max-w-md">
          <div className="mb-7 text-center">
            <Logo className="justify-center" />
            <h1 className="mt-5 font-display text-3xl font-extrabold text-heading">
              Welcome back
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Sign in to access your BloodBridge dashboard.
            </p>
          </div>

          <div className="card p-6 sm:p-8">
            {error && (
              <Alert tone="error" className="mb-5">
                {error}
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <TextField
                id="email"
                type="email"
                icon={Mail}
                label="Email address"
                autoComplete="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={update('email')}
                required
              />
              <TextField
                id="password"
                type="password"
                icon={Lock}
                label="Password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={form.password}
                onChange={update('password')}
                required
              />
              <button type="submit" className="btn-primary mt-2 w-full py-3" disabled={busy}>
                {busy ? 'Logging in…' : 'Log in'}
                {!busy && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>
            </form>

            <div className="mt-6 rounded-2xl border border-primary/15 bg-softpink/70 p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Quick demo accounts
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('donor')}
                  className="btn-outline px-3 py-1.5 text-xs"
                >
                  Donor demo
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('hospital')}
                  className="btn-outline px-3 py-1.5 text-xs"
                >
                  Hospital demo
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('admin')}
                  className="btn-outline px-3 py-1.5 text-xs"
                >
                  Admin demo
                </button>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-center gap-1.5 text-xs text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-success" aria-hidden="true" />
              <span>Protected with JWT & bcrypt encryption</span>
            </div>

            <p className="mt-5 border-t border-slate-100 pt-5 text-center text-sm text-slate-500">
              New to BloodBridge?{' '}
              <Link to="/register" className="link">
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </PageTransition>
  )
}
