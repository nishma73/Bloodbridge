// Reusable UI primitives shared across pages.
import { isValidElement, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Droplet,
  Eye,
  EyeOff,
  Info,
  X,
} from 'lucide-react'
import { AnimatedCounter } from './MotionPrimitives'

export function Spinner({ className = '' }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block h-5 w-5 animate-spin rounded-full border-2 border-primary/25 border-t-primary ${className}`}
    />
  )
}

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-slate-500">
      <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-softpink shadow-card">
        <Spinner className="h-6 w-6" />
      </div>
      <p className="text-sm font-medium text-heading/70">{label}</p>
    </div>
  )
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-heading sm:text-3xl">
          {title}
        </h1>
        {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  )
}

export function Stat({ label, value, hint, tone = 'default', icon: Icon }) {
  const tones = {
    default: 'text-heading',
    danger: 'text-primary',
    success: 'text-success',
    muted: 'text-slate-500',
  }
  const iconBg = {
    default: 'bg-slate-100 text-heading',
    danger: 'bg-softpink text-primary',
    success: 'bg-emerald-50 text-success',
    muted: 'bg-slate-100 text-slate-500',
  }
  const isNumeric = typeof value === 'number' && !Number.isNaN(value)

  return (
    <div className="card-hover p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
          <p className={`mt-2 font-display text-3xl font-extrabold ${tones[tone] || tones.default}`}>
            {isNumeric ? <AnimatedCounter value={value} /> : value}
          </p>
        </div>
        {Icon && (
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              iconBg[tone] || iconBg.default
            }`}
            aria-hidden="true"
          >
            <Icon className="h-5 w-5" />
          </span>
        )}
      </div>
      {hint && <p className="mt-1.5 text-xs text-slate-400">{hint}</p>}
    </div>
  )
}

