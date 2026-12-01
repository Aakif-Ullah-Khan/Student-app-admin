import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout } from './components/layout/AdminLayout'
import { AdminAuthProvider } from './context/AdminAuthContext'
import { AdminDataProvider } from './context/AdminDataContext'
import { AdminRoute } from './guards/AdminRoute'
import { AttendancePage } from './pages/AttendancePage'
import { ClassStudentsPage } from './pages/ClassStudentsPage'
import { ClassesPage } from './pages/ClassesPage'
import { DashboardPage } from './pages/DashboardPage'
import { LoginPage } from './pages/LoginPage'
import { SettingsPage } from './pages/SettingsPage'
import { TeachersPage } from './pages/TeachersPage'

function App() {
  return (
    <BrowserRouter>
      <AdminAuthProvider>
        <AdminDataProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<AdminRoute />}>
              <Route element={<AdminLayout />}>
                <Route
                  path="/"
                  element={<Navigate to="/dashboard" replace />}
                />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/classes" element={<ClassesPage />} />
                <Route
                  path="/classes/:classId/students"
                  element={<ClassStudentsPage />}
                />
                <Route path="/teachers" element={<TeachersPage />} />
                <Route path="/attendance" element={<AttendancePage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AdminDataProvider>
      </AdminAuthProvider>
    </BrowserRouter>
  )
}

export default App
