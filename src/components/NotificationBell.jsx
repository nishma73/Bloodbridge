import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Bell, CheckCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { service } from '../services'
import { timeAgo } from '../lib/constants'

export default function NotificationBell() {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const containerRef = useRef(null)
  const reduced = useReducedMotion()

  const load = useCallback(async () => {
    if (!user) return
    try {
      setItems(await service.notifications.listForUser(user.uid))
    } catch {
      /* notifications are non-critical */
    }
  }, [user])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    function handleClick(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  if (!user) return null

  const unread = items.filter((n) => !n.read).length

  const toggle = async () => {
    const next = !open
    setOpen(next)
    if (next) await load()
  }

  const markAllRead = async () => {
    await service.notifications.markAllRead(user.uid)
    await load()
  }

  const openItem = async (note) => {
    if (!note.read) {
      await service.notifications.markRead(note.id)
      await load()
    }
    setOpen(false)
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={toggle}
        className="relative rounded-xl p-2 text-heading/80 transition hover:bg-slate-100 hover:text-primary"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white ring-2 ring-white">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-coral opacity-60" />
            <span className="relative">{unread > 9 ? '9+' : unread}</span>
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200/80 bg-white text-ink shadow-card-hover"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <p className="text-sm font-bold text-heading">Notifications</p>
              {unread > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto">
              {items.length === 0 && (
                <p className="px-4 py-8 text-center text-sm text-slate-500">
                  You have no notifications yet.
                </p>
              )}
              {items.map((note) => (
                <Link
                  key={note.id}
                  to={note.link || '#'}
                  onClick={() => openItem(note)}
                  className={`block border-b border-slate-100 px-4 py-3 text-sm transition hover:bg-surface ${
                    note.read ? '' : 'bg-softpink/65'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-heading">{note.title}</p>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {timeAgo(note.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{note.body}</p>
                </Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
