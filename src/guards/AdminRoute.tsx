import { Navigate, Outlet } from 'react-router-dom'
import { useAdminAuth } from '../context/useAdminAuth'

export function AdminRoute() {
  const { isAdmin, isLoading } = useAdminAuth()

  if (isLoading) {
    return (
      <div className="fullpage-center">
        <div className="spinner" aria-label="Checking administrator session" />
        <p className="muted-text">Verifying administrator session...</p>
      </div>
    )
  }

  if (!isAdmin) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}
