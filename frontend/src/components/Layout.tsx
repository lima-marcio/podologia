import { NavLink, Outlet } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { roleLabel } from '../lib/format'
import type { Role } from '../lib/types'

const nav: { to: string; label: string; icon: string; roles?: Role[] }[] = [
  { to: '/', label: 'Painel', icon: '◐' },
  { to: '/agenda', label: 'Agenda', icon: '▦' },
  { to: '/pacientes', label: 'Pacientes', icon: '☺' },
  { to: '/servicos', label: 'Tratamentos', icon: '✚', roles: ['Admin', 'Recepcao'] },
  { to: '/insumos', label: 'Insumos', icon: '◫' },
  { to: '/caixa', label: 'Fluxo de caixa', icon: '$', roles: ['Admin', 'Recepcao'] },
  { to: '/usuarios', label: 'Usuários', icon: '⚙', roles: ['Admin'] },
]

export default function Layout() {
  const { user, logout, hasRole } = useAuth()
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="relative flex flex-col overflow-hidden bg-brand-strong text-canvas lg:sticky lg:top-0 lg:h-screen">
        <div className="pointer-events-none absolute -right-16 -bottom-24 size-64 rounded-full bg-accent/15 blur-2xl" />
        <div className="px-6 pt-7 pb-6">
          <p className="font-display text-2xl leading-tight font-medium">Clínica de<br /><em className="text-accent-soft">Podologia</em></p>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:overflow-visible">
          {nav
            .filter((n) => !n.roles || hasRole(...n.roles))
            .map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === '/'}
                className={({ isActive }) =>
                  `flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                    isActive ? 'bg-canvas text-brand-strong shadow-lg shadow-black/20' : 'text-canvas/70 hover:bg-white/8 hover:text-canvas'
                  }`
                }
              >
                <span className="w-4 text-center opacity-80">{n.icon}</span>
                {n.label}
              </NavLink>
            ))}
        </nav>
        <div className="relative hidden border-t border-white/10 px-6 py-5 lg:block">
          <p className="truncate text-sm font-semibold">{user?.name}</p>
          <p className="text-xs text-canvas/60">{user && roleLabel[user.role]}</p>
          <button onClick={logout} className="mt-3 text-xs font-semibold text-accent-soft hover:underline">
            Sair
          </button>
        </div>
      </aside>
      <main className="min-w-0 px-5 py-8 sm:px-10 lg:py-10">
        <div className="mb-4 flex justify-end lg:hidden">
          <button onClick={logout} className="text-xs font-semibold text-accent">Sair ({user?.name})</button>
        </div>
        <div className="mx-auto max-w-[1400px]">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
