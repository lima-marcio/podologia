import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { AnamnesisSection } from '../components/AnamnesisSection'
import { PatientAlerts } from '../components/PatientAlerts'
import { PatientForm } from '../components/PatientForm'
import { Alert, Badge, Button, Empty, Loading, PageHeader } from '../components/ui'
import { api } from '../lib/api'
import { age, fmtDate, fmtDateTime, money, qty, statusLabel, statusTone } from '../lib/format'
import type { Appointment, FollowUp, Patient } from '../lib/types'
import { useData } from '../lib/useData'

export default function PatientDetail() {
  const { id } = useParams()
  const { hasRole, user } = useAuth()
  const [editing, setEditing] = useState(false)
  const [alertsKey, setAlertsKey] = useState(0)
  const [note, setNote] = useState('')
  const [noteError, setNoteError] = useState<string | null>(null)
  const patient = useData(() => api.get<Patient>(`/patients/${id}`), [id])
  const history = useData(() => api.get<{ appointments: Appointment[]; followUps: FollowUp[] }>(`/patients/${id}/history`), [id])
  const upcoming = useData(() => api.get<Appointment[]>(`/appointments/upcoming?patientId=${id}`), [id])
  const canWriteFollowUp = hasRole('Admin', 'Profissional')

  const addNote = async () => {
    setNoteError(null)
    try {
      await api.post('/followups', { patientId: Number(id), description: note })
      setNote('')
      history.reload()
    } catch (e) {
      setNoteError(e instanceof Error ? e.message : 'Erro ao salvar.')
    }
  }

  const removeNote = async (f: FollowUp) => {
    if (!confirm('Excluir este acompanhamento?')) return
    await api.del(`/followups/${f.id}`)
    history.reload()
  }

  if (patient.loading) return <Loading />
  if (patient.error || !patient.data) return <Alert>{patient.error ?? 'Paciente não encontrado.'}</Alert>
  const p = patient.data
  const a = age(p.birthDate)
  const past = history.data?.appointments.filter((x) => x.status === 'Completed') ?? []

  return (
    <>
      <Link to="/pacientes" className="mb-3 inline-block text-sm font-semibold text-muted hover:text-brand">← Pacientes</Link>
      <PageHeader eyebrow={`Paciente nº ${p.id}`} title={p.name}>
        {hasRole('Admin', 'Recepcao') && <Button variant="secondary" onClick={() => setEditing(true)}>Editar cadastro</Button>}
        {hasRole('Admin', 'Recepcao') && (
          <Link to={`/agenda?paciente=${p.id}`}>
            <Button>Agendar consulta</Button>
          </Link>
        )}
      </PageHeader>
      <div className="-mt-3 mb-6">
        <PatientAlerts patientId={p.id} refreshKey={alertsKey} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[340px_1fr]">
        <aside className="space-y-6">
          <section className="card p-6">
            <dl className="space-y-3 text-sm">
              {[
                ['Telefone', p.phone],
                ['E-mail', p.email],
                ['CPF', p.cpf],
                ['Nascimento', p.birthDate ? `${fmtDate(p.birthDate)}${a !== null ? ` · ${a} anos` : ''}` : null],
                ['Endereço', p.address],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="label">{k}</dt>
                  <dd>{v || '—'}</dd>
                </div>
              ))}
            </dl>
            {p.clinicalNotes && (
              <div className="mt-5 rounded-xl border border-accent/25 bg-accent-soft/60 p-4 text-sm">
                <p className="label text-accent!">Observações clínicas</p>
                <p className="whitespace-pre-line">{p.clinicalNotes}</p>
              </div>
            )}
          </section>

          <section className="card">
            <h2 className="border-b border-line px-6 py-4 text-xl">Próximas consultas</h2>
            {!upcoming.data?.length ? (
              <Empty>Nenhuma consulta agendada.</Empty>
            ) : (
              <ul className="divide-y divide-line/70">
                {upcoming.data.map((x) => (
                  <li key={x.id} className="px-6 py-3 text-sm">
                    <p className="font-semibold text-brand">{fmtDateTime(x.start)}</p>
                    <p className="text-xs text-muted">{x.serviceName} · {x.professionalName}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>

        <div className="space-y-6">
          {hasRole('Admin', 'Profissional') && <AnamnesisSection patientId={p.id} onSaved={() => setAlertsKey((k) => k + 1)} />}

          <section className="card">
            <h2 className="border-b border-line px-6 py-4 text-xl">Acompanhamentos</h2>
            {canWriteFollowUp && (
              <div className="space-y-2 border-b border-line bg-canvas/40 px-6 py-4">
                <textarea
                  className="input min-h-20"
                  placeholder="Registrar evolução, conduta, orientações…"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                {noteError && <Alert>{noteError}</Alert>}
                <div className="flex justify-end">
                  <Button size="sm" onClick={addNote} disabled={!note.trim()}>Registrar acompanhamento</Button>
                </div>
              </div>
            )}
            {history.loading ? (
              <Loading />
            ) : !history.data?.followUps.length ? (
              <Empty>Nenhum acompanhamento registrado.</Empty>
            ) : (
              <ol className="relative space-y-5 px-6 py-5">
                {history.data.followUps.map((f) => (
                  <li key={f.id} className="relative border-l-2 border-brand-soft pl-5">
                    <span className="absolute top-1 -left-[7px] size-3 rounded-full border-2 border-surface bg-accent" />
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-xs font-bold text-brand">
                        {fmtDateTime(f.date)} · {f.professionalName}
                      </p>
                      {(user?.role === 'Admin' || f.professionalId === user?.id) && (
                        <button onClick={() => removeNote(f)} className="text-xs text-muted hover:text-danger">excluir</button>
                      )}
                    </div>
                    <p className="mt-1 text-sm whitespace-pre-line">{f.description}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="card overflow-x-auto">
            <h2 className="border-b border-line px-6 py-4 text-xl">Histórico de tratamentos</h2>
            {!history.data?.appointments.length ? (
              <Empty>Sem consultas.</Empty>
            ) : (
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Tratamento</th>
                    <th>Profissional</th>
                    <th>Status</th>
                    <th>Insumos usados</th>
                    <th className="text-right!">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {history.data.appointments.map((x) => (
                    <tr key={x.id}>
                      <td className="whitespace-nowrap">{fmtDateTime(x.start)}</td>
                      <td>{x.serviceName}</td>
                      <td>{x.professionalName}</td>
                      <td><Badge className={statusTone[x.status]}>{statusLabel[x.status]}</Badge></td>
                      <td className="text-xs text-muted">
                        {x.supplies.length ? x.supplies.map((s) => `${s.supplyName} (${qty(s.quantity)} ${s.unit})`).join(', ') : '—'}
                      </td>
                      <td className="text-right font-semibold">{money(x.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {past.length > 0 && (
              <p className="px-6 py-3 text-right text-xs text-muted">
                {past.length} atendimento(s) concluído(s) · total {money(past.reduce((s, x) => s + x.price, 0))}
              </p>
            )}
          </section>
        </div>
      </div>

      {editing && (
        <PatientForm
          patient={p}
          onClose={() => setEditing(false)}
          onSaved={(np) => {
            setEditing(false)
            patient.setData(np)
          }}
        />
      )}
    </>
  )
}
