import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { Badge, Empty, Loading, PageHeader } from '../components/ui'
import { api } from '../lib/api'
import { fmtDate, fmtTime, fmtWeekday, money, qty, statusLabel, statusTone } from '../lib/format'
import type { Appointment, Supply } from '../lib/types'
import { useData } from '../lib/useData'

interface DashboardData {
  today: Appointment[]
  upcoming: Appointment[]
  lowStock: Supply[]
  month: { income: number; expense: number; balance: number } | null
  patients: number
}

export default function Dashboard() {
  const { user } = useAuth()
  const { data, loading, error } = useData(() => api.get<DashboardData>('/dashboard'), [])

  return (
    <>
      <PageHeader eyebrow={fmtWeekday(new Date())} title={`Olá, ${user?.name.split(' ')[0]}`} />
      {loading && <Loading />}
      {error && <p className="text-danger">{error}</p>}
      {data && (
        <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
          <section className="card animate-rise overflow-hidden">
            <div className="flex items-baseline justify-between border-b border-line px-6 py-4">
              <h2 className="text-2xl">Atendimentos de hoje</h2>
              <span className="font-display text-3xl text-accent">{data.today.length}</span>
            </div>
            {data.today.length === 0 ? (
              <Empty>Nenhum atendimento hoje.</Empty>
            ) : (
              <ul className="divide-y divide-line/70">
                {data.today.map((a) => (
                  <li key={a.id} className="grid grid-cols-[72px_1fr_auto] items-center gap-4 px-6 py-3.5">
                    <span className="font-display text-xl text-brand">{fmtTime(a.start)}</span>
                    <div className="min-w-0">
                      <Link to={`/pacientes/${a.patientId}`} className="font-semibold hover:text-brand hover:underline">
                        {a.patientName}
                      </Link>
                      <p className="truncate text-xs text-muted">
                        {a.serviceName} · {a.professionalName}
                      </p>
                    </div>
                    <Badge className={statusTone[a.status]}>{statusLabel[a.status]}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="space-y-6">
            {data.month && (
              <section className="card animate-rise relative overflow-hidden bg-brand p-6 text-canvas">
                <div className="absolute -top-10 -right-10 size-40 rounded-full bg-accent/25 blur-2xl" />
                <p className="text-xs font-bold tracking-[0.2em] text-canvas/60 uppercase">Saldo do mês</p>
                <p className="mt-2 font-display text-4xl">{money(data.month.balance)}</p>
                <div className="mt-4 flex gap-6 text-sm">
                  <span>
                    <span className="text-canvas/60">Entradas </span>
                    {money(data.month.income)}
                  </span>
                  <span>
                    <span className="text-canvas/60">Saídas </span>
                    {money(data.month.expense)}
                  </span>
                </div>
              </section>
            )}

            <section className="card animate-rise">
              <h2 className="border-b border-line px-6 py-4 text-xl">Próximas consultas</h2>
              {data.upcoming.length === 0 ? (
                <Empty>Sem consultas futuras.</Empty>
              ) : (
                <ul className="divide-y divide-line/70">
                  {data.upcoming.map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-3 px-6 py-3 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{a.patientName}</p>
                        <p className="truncate text-xs text-muted">{a.serviceName} · {a.professionalName}</p>
                      </div>
                      <span className="shrink-0 text-right text-xs font-semibold text-brand">
                        {fmtDate(a.start)}
                        <br />
                        {fmtTime(a.start)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {data.lowStock.length > 0 && (
              <section className="card animate-rise border-warn/40">
                <h2 className="border-b border-line px-6 py-4 text-xl text-warn">Estoque baixo</h2>
                <ul className="divide-y divide-line/70">
                  {data.lowStock.map((s) => (
                    <li key={s.id} className="flex justify-between px-6 py-2.5 text-sm">
                      <span>{s.name}</span>
                      <span className="font-semibold text-warn">
                        {qty(s.stockQuantity)} {s.unit} <span className="text-muted">/ mín. {qty(s.minimumStock)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      )}
    </>
  )
}
