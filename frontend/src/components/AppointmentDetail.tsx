import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { PatientAlerts } from './PatientAlerts'
import { api } from '../lib/api'
import { fmtTime, fmtWeekday, money, parseLocal, qty, statusLabel, statusTone } from '../lib/format'
import type { Appointment, AppointmentStatus, Professional, Supply } from '../lib/types'
import { parseDecimal } from '../lib/number'
import { useData } from '../lib/useData'
import { AppointmentForm } from './AppointmentForm'
import { Alert, Badge, Button, Field, Modal } from './ui'

const num = parseDecimal

interface Line {
  supplyId: number | ''
  quantity: string
}

export function AppointmentDetail({
  appointment: a,
  professionals,
  onClose,
  onChanged,
}: {
  appointment: Appointment
  professionals: Professional[]
  onClose: () => void
  onChanged: () => void
}) {
  const { hasRole } = useAuth()
  const staff = hasRole('Admin', 'Recepcao')
  const open = a.status === 'Scheduled' || a.status === 'Confirmed'
  const [mode, setMode] = useState<'view' | 'complete' | 'edit'>('view')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [lines, setLines] = useState<Line[]>([{ supplyId: '', quantity: '1' }])
  const [followUp, setFollowUp] = useState('')
  const supplies = useData(() => (mode === 'complete' ? api.get<Supply[]>('/supplies?activeOnly=true') : Promise.resolve([])), [mode])

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro.')
    } finally {
      setBusy(false)
    }
  }

  const setStatus = (status: AppointmentStatus) => run(() => api.post(`/appointments/${a.id}/status`, { status }))

  const complete = () =>
    run(() =>
      api.post(`/appointments/${a.id}/complete`, {
        supplies: lines
          .filter((l) => l.supplyId !== '')
          .map((l) => ({ supplyId: l.supplyId, quantity: num(l.quantity) })),
        followUp: followUp || null,
      }),
    )

  const supplyById = (id: number | '') => supplies.data?.find((s) => s.id === id)
  const suppliesCost = lines.reduce((sum, l) => sum + (supplyById(l.supplyId)?.unitCost ?? 0) * (num(l.quantity) || 0), 0)

  if (mode === 'edit')
    return (
      <AppointmentForm
        initial={{ id: a.id, start: a.start, professionalId: a.professionalId, patientId: a.patientId, serviceId: a.serviceId, notes: a.notes }}
        professionals={professionals}
        onClose={() => setMode('view')}
        onSaved={onChanged}
      />
    )

  return (
    <Modal
      title={mode === 'complete' ? 'Concluir atendimento' : 'Consulta'}
      onClose={onClose}
      wide={mode === 'complete'}
      footer={
        mode === 'complete' ? (
          <>
            <Button variant="ghost" onClick={() => setMode('view')}>Voltar</Button>
            <Button variant="accent" onClick={complete} disabled={busy || lines.some((l) => l.supplyId !== '' && !(num(l.quantity) > 0))}>Confirmar conclusão</Button>
          </>
        ) : (
          <>
            {staff && a.status !== 'Completed' && (
              <Button
                variant="danger"
                size="sm"
                className="mr-auto"
                onClick={() => confirm('Excluir esta consulta definitivamente?') && run(() => api.del(`/appointments/${a.id}`))}
              >
                Excluir
              </Button>
            )}
            <Button variant="ghost" onClick={onClose}>Fechar</Button>
          </>
        )
      }
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <Link to={`/pacientes/${a.patientId}`} className="font-display text-2xl hover:text-brand hover:underline">
            {a.patientName}
          </Link>
          <p className="mt-1 text-sm text-muted">
            {fmtWeekday(parseLocal(a.start))} · {fmtTime(a.start)}–{fmtTime(a.end)}
          </p>
          <p className="text-sm">
            {a.serviceName} com <strong>{a.professionalName}</strong>
          </p>
          {a.patientPhone && <p className="text-sm text-muted">Tel.: {a.patientPhone}</p>}
          <div className="mt-2">
            <PatientAlerts patientId={a.patientId} />
          </div>
        </div>
        <div className="text-right">
          <Badge className={statusTone[a.status]}>{statusLabel[a.status]}</Badge>
          <p className="mt-2 font-display text-2xl text-brand">{money(a.price)}</p>
        </div>
      </div>

      {a.notes && <p className="mb-4 rounded-lg bg-canvas px-3 py-2 text-sm">{a.notes}</p>}

      {mode === 'view' && (
        <>
          {a.supplies.length > 0 && (
            <div className="mb-4">
              <p className="label">Insumos usados</p>
              <ul className="text-sm">
                {a.supplies.map((s) => (
                  <li key={s.supplyId} className="flex justify-between border-b border-line/60 py-1">
                    <span>{s.supplyName} · {qty(s.quantity)} {s.unit}</span>
                    <span>{money(s.quantity * s.unitCost)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-right text-xs text-muted">Custo de insumos: {money(a.suppliesCost)}</p>
            </div>
          )}
          {open && (
            <div className="flex flex-wrap gap-2">
              <Button variant="accent" onClick={() => setMode('complete')}>Concluir atendimento</Button>
              {a.status === 'Scheduled' && (
                <Button variant="secondary" onClick={() => setStatus('Confirmed')} disabled={busy}>Confirmar presença</Button>
              )}
              {staff && <Button variant="secondary" onClick={() => setMode('edit')}>Remarcar / editar</Button>}
              <Button variant="secondary" onClick={() => setStatus('NoShow')} disabled={busy}>Faltou</Button>
              <Button variant="secondary" onClick={() => setStatus('Canceled')} disabled={busy}>Cancelar consulta</Button>
            </div>
          )}
          {(a.status === 'Canceled' || a.status === 'NoShow') && (
            <Button variant="secondary" onClick={() => setStatus('Scheduled')} disabled={busy}>Reativar consulta</Button>
          )}
        </>
      )}

      {mode === 'complete' && (
        <div className="space-y-4">
          <div>
            <p className="label">Insumos usados nesta consulta</p>
            <div className="space-y-2">
              {lines.map((l, i) => {
                const s = supplyById(l.supplyId)
                return (
                  <div key={i} className="grid grid-cols-[1fr_110px_auto] items-center gap-2">
                    <select
                      className="input"
                      value={l.supplyId}
                      onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, supplyId: e.target.value ? Number(e.target.value) : '' } : x)))}
                    >
                      <option value="">Selecione o insumo…</option>
                      {supplies.data?.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} · estoque {qty(s.stockQuantity)} {s.unit} · {money(s.unitCost)}/{s.unit}
                        </option>
                      ))}
                    </select>
                    <input
                      className="input"
                      inputMode="decimal"
                      value={l.quantity}
                      onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, quantity: e.target.value } : x)))}
                      placeholder={s?.unit ?? 'qtd'}
                    />
                    <button className="px-2 text-muted hover:text-danger" onClick={() => setLines(lines.filter((_, j) => j !== i))}>✕</button>
                  </div>
                )
              })}
            </div>
            <div className="mt-2 flex items-center justify-between">
              <Button size="sm" variant="ghost" onClick={() => setLines([...lines, { supplyId: '', quantity: '1' }])}>+ Adicionar insumo</Button>
              <span className="text-xs text-muted">Custo estimado: {money(suppliesCost)}</span>
            </div>
          </div>
          <Field label="Acompanhamento (opcional)">
            <textarea className="input min-h-24" value={followUp} onChange={(e) => setFollowUp(e.target.value)} placeholder="Evolução, conduta, orientações ao paciente…" />
          </Field>
          <p className="text-xs text-muted">
            Ao concluir, o valor de {money(a.price)} entra no caixa e os insumos são baixados do estoque.
          </p>
        </div>
      )}

      {error && <div className="mt-4"><Alert>{error}</Alert></div>}
    </Modal>
  )
}
