import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { AppointmentDetail } from '../components/AppointmentDetail'
import { AppointmentForm } from '../components/AppointmentForm'
import { MiniCalendar } from '../components/MiniCalendar'
import { Button, PageHeader } from '../components/ui'
import { api, qs } from '../lib/api'
import { addDays, fmtTime, fmtWeekday, parseLocal, sameDay, SLOTS, startOfDay, startOfWeek, statusTone, toDateKey, toLocalIso, weekdayShort } from '../lib/format'
import type { Appointment, Professional } from '../lib/types'
import { useData } from '../lib/useData'

const ROW = 46

interface Column {
  key: string
  date: Date
  professional: Professional
  title: string
  subtitle?: string
  works: boolean
}

export default function Agenda() {
  const { user, hasRole } = useAuth()
  const [params, setParams] = useSearchParams()
  const isProf = user?.role === 'Profissional'
  const canBook = hasRole('Admin', 'Recepcao')
  const [date, setDate] = useState(() => startOfDay(new Date()))
  const [profFilter, setProfFilter] = useState<number | 'all'>(isProf ? user!.id : 'all')
  const [showCanceled, setShowCanceled] = useState(false)
  const [newSlot, setNewSlot] = useState<{ start: string; professionalId: number } | null>(null)
  const [selected, setSelected] = useState<Appointment | null>(null)
  const presetPatient = params.get('paciente') ? Number(params.get('paciente')) : undefined

  const pros = useData(() => api.get<Professional[]>('/professionals'), [])
  const professionals = useMemo(
    () => (isProf ? (pros.data ?? []).filter((p) => p.id === user!.id) : (pros.data ?? [])),
    [pros.data, isProf, user],
  )
  const single = profFilter !== 'all' ? professionals.find((p) => p.id === profFilter) : undefined
  const weekMode = !!single

  const range = useMemo(() => {
    const from = weekMode ? startOfWeek(date) : date
    return { from, to: addDays(from, weekMode ? 7 : 1) }
  }, [date, weekMode])

  const appts = useData(
    () =>
      api.get<Appointment[]>(
        `/appointments${qs({ from: toLocalIso(range.from), to: toLocalIso(range.to), professionalId: profFilter === 'all' ? undefined : profFilter })}`,
      ),
    [range.from.getTime(), range.to.getTime(), profFilter],
  )

  const columns: Column[] = useMemo(() => {
    if (single)
      return Array.from({ length: 7 }, (_, i) => {
        const d = addDays(range.from, i)
        return {
          key: toDateKey(d),
          date: d,
          professional: single,
          title: `${weekdayShort[d.getDay()]} ${d.getDate()}`,
          works: single.workDays.includes(d.getDay()),
        }
      })
    return professionals.map((p) => ({
      key: String(p.id),
      date,
      professional: p,
      title: p.name,
      subtitle: p.workDays.includes(date.getDay()) ? undefined : 'não atende',
      works: p.workDays.includes(date.getDay()),
    }))
  }, [single, professionals, range.from, date])

  const visible = (appts.data ?? []).filter((a) => showCanceled || (a.status !== 'Canceled' && a.status !== 'NoShow'))

  const colFor = (a: Appointment) =>
    columns.findIndex((c) => c.professional.id === a.professionalId && sameDay(c.date, parseLocal(a.start)))

  const slotIndex = (iso: string) => {
    const d = parseLocal(iso)
    return (d.getHours() * 60 + d.getMinutes() - 360) / 30
  }

  const occupied = useMemo(() => {
    const set = new Set<string>()
    for (const a of appts.data ?? []) {
      if (a.status === 'Canceled' || a.status === 'NoShow') continue
      const c = colFor(a)
      const s = slotIndex(a.start)
      const e = slotIndex(a.end)
      for (let i = s; i < e; i++) set.add(`${c}:${i}`)
    }
    return set
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appts.data, columns])

  const step = weekMode ? 7 : 1
  const refresh = () => {
    appts.reload()
  }

  return (
    <>
      <PageHeader eyebrow={weekMode ? `Semana de ${range.from.toLocaleDateString('pt-BR')}` : fmtWeekday(date)} title="Agenda">
        <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-1">
          <Button size="sm" variant="ghost" onClick={() => setDate(addDays(date, -step))}>←</Button>
          <Button size="sm" variant="ghost" onClick={() => setDate(startOfDay(new Date()))}>Hoje</Button>
          <Button size="sm" variant="ghost" onClick={() => setDate(addDays(date, step))}>→</Button>
        </div>
        {!isProf && (
          <select
            className="input w-56"
            value={profFilter}
            onChange={(e) => setProfFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
          >
            <option value="all">Todos os profissionais (dia)</option>
            {professionals.map((p) => (
              <option key={p.id} value={p.id}>{p.name} (semana)</option>
            ))}
          </select>
        )}
        <label className="flex items-center gap-2 text-xs font-semibold text-muted">
          <input type="checkbox" checked={showCanceled} onChange={(e) => setShowCanceled(e.target.checked)} />
          Mostrar canceladas/faltas
        </label>
      </PageHeader>

      {presetPatient && canBook && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-accent/30 bg-accent-soft px-4 py-2.5 text-sm">
          <span>Escolha um horário livre na grade para agendar o paciente selecionado.</span>
          <button className="text-xs font-bold text-accent" onClick={() => setParams({})}>cancelar</button>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[260px_1fr]">
        <aside className="space-y-4">
          <MiniCalendar value={date} onChange={setDate} workDays={single?.workDays} />
          <div className="card space-y-2 p-4 text-xs">
            <p className="label">Legenda</p>
            {(['Scheduled', 'Confirmed', 'Completed', 'NoShow'] as const).map((s) => (
              <div key={s} className="flex items-center gap-2">
                <span className={`size-3 rounded border ${statusTone[s]}`} />
                {{ Scheduled: 'Agendada', Confirmed: 'Confirmada', Completed: 'Concluída', NoShow: 'Faltou' }[s]}
              </div>
            ))}
            <div className="flex items-center gap-2">
              <span className="size-3 rounded border border-line bg-[repeating-linear-gradient(45deg,var(--color-sunken),var(--color-sunken)_3px,transparent_3px,transparent_6px)]" />
              Sem atendimento
            </div>
          </div>
        </aside>

        <div className="card overflow-x-auto">
          {columns.length === 0 ? (
            <p className="p-10 text-center text-sm text-muted">
              Nenhum profissional ativo. Cadastre profissionais em Usuários (perfil “Profissional”).
            </p>
          ) : (
            <div
              className="relative grid min-w-fit"
              style={{
                gridTemplateColumns: `64px repeat(${columns.length}, minmax(${weekMode ? 104 : 150}px, 1fr))`,
                gridTemplateRows: `52px repeat(${SLOTS.length}, ${ROW}px)`,
              }}
            >
              <div className="sticky left-0 z-20 border-b border-line bg-surface" />
              {columns.map((c, i) => (
                <div
                  key={c.key}
                  style={{ gridColumn: i + 2, gridRow: 1 }}
                  className={`sticky top-0 z-10 border-b border-l border-line px-3 py-2 ${
                    sameDay(c.date, new Date()) && weekMode ? 'bg-brand-soft' : 'bg-surface'
                  }`}
                >
                  <p className="truncate text-sm font-bold">{c.title}</p>
                  <p className="text-[11px] text-muted">{c.subtitle ?? (c.works ? 'atende' : 'não atende')}</p>
                </div>
              ))}

              {SLOTS.map((slot, r) => (
                <div
                  key={slot}
                  style={{ gridColumn: 1, gridRow: r + 2 }}
                  className={`sticky left-0 z-10 bg-surface pr-2 text-right text-[11px] font-semibold text-muted ${slot.endsWith(':00') ? 'border-t border-line' : ''}`}
                >
                  <span className="relative top-0.5">{slot.endsWith(':00') ? slot : ''}</span>
                </div>
              ))}

              {columns.map((c, ci) =>
                SLOTS.map((slot, r) => {
                  const busy = occupied.has(`${ci}:${r}`)
                  const clickable = c.works && canBook && !busy
                  return (
                    <div
                      key={`${c.key}-${slot}`}
                      style={{ gridColumn: ci + 2, gridRow: r + 2 }}
                      onClick={() => {
                        if (!clickable) return
                        const [h, m] = slot.split(':').map(Number)
                        const d = new Date(c.date.getFullYear(), c.date.getMonth(), c.date.getDate(), h, m)
                        setNewSlot({ start: toLocalIso(d), professionalId: c.professional.id })
                      }}
                      className={`group border-l border-line ${slot.endsWith(':00') ? 'border-t border-t-line' : 'border-t border-t-line/40 border-dashed'} ${
                        !c.works
                          ? 'bg-[repeating-linear-gradient(45deg,var(--color-sunken),var(--color-sunken)_4px,transparent_4px,transparent_10px)]'
                          : clickable
                            ? 'cursor-pointer hover:bg-brand-soft/50'
                            : ''
                      }`}
                    >
                      {clickable && (
                        <span className="hidden px-2 text-[11px] font-semibold text-brand group-hover:inline">+ {slot}</span>
                      )}
                    </div>
                  )
                }),
              )}

              {visible.map((a) => {
                const ci = colFor(a)
                if (ci < 0) return null
                const s = slotIndex(a.start)
                const span = Math.max(1, slotIndex(a.end) - s)
                return (
                  <button
                    key={a.id}
                    onClick={() => setSelected(a)}
                    style={{ gridColumn: ci + 2, gridRow: `${s + 2} / span ${span}` }}
                    className={`animate-rise z-[5] m-[3px] overflow-hidden rounded-lg border px-2 py-1 text-left shadow-sm transition hover:shadow-md ${statusTone[a.status]}`}
                  >
                    <p className="truncate text-[11px] font-bold">
                      {fmtTime(a.start)}–{fmtTime(a.end)}
                    </p>
                    <p className="truncate text-xs font-semibold">{a.patientName}</p>
                    {span > 1 && <p className="truncate text-[11px] opacity-80">{a.serviceName}</p>}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {newSlot && (
        <AppointmentForm
          initial={{ ...newSlot, patientId: presetPatient }}
          professionals={professionals}
          onClose={() => setNewSlot(null)}
          onSaved={() => {
            setNewSlot(null)
            if (presetPatient) setParams({})
            refresh()
          }}
        />
      )}
      {selected && (
        <AppointmentDetail
          appointment={selected}
          professionals={professionals}
          onClose={() => setSelected(null)}
          onChanged={() => {
            setSelected(null)
            refresh()
          }}
        />
      )}
    </>
  )
}
