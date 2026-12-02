import { useState } from 'react'
import { Alert, Badge, Button, Empty, Field, Loading, Modal, PageHeader } from '../components/ui'
import { api } from '../lib/api'
import { money } from '../lib/format'
import type { Service } from '../lib/types'
import { isValidDecimal, parseDecimal } from '../lib/number'
import { useData } from '../lib/useData'

const durations = Array.from({ length: 8 }, (_, i) => (i + 1) * 30)

export default function Services() {
  const { data, loading, reload } = useData(() => api.get<Service[]>('/services'), [])
  const [editing, setEditing] = useState<Service | null>(null)

  return (
    <>
      <PageHeader eyebrow="Cadastro" title="Tratamentos e valores">
        <Button onClick={() => setEditing({ id: 0, name: '', description: '', price: 0, durationMinutes: 30, active: true })}>+ Novo tratamento</Button>
      </PageHeader>
      <div className="card overflow-x-auto">
        {loading ? (
          <Loading />
        ) : !data?.length ? (
          <Empty>Nenhum tratamento cadastrado.</Empty>
        ) : (
          <table className="table-base">
            <thead>
              <tr>
                <th>Tratamento</th>
                <th>Duração</th>
                <th className="text-right!">Valor</th>
                <th>Situação</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((s) => (
                <tr key={s.id} className={s.active ? '' : 'opacity-60'}>
                  <td>
                    <p className="font-semibold">{s.name}</p>
                    {s.description && <p className="text-xs text-muted">{s.description}</p>}
                  </td>
                  <td>{s.durationMinutes} min</td>
                  <td className="text-right font-display text-lg text-brand">{money(s.price)}</td>
                  <td>
                    <Badge className={s.active ? 'border-ok/30 bg-ok-soft text-ok' : 'border-line bg-sunken text-muted'}>{s.active ? 'Ativo' : 'Inativo'}</Badge>
                  </td>
                  <td className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => setEditing(s)}>Editar</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {editing && <ServiceForm service={editing} onClose={() => setEditing(null)} onSaved={() => (setEditing(null), reload())} />}
    </>
  )
}

function ServiceForm({ service, onClose, onSaved }: { service: Service; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ ...service, price: String(service.price) })
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    setError(null)
    try {
      const body = { ...f, price: parseDecimal(f.price) }
      if (service.id) await api.put(`/services/${service.id}`, body)
      else await api.post('/services', body)
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar.')
    }
  }

  const remove = async () => {
    if (!confirm('Excluir este tratamento?')) return
    try {
      await api.del(`/services/${service.id}`)
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao excluir.')
    }
  }

  return (
    <Modal
      title={service.id ? 'Editar tratamento' : 'Novo tratamento'}
      onClose={onClose}
      footer={
        <>
          {service.id > 0 && <Button variant="danger" size="sm" className="mr-auto" onClick={remove}>Excluir</Button>}
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={save} disabled={!f.name.trim() || !isValidDecimal(f.price)}>Salvar</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome *" className="sm:col-span-2">
          <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus />
        </Field>
        <Field label="Descrição" className="sm:col-span-2">
          <textarea className="input" value={f.description ?? ''} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </Field>
        <Field label="Valor (R$) *">
          <input className="input" inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
        </Field>
        <Field label="Duração *">
          <select className="input" value={f.durationMinutes} onChange={(e) => setF({ ...f, durationMinutes: Number(e.target.value) })}>
            {durations.map((d) => (
              <option key={d} value={d}>{d} min</option>
            ))}
          </select>
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Ativo
        </label>
      </div>
      {error && <div className="mt-4"><Alert>{error}</Alert></div>}
    </Modal>
  )
}
