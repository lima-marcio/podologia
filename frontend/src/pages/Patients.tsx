import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { Button, Empty, Loading, PageHeader } from '../components/ui'
import { PatientForm } from '../components/PatientForm'
import { api, qs } from '../lib/api'
import { age, fmtDate } from '../lib/format'
import type { Patient } from '../lib/types'
import { useData } from '../lib/useData'

export default function Patients() {
  const { hasRole } = useAuth()
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  const [editing, setEditing] = useState<Patient | null | 'new'>(null)
  const { data, loading, reload } = useData(() => api.get<Patient[]>(`/patients${qs({ search: term })}`), [term])
  const canEdit = hasRole('Admin', 'Recepcao')

  return (
    <>
      <PageHeader eyebrow="Cadastro" title="Pacientes">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setTerm(search)
          }}
          className="flex gap-2"
        >
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nome, CPF ou telefone" className="input w-64" />
          <Button variant="secondary" type="submit">Buscar</Button>
        </form>
        {canEdit && <Button onClick={() => setEditing('new')}>+ Novo paciente</Button>}
      </PageHeader>

      <div className="card overflow-x-auto">
        {loading ? (
          <Loading />
        ) : !data?.length ? (
          <Empty>Nenhum paciente encontrado.</Empty>
        ) : (
          <table className="table-base">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Telefone</th>
                <th>CPF</th>
                <th>Nascimento</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link to={`/pacientes/${p.id}`} className="font-semibold text-brand hover:underline">{p.name}</Link>
                  </td>
                  <td>{p.phone || '—'}</td>
                  <td>{p.cpf || '—'}</td>
                  <td>
                    {fmtDate(p.birthDate)} {age(p.birthDate) !== null && <span className="text-muted">({age(p.birthDate)} anos)</span>}
                  </td>
                  <td className="text-right">
                    {canEdit && (
                      <Button size="sm" variant="ghost" onClick={() => setEditing(p)}>Editar</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {editing && (
        <PatientForm
          patient={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            reload()
          }}
        />
      )}
    </>
  )
}
