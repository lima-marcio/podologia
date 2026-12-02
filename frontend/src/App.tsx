import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { useAuth } from './auth/AuthContext'
import Layout from './components/Layout'
import { Loading } from './components/ui'
import type { Role } from './lib/types'
import Agenda from './pages/Agenda'
import Cash from './pages/Cash'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import PatientDetail from './pages/PatientDetail'
import Patients from './pages/Patients'
import Services from './pages/Services'
import Supplies from './pages/Supplies'
import Users from './pages/Users'

function Guard({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { hasRole } = useAuth()
  if (roles && !hasRole(...roles)) return <Navigate to="/" replace />
  return children
}

export default function App() {
  const { user, loading } = useAuth()
  if (loading) return <Loading />
  if (!user)
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    )

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="agenda" element={<Agenda />} />
        <Route path="pacientes" element={<Patients />} />
        <Route path="pacientes/:id" element={<PatientDetail />} />
        <Route path="servicos" element={<Guard roles={['Admin', 'Recepcao']}><Services /></Guard>} />
        <Route path="insumos" element={<Supplies />} />
        <Route path="caixa" element={<Guard roles={['Admin', 'Recepcao']}><Cash /></Guard>} />
        <Route path="usuarios" element={<Guard roles={['Admin']}><Users /></Guard>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
