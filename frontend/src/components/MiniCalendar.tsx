import { useState } from 'react'
import { addDays, sameDay, startOfWeek, weekdayShort } from '../lib/format'

export function MiniCalendar({ value, onChange, workDays }: { value: Date; onChange: (d: Date) => void; workDays?: number[] }) {
  const [month, setMonth] = useState(() => new Date(value.getFullYear(), value.getMonth(), 1))
  const first = startOfWeek(month)
  const days = Array.from({ length: 42 }, (_, i) => addDays(first, i))
  const today = new Date()

  return (
    <div className="card w-full max-w-xs p-4 xl:max-w-none">
      <div className="mb-3 flex items-center justify-between">
        <button className="rounded px-2 text-muted hover:bg-sunken" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button>
        <p className="font-display text-lg first-letter:uppercase">{month.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</p>
        <button className="rounded px-2 text-muted hover:bg-sunken" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center text-[11px]">
        {weekdayShort.map((w) => (
          <span key={w} className="py-1 font-bold text-muted">{w[0]}</span>
        ))}
        {days.map((d) => {
          const inMonth = d.getMonth() === month.getMonth()
          const sel = sameDay(d, value)
          const off = workDays && !workDays.includes(d.getDay())
          return (
            <button
              key={d.toISOString()}
              onClick={() => onChange(d)}
              className={`aspect-square rounded-md text-xs font-semibold transition ${
                sel
                  ? 'bg-brand text-canvas'
                  : sameDay(d, today)
                    ? 'bg-accent-soft text-accent'
                    : off
                      ? 'text-muted/50 line-through'
                      : inMonth
                        ? 'hover:bg-brand-soft'
                        : 'text-muted/40 hover:bg-sunken'
              }`}
            >
              {d.getDate()}
            </button>
          )
        })}
      </div>
      {workDays && <p className="mt-3 text-[11px] text-muted">Dias riscados: profissional não atende.</p>}
    </div>
  )
}
