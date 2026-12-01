import { useState } from 'react'
import {
  BookOpen,
  CalendarCheck2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
  X,
} from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAdminAuth } from '../../context/useAdminAuth'
import { useAdminData } from '../../context/useAdminData'

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/classes', label: 'Classes & Tabs', icon: BookOpen },
  { to: '/teachers', label: 'Teachers', icon: Users },
  { to: '/attendance', label: 'Attendance', icon: CalendarCheck2 },
  { to: '/settings', label: 'Settings & Logs', icon: Settings },
]

function resolvePageTitle(pathname: string): string {
  if (pathname.startsWith('/classes/') && pathname.endsWith('/students')) {
    return 'Class Student Roster'
  }
  if (pathname.startsWith('/classes')) return 'Classes & Subject Tabs'
  if (pathname.startsWith('/teachers')) return 'Teachers Management'
  if (pathname.startsWith('/attendance')) return 'Attendance Monitor'
  if (pathname.startsWith('/settings')) return 'Settings & Audit Logs'
  return 'Admin Dashboard'
}

export function AdminLayout() {
  const { adminName, profile, signOut } = useAdminAuth()
  const { pendingTeachers, error: dataError } = useAdminData()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const initials = adminName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')

  return (
    <div className="admin-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-icon">
            <GraduationCap size={22} />
          </div>
          <div>
            <div className="brand-title">Student Attendance</div>
            <div className="brand-subtitle">Admin Control Portal</div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `nav-item ${isActive ? 'active' : ''}`
              }
              onClick={() => setSidebarOpen(false)}
            >
              <span className="nav-item-left">
                <Icon size={18} />
                <span>{label}</span>
              </span>
              {to === '/teachers' && pendingTeachers.length > 0 && (
                <span className="nav-badge">{pendingTeachers.length}</span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="admin-chip">
            <div className="admin-avatar">{initials || 'AD'}</div>
            <div className="admin-meta">
              <div className="admin-name">{adminName}</div>
              <div className="admin-role">{profile?.email || 'Admin'}</div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void signOut()}
          >
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="Toggle menu"
            >
              {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <h1 className="topbar-title">
              {resolvePageTitle(location.pathname)}
            </h1>
          </div>

          <div className="topbar-right">
            <span className="project-pill" title="Connected Cloud Firestore">
              <span className="pulse-dot" />
              Firestore: {import.meta.env.VITE_FIREBASE_PROJECT_ID}
            </span>
          </div>
        </header>

        <main className="page-content">
          {dataError && (
            <div className="alert alert-error" role="alert">
              <div>
                <strong>Firestore sync issue:</strong> {dataError}
              </div>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
