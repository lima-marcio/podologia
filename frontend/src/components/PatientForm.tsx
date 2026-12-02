import { useState } from 'react'
import { api } from '../lib/api'
import type { Patient } from '../lib/types'
import { Alert, Button, Field, Modal } from './ui'

export function PatientForm({ patient, onClose, onSaved }: { patient: Patient | null; onClose: () => void; onSaved: (p: Patient) => void }) {
  const [form, setForm] = useState({
    name: patient?.name ?? '',
    cpf: patient?.cpf ?? '',
    phone: patient?.phone ?? '',
    email: patient?.email ?? '',
    birthDate: patient?.birthDate ?? '',
    address: patient?.address ?? '',
    clinicalNotes: patient?.clinicalNotes ?? '',
  })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value })

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      const body = { ...form, birthDate: form.birthDate || null }
      const saved = patient ? await api.put<Patient>(`/patients/${patient.id}`, body) : await api.post<Patient>('/patients', body)
      onSaved(saved)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      title={patient ? 'Editar paciente' : 'Novo paciente'}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={save} disabled={saving || !form.name.trim()}>{saving ? 'Salvando…' : 'Salvar'}</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-6">
        <Field label="Nome completo *" className="sm:col-span-4">
          <input className="input" value={form.name} onChange={set('name')} autoFocus />
        </Field>
        <Field label="Nascimento" className="sm:col-span-2">
          <input className="input" type="date" value={form.birthDate} onChange={set('birthDate')} />
        </Field>
        <Field label="CPF" className="sm:col-span-2">
          <input className="input" value={form.cpf} onChange={set('cpf')} />
        </Field>
        <Field label="Telefone" className="sm:col-span-2">
          <input className="input" value={form.phone} onChange={set('phone')} />
        </Field>
        <Field label="E-mail" className="sm:col-span-2">
          <input className="input" type="email" value={form.email} onChange={set('email')} />
        </Field>
        <Field label="Endereço" className="sm:col-span-6">
          <input className="input" value={form.address} onChange={set('address')} />
        </Field>
        <Field label="Observações clínicas (diabetes, alergias, medicamentos…)" className="sm:col-span-6">
          <textarea className="input min-h-24" value={form.clinicalNotes} onChange={set('clinicalNotes')} />
        </Field>
      </div>
      {error && <div className="mt-4"><Alert>{error}</Alert></div>}
    </Modal>
  )
}
