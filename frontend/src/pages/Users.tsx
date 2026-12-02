import { useState } from 'react'
import { Alert, Badge, Button, Field, Loading, Modal, PageHeader } from '../components/ui'
import { api } from '../lib/api'
import { roleLabel, weekdayShort } from '../lib/format'
import type { Role, User } from '../lib/types'
import { useData } from '../lib/useData'

export default function Users() {
  const { data, loading, reload } = useData(() => api.get<User[]>('/users'), [])
  const [editing, setEditing] = useState<User | null>(null)

  return (
    <>
      <PageHeader eyebrow="Equipe" title="Usuários">
        <Button onClick={() => setEditing({ id: 0, name: '', email: '', role: 'Profissional', active: true, workDays: [1, 2, 3, 4, 5] })}>+ Novo usuário</Button>
      </PageHeader>
      <div className="card overflow-x-auto">
        {loading ? (
          <Loading />
        ) : (
          <table className="table-base">
            <thead>
              <tr>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Perfil</th>
                <th>Dias de atendimento</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data?.map((u) => (
                <tr key={u.id} className={u.active ? '' : 'opacity-50'}>
                  <td className="font-semibold">{u.name} {!u.active && <Badge className="border-line bg-sunken text-muted">inativo</Badge>}</td>
                  <td>{u.email}</td>
                  <td>{roleLabel[u.role]}</td>
                  <td>
                    {u.role === 'Profissional' ? (
                      <div className="flex gap-1">
                        {weekdayShort.map((w, i) => (
                          <span key={w} className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${u.workDays.includes(i) ? 'bg-brand text-canvas' : 'bg-sunken text-muted/60'}`}>
                            {w}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => setEditing(u)}>Editar</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {editing && <UserForm user={editing} onClose={() => setEditing(null)} onSaved={() => (setEditing(null), reload())} />}
    </>
  )
}

function UserForm({ user, onClose, onSaved }: { user: User; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ ...user, password: '' })
  const [error, setError] = useState<string | null>(null)

  const toggleDay = (d: number) =>
    setF({ ...f, workDays: f.workDays.includes(d) ? f.workDays.filter((x) => x !== d) : [...f.workDays, d].sort() })

  const save = async () => {
    setError(null)
    try {
      const body = { name: f.name, email: f.email, role: f.role, active: f.active, workDays: f.workDays, password: f.password || null }
      if (user.id) await api.put(`/users/${user.id}`, body)
      else await api.post('/users', body)
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar.')
    }
  }

  return (
    <Modal
      title={user.id ? 'Editar usuário' : 'Novo usuário'}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={save}>Salvar</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome *" className="sm:col-span-2">
          <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus />
        </Field>
        <Field label="E-mail *">
          <input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </Field>
        <Field label={user.id ? 'Nova senha (opcional)' : 'Senha * (mín. 6)'}>
          <input className="input" type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        </Field>
        <Field label="Perfil">
          <select className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>
            {(Object.keys(roleLabel) as Role[]).map((r) => (
              <option key={r} value={r}>{roleLabel[r]}</option>
            ))}
          </select>
        </Field>
        <label className="flex items-center gap-2 self-end pb-2 text-sm">
          <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Ativo
        </label>
        {f.role === 'Profissional' && (
          <div className="sm:col-span-2">
            <span className="label">Dias de atendimento</span>
            <div className="flex flex-wrap gap-1.5">
              {weekdayShort.map((w, i) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => toggleDay(i)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                    f.workDays.includes(i) ? 'border-brand bg-brand text-canvas' : 'border-line bg-surface text-muted hover:border-brand/40'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      {error && <div className="mt-4"><Alert>{error}</Alert></div>}
    </Modal>
  )
}
