import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

const uid = () => Math.random().toString(36).slice(2)

const TONE = {
  success: {
    box: 'bg-white border-emerald-200 text-heading',
    icon: CheckCircle2,
    iconColor: 'text-success',
  },
  error: {
    box: 'bg-white border-rose-200 text-heading',
    icon: AlertCircle,
    iconColor: 'text-rose-600',
  },
  info: {
    box: 'bg-white border-primary/25 text-heading',
    icon: Info,
    iconColor: 'text-primary',
  },
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id))
  }, [])

  const push = useCallback(
    (message, tone = 'info') => {
      const id = uid()
      setToasts((list) => [...list, { id, message, tone }])
      setTimeout(() => dismiss(id), 4200)
      return id
    },
    [dismiss],
  )

  const value = useMemo(
    () => ({
      push,
      success: (m) => push(m, 'success'),
      error: (m) => push(m, 'error'),
      info: (m) => push(m, 'info'),
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-5 left-4 right-4 z-50 flex flex-col items-center gap-2.5 sm:left-auto sm:items-end">
        <AnimatePresence>
          {toasts.map((t) => {
            const meta = TONE[t.tone] || TONE.info
            const IconComp = meta.icon
            return (
              <motion.div
                key={t.id}
                role="status"
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.2 }}
                onClick={() => dismiss(t.id)}
                className={`pointer-events-auto flex w-full max-w-md cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-card-hover ${meta.box}`}
              >
                <IconComp className={`h-4 w-4 shrink-0 ${meta.iconColor}`} aria-hidden="true" />
                <span className="flex-1">{t.message}</span>
                <X className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside a <ToastProvider>.')
  return ctx
}