export function EmptyState({ icon, title, message, action }) {
  const isComponentType =
    typeof icon === 'function' ||
    (typeof icon === 'object' && icon !== null && !isValidElement(icon))
  const IconComp = isComponentType ? icon : null
  return (
    <div className="card flex flex-col items-center justify-center gap-3 p-10 text-center">
      <span
        className="flex h-12 w-12 items-center justify-center rounded-2xl bg-softpink text-2xl text-primary"
        aria-hidden="true"
      >
        {IconComp ? (
          <IconComp className="h-6 w-6" />
        ) : icon !== undefined && icon !== null ? (
          icon
        ) : (
          <Droplet className="h-6 w-6" />
        )}
      </span>
      <h3 className="text-base font-bold text-heading">{title}</h3>
      {message && <p className="max-w-sm text-sm leading-relaxed text-slate-500">{message}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function Field({ label, htmlFor, hint, error, required, children }) {
  return (
    <div>
      {label && (
        <label className="label" htmlFor={htmlFor}>
          {label} {required && <span className="text-coral">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p
          className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-600"
          id={htmlFor ? `${htmlFor}-error` : undefined}
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-slate-400">{hint}</p>
      )}
    </div>
  )
}

export function TextField({
  label,
  hint,
  error,
  required,
  id,
  icon: Icon,
  variant = 'default',
  type = 'text',
  ...props
}) {
  const [showPassword, setShowPassword] = useState(false)
  const isPassword = type === 'password'
  const resolvedType = isPassword && showPassword ? 'text' : type

  return (
    <Field label={label} htmlFor={id} hint={hint} error={error} required={required}>
      <div className="relative">
        {Icon && (
          <Icon
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
        )}
        <input
          id={id}
          type={resolvedType}
          className={`${variant === 'embedded' ? 'input-embedded' : 'input'} ${
            Icon ? 'pl-10' : ''
          } ${isPassword ? 'pr-10' : ''} ${
            error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100' : ''
          }`}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-heading"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
    </Field>
  )
}

export function PhoneField({
  label = 'Phone number',
  id = 'phone',
  value = '',
  onChange,
  onBlur,
  error,
  hint,
  required,
  variant = 'default',
  placeholder = '98765 43210',
  disabled = false,
  ...props
}) {
  const embedded = variant === 'embedded'

  const extractDigits = (val) => {
    if (!val) return ''
    const str = String(val).trim()
    const withoutCode = str.replace(/^\+91\s*/, '')
    return withoutCode.replace(/\D/g, '').slice(0, 10)
  }

  const rawDigits = extractDigits(value)

  const handleKeyDown = (e) => {
    const allowedNavigationKeys = [
      'Backspace',
      'Delete',
      'Tab',
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Enter',
      'Home',
      'End',
    ]
    if (allowedNavigationKeys.includes(e.key) || e.ctrlKey || e.metaKey) {
      return
    }
    if (!/^\d$/.test(e.key)) {
      e.preventDefault()
    }
  }

  const handleInputChange = (e) => {
    let inputVal = e.target.value
    inputVal = inputVal.replace(/^\+91\s*/, '')
    const digitsOnly = inputVal.replace(/\D/g, '').slice(0, 10)

    if (onChange) {
      const formatted = digitsOnly ? `+91 ${digitsOnly}` : ''
      const syntheticEvent = {
        ...e,
        target: {
          ...e.target,
          id,
          name: id,
          value: formatted,
          digits: digitsOnly,
        },
      }
      onChange(syntheticEvent, digitsOnly)
    }
  }

  const handlePaste = (e) => {
    e.preventDefault()
    const pastedText = e.clipboardData.getData('text') || ''
    let cleaned = pastedText.trim().replace(/^\+91\s*/, '')
    if (cleaned.startsWith('91') && cleaned.length > 10) {
      cleaned = cleaned.slice(2)
    }
    const digitsOnly = cleaned.replace(/\D/g, '').slice(0, 10)

    if (onChange) {
      const formatted = digitsOnly ? `+91 ${digitsOnly}` : ''
      const syntheticEvent = {
        ...e,
        target: {
          ...e.target,
          id,
          name: id,
          value: formatted,
          digits: digitsOnly,
        },
      }
      onChange(syntheticEvent, digitsOnly)
    }
  }

  return (
    <Field label={label} htmlFor={id} hint={hint} error={error} required={required}>
      <div
        className={`relative flex w-full items-center rounded-xl border transition-all duration-150 ${
          error
            ? 'border-rose-400 bg-white ring-4 ring-rose-100'
            : embedded
              ? 'border-rose-100 bg-softpink/40 focus-within:border-primary focus-within:bg-white focus-within:ring-4 focus-within:ring-primary/10'
              : 'border-slate-200 bg-white focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10'
        } ${disabled ? 'cursor-not-allowed bg-slate-100 opacity-60' : ''}`}
      >
        <span
          className="flex shrink-0 select-none items-center gap-1.5 rounded-l-xl border-r border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-heading"
          title="Country code: India (+91)"
        >
          <span className="text-base leading-none" aria-hidden="true">
            🇮🇳
          </span>
          <span>+91</span>
        </span>

        <input
          id={id}
          type="tel"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={10}
          value={rawDigits}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onBlur={onBlur}
          disabled={disabled}
          placeholder={placeholder}
          className="w-full rounded-r-xl border-0 bg-transparent px-3.5 py-2.5 text-sm text-ink placeholder:text-slate-400 focus:outline-none focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...props}
        />

        {rawDigits.length > 0 && rawDigits.length < 10 && (
          <span className="mr-2.5 shrink-0 rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-700">
            {rawDigits.length}/10
          </span>
        )}
        {rawDigits.length === 10 && (
          <span className="mr-2.5 shrink-0 text-success" title="10 digits entered">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>
    </Field>
  )
}

export function SelectField({ label, hint, error, required, id, variant = 'default', children, ...props }) {
  return (
    <Field label={label} htmlFor={id} hint={hint} error={error} required={required}>
      <select
        id={id}
        className={`${variant === 'embedded' ? 'input-embedded' : 'input'} ${
          error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100' : ''
        }`}
        {...props}
      >
        {children}
      </select>
    </Field>
  )
}

export function TextAreaField({ label, hint, error, required, id, variant = 'default', ...props }) {
  return (
    <Field label={label} htmlFor={id} hint={hint} error={error} required={required}>
      <textarea
        id={id}
        className={`${variant === 'embedded' ? 'input-embedded' : 'input'} min-h-[96px] resize-y ${
          error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100' : ''
        }`}
        {...props}
      />
    </Field>
  )
}

export function Alert({ tone = 'info', children, className = '' }) {
  const tones = {
    info: {
      box: 'border-primary/20 bg-softpink text-heading',
      icon: Info,
      iconClass: 'text-primary',
    },
    success: {
      box: 'border-emerald-200 bg-emerald-50 text-emerald-900',
      icon: CheckCircle2,
      iconClass: 'text-success',
    },
    warning: {
      box: 'border-amber-200 bg-amber-50 text-amber-900',
      icon: AlertTriangle,
      iconClass: 'text-amber-600',
    },
    error: {
      box: 'border-rose-200 bg-rose-50 text-rose-900',
      icon: AlertCircle,
      iconClass: 'text-rose-600',
    },
  }
  const meta = tones[tone] || tones.info
  const IconComp = meta.icon
  return (
    <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${meta.box} ${className}`}>
      <IconComp className={`mt-0.5 h-4 w-4 shrink-0 ${meta.iconClass}`} aria-hidden="true" />
      <div className="flex-1">{children}</div>
    </div>
  )
}

export function Modal({ open, onClose, title, children, footer }) {
  const reduced = useReducedMotion()
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduced ? undefined : { opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 bg-heading/40 backdrop-blur-xs"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            initial={reduced ? false : { opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="card relative z-10 w-full max-w-lg p-6"
            role="dialog"
            aria-modal="true"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              {title && <h3 className="text-lg font-bold text-heading">{title}</h3>}
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-heading"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>{children}</div>
            {footer && <div className="mt-5 flex justify-end gap-2.5">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
