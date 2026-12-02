import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, ApiError, setUnauthorizedHandler, tokenStore } from '../lib/api'
import type { Role, User } from '../lib/types'

interface AuthState {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
  hasRole: (...roles: Role[]) => boolean
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(() => !!tokenStore.get())

  const logout = useCallback(() => {
    tokenStore.clear()
    setUser(null)
  }, [])

  const [offline, setOffline] = useState(false)

  const restore = useCallback(() => {
    if (!tokenStore.get()) return
    setLoading(true)
    setOffline(false)
    api
      .get<User>('/auth/me')
      .then(setUser)
      .catch((e) => (e instanceof ApiError && e.status === 401 ? logout() : setOffline(true)))
      .finally(() => setLoading(false))
  }, [logout])

  useEffect(() => {
    setUnauthorizedHandler(logout)
    restore()
  }, [logout, restore])

  const login = useCallback(async (email: string, password: string) => {
    const r = await api.post<{ token: string; user: User }>('/auth/login', { email, password })
    tokenStore.set(r.token)
    setUser(r.user)
  }, [])

  const value = useMemo<AuthState>(
    () => ({ user, loading, login, logout, hasRole: (...roles) => !!user && roles.includes(user.role) }),
    [user, loading, login, logout],
  )
  if (offline && !user)
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="font-display text-2xl">Não foi possível conectar ao servidor.</p>
        <div className="flex gap-2">
          <button onClick={restore} className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-canvas">Tentar novamente</button>
          <button onClick={() => (setOffline(false), logout())} className="rounded-lg px-4 py-2 text-sm font-semibold text-muted">Sair</button>
        </div>
      </div>
    )
  return <AuthContext value={value}>{children}</AuthContext>
}

export function useAuth() {
  const ctx = use(AuthContext)
  if (!ctx) throw new Error('useAuth fora do AuthProvider')
  return ctx
}
