import type { AppointmentStatus, Role } from './types'

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const money = (v: number) => brl.format(v ?? 0)
export const qty = (v: number) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 }).format(v ?? 0)

const pad = (n: number) => String(n).padStart(2, '0')

/** Data local no formato ISO sem fuso: yyyy-MM-ddTHH:mm:ss */
export const toLocalIso = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`

export const toDateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Interpreta "yyyy-MM-ddTHH:mm:ss" como horário local. */
export const parseLocal = (s: string) => {
  const [date, time = '00:00:00'] = s.split('T')
  const [y, m, d] = date.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  return new Date(y, m - 1, d, hh, mm)
}

export const fmtDate = (s?: string | null) => (s ? parseLocal(s).toLocaleDateString('pt-BR') : '—')
export const fmtTime = (s: string) => parseLocal(s).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
export const fmtDateTime = (s: string) => `${fmtDate(s)} ${fmtTime(s)}`
export const fmtWeekday = (d: Date) => d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const startOfWeek = (d: Date) => addDays(startOfDay(d), -d.getDay())
export const sameDay = (a: Date, b: Date) => toDateKey(a) === toDateKey(b)

export const weekdayShort = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export const statusLabel: Record<AppointmentStatus, string> = {
  Scheduled: 'Agendada',
  Confirmed: 'Confirmada',
  Completed: 'Concluída',
  Canceled: 'Cancelada',
  NoShow: 'Faltou',
}

export const statusTone: Record<AppointmentStatus, string> = {
  Scheduled: 'bg-brand-soft text-brand-strong border-brand/20',
  Confirmed: 'bg-warn-soft text-warn border-warn/30',
  Completed: 'bg-ok-soft text-ok border-ok/30',
  Canceled: 'bg-sunken text-muted border-line line-through',
  NoShow: 'bg-danger-soft text-danger border-danger/30',
}

export const roleLabel: Record<Role, string> = { Admin: 'Administrador', Recepcao: 'Recepção', Profissional: 'Profissional' }

export const age = (birth?: string | null) => {
  if (!birth) return null
  const b = parseLocal(birth)
  const n = new Date()
  let a = n.getFullYear() - b.getFullYear()
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--
  return a
}

export const SLOTS: string[] = Array.from({ length: 30 }, (_, i) => {
  const minutes = 6 * 60 + i * 30
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
})
