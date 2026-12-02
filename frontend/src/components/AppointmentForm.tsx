import { useEffect, useMemo, useState } from 'react'
import { api, qs } from '../lib/api'
import { money, SLOTS } from '../lib/format'
import type { Patient, Professional, Service } from '../lib/types'
import { useData } from '../lib/useData'
import { Alert, Button, Field, Modal } from './ui'

interface Props {
  initial: { start: string; professionalId: number; patientId?: number; serviceId?: number; notes?: string | null; id?: number }
  professionals: Professional[]
  onClose: () => void
  onSaved: () => void
}

export function AppointmentForm({ initial, professionals, onClose, onSaved }: Props) {
  const [filter, setFilter] = useState('')
  const [term, setTerm] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setTerm(filter.trim()), 300)
    return () => clearTimeout(t)
  }, [filter])
  // Busca no servidor (o servidor limita o resultado); o paciente já escolhido é sempre mantido na lista.
  const patients = useData(async () => {
    const list = await api.get<Patient[]>(`/patients${qs({ search: term })}`)
    if (initial.patientId && !list.some((p) => p.id === initial.patientId)) {
      const current = await api.get<Patient>(`/patients/${initial.patientId}`).catch(() => null)
      if (current) list.unshift(current)
    }
    return list
  }, [term, initial.patientId])
  const services = useData(() => api.get<Service[]>('/services'), [])
  const [patientId, setPatientId] = useState<number | ''>(initial.patientId ?? '')
  const [serviceId, setServiceId] = useState<number | ''>(initial.serviceId ?? '')
  const [professionalId, setProfessionalId] = useState(initial.professionalId)
  const [day, setDay] = useState(initial.start.slice(0, 10))
  const [time, setTime] = useState(initial.start.slice(11, 16))
  const [notes, setNotes] = useState(initial.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Mantém o paciente selecionado visível mesmo quando uma nova busca não o retorna.
  const [picked, setPicked] = useState<Patient | null>(null)
  const filtered = useMemo(() => {
    const list = patients.data ?? []
    return picked && !list.some((p) => p.id === picked.id) ? [picked, ...list] : list
  }, [patients.data, picked])

  const activeServices = (services.data ?? []).filter((s) => s.active || s.id === initial.serviceId)
  const service = activeServices.find((s) => s.id === serviceId)

  const save = async () => {
    setSaving(true)
    setError(null)
    const body = { patientId, professionalId, serviceId, start: `${day}T${time}:00`, notes: notes || null }
    try {
      if (initial.id) await api.put(`/appointments/${initial.id}`, body)
      else await api.post('/appointments', body)
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      title={initial.id ? 'Remarcar / editar consulta' : 'Nova consulta'}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={save} disabled={saving || !patientId || !serviceId}>{saving ? 'Salvando…' : 'Salvar'}</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <span className="label">Paciente *</span>
          <div className="grid gap-2 sm:grid-cols-[200px_1fr]">
            <input className="input" placeholder="Buscar nome, CPF, telefone…" value={filter} onChange={(e) => setFilter(e.target.value)} />
            <select
              className="input"
              value={patientId}
              onChange={(e) => {
                const id = e.target.value ? Number(e.target.value) : ''
                setPatientId(id)
                setPicked(filtered.find((p) => p.id === id) ?? null)
              }}
            >
              <option value="">Selecione…</option>
              {filtered.map((p) => (
                <option key={p.id} value={p.id}>{p.name}{p.phone ? ` · ${p.phone}` : ''}</option>
              ))}
            </select>
          </div>
        </div>
        <Field label="Tratamento *">
          <select className="input" value={serviceId} onChange={(e) => setServiceId(e.target.value ? Number(e.target.value) : '')}>
            <option value="">Selecione…</option>
            {activeServices.map((s) => (
              <option key={s.id} value={s.id}>{s.name} · {s.durationMinutes} min · {money(s.price)}</option>
            ))}
          </select>
        </Field>
        <Field label="Profissional *">
          <select className="input" value={professionalId} onChange={(e) => setProfessionalId(Number(e.target.value))}>
            {professionals.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Data *">
          <input className="input" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
        </Field>
        <Field label="Horário *">
          <select className="input" value={time} onChange={(e) => setTime(e.target.value)}>
            {SLOTS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Observações" className="sm:col-span-2">
          <textarea className="input min-h-16" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </div>
      {service && (
        <p className="mt-3 text-xs text-muted">
          Duração de {service.durationMinutes} min ({service.durationMinutes / 30} horário(s) de 30 min) · valor {money(service.price)}
        </p>
      )}
      {error && <div className="mt-4"><Alert>{error}</Alert></div>}
    </Modal>
  )
}
