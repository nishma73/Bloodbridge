import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { PageLoader } from './ui'

/**
 * Guards a route. `role` or `roles` optionally restricts access to specific role(s).
 */
export default function ProtectedRoute({ role, roles, children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <PageLoader label="Checking your session…" />

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  const allowedRoles = roles || (role ? [role] : null)
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallback =
      user.role === 'donor' ? '/donor' : user.role === 'admin' ? '/admin' : '/hospital'
    return <Navigate to={fallback} replace />
  }

  return children
}
