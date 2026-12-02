import { useState } from 'react'
import { Alert, Button, Empty, Field, Loading, Modal, PageHeader } from '../components/ui'
import { api, qs } from '../lib/api'
import { fmtDateTime, money, toDateKey } from '../lib/format'
import type { CashEntry, CashEntryType } from '../lib/types'
import { parseDecimal } from '../lib/number'
import { useData } from '../lib/useData'

interface CashData {
  entries: CashEntry[]
  totalIncome: number
  totalExpense: number
  balance: number
  previousBalance: number
  finalBalance: number
}

const today = new Date()
const firstOfMonth = toDateKey(new Date(today.getFullYear(), today.getMonth(), 1))
const lastOfMonth = toDateKey(new Date(today.getFullYear(), today.getMonth() + 1, 0))
const nextDay = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return toDateKey(new Date(y, m - 1, d + 1))
}

export default function Cash() {
  const [from, setFrom] = useState(firstOfMonth)
  const [to, setTo] = useState(lastOfMonth)
  const [adding, setAdding] = useState<CashEntryType | null>(null)
  const [typeFilter, setTypeFilter] = useState<'' | CashEntryType>('')
  const { data, loading, error, reload } = useData(
    () => api.get<CashData>(`/cash${qs({ from: `${from}T00:00:00`, to: `${nextDay(to)}T00:00:00` })}`),
    [from, to],
  )

  const remove = async (e: CashEntry) => {
    if (!confirm('Excluir este lançamento?')) return
    try {
      await api.del(`/cash/${e.id}`)
      reload()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erro')
    }
  }

  const entries = (data?.entries ?? []).filter((e) => !typeFilter || e.type === typeFilter)

  return (
    <>
      <PageHeader eyebrow="Financeiro" title="Fluxo de caixa">
        <Button variant="secondary" onClick={() => setAdding('Expense')}>− Saída</Button>
        <Button onClick={() => setAdding('Income')}>+ Entrada</Button>
      </PageHeader>

      <div className="mb-6 flex flex-wrap items-end gap-3">
        <Field label="De"><input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="Até"><input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <Field label="Tipo">
          <select className="input" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as '' | CashEntryType)}>
            <option value="">Todos</option>
            <option value="Income">Entradas</option>
            <option value="Expense">Saídas</option>
          </select>
        </Field>
      </div>

      {error && <Alert>{error}</Alert>}
      {data && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ['Saldo anterior', data.previousBalance, 'text-muted'],
            ['Entradas', data.totalIncome, 'text-ok'],
            ['Saídas', data.totalExpense, 'text-danger'],
            ['Saldo final', data.finalBalance, data.finalBalance >= 0 ? 'text-brand' : 'text-danger'],
          ].map(([label, value, tone], i) => (
            <div key={label as string} className={`card animate-rise p-5 ${i === 3 ? 'border-brand/40 bg-brand-soft/40' : ''}`}>
              <p className="label">{label}</p>
              <p className={`font-display text-3xl ${tone}`}>{money(value as number)}</p>
            </div>
          ))}
        </div>
      )}

      <div className="card overflow-x-auto">
        {loading ? (
          <Loading />
        ) : !entries.length ? (
          <Empty>Nenhum lançamento no período.</Empty>
        ) : (
          <table className="table-base">
            <thead>
              <tr>
                <th>Data</th>
                <th>Categoria</th>
                <th>Descrição</th>
                <th className="text-right!">Valor</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id}>
                  <td className="whitespace-nowrap">{fmtDateTime(e.date)}</td>
                  <td>{e.category}</td>
                  <td className="text-muted">{e.description || '—'}</td>
                  <td className={`text-right font-semibold whitespace-nowrap ${e.type === 'Income' ? 'text-ok' : 'text-danger'}`}>
                    {e.type === 'Income' ? '+ ' : '− '}
                    {money(e.amount)}
                  </td>
                  <td className="text-right">
                    {!e.appointmentId && (
                      <Button size="sm" variant="ghost" onClick={() => remove(e)}>Excluir</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {adding && <EntryForm type={adding} onClose={() => setAdding(null)} onSaved={() => (setAdding(null), reload())} />}
    </>
  )
}

const categories: Record<CashEntryType, string[]> = {
  Income: ['Atendimento', 'Venda de produtos', 'Outras receitas'],
  Expense: ['Insumos', 'Aluguel', 'Salários', 'Contas (água, luz, internet)', 'Impostos', 'Manutenção', 'Outras despesas'],
}

function EntryForm({ type, onClose, onSaved }: { type: CashEntryType; onClose: () => void; onSaved: () => void }) {
  const now = new Date()
  const [f, setF] = useState({
    date: toDateKey(now),
    category: categories[type][0],
    description: '',
    amount: '',
  })
  const [error, setError] = useState<string | null>(null)
  const amount = parseDecimal(f.amount)

  const save = async () => {
    setError(null)
    try {
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00`
      await api.post('/cash', { date: `${f.date}T${time}`, type, category: f.category, description: f.description, amount })
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar.')
    }
  }

  return (
    <Modal
      title={type === 'Income' ? 'Nova entrada' : 'Nova saída'}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={save} disabled={!(amount > 0)}>Salvar</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Data"><input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Valor (R$) *"><input className="input" inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} autoFocus /></Field>
        <Field label="Categoria" className="sm:col-span-2">
          <input className="input" list="cash-categories" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} />
          <datalist id="cash-categories">
            {categories[type].map((c) => <option key={c} value={c} />)}
          </datalist>
        </Field>
        <Field label="Descrição" className="sm:col-span-2"><input className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      </div>
      {error && <div className="mt-4"><Alert>{error}</Alert></div>}
    </Modal>
  )
}
