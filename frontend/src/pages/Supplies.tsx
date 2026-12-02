import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { Alert, Badge, Button, Empty, Field, Loading, Modal, PageHeader } from '../components/ui'
import { api } from '../lib/api'
import { fmtDateTime, money, qty } from '../lib/format'
import type { StockMovement, Supply } from '../lib/types'
import { isValidDecimal, parseDecimal } from '../lib/number'
import { useData } from '../lib/useData'

const num = parseDecimal

export default function Supplies() {
  const { hasRole } = useAuth()
  const canEdit = hasRole('Admin', 'Recepcao')
  const { data, loading, reload } = useData(() => api.get<Supply[]>('/supplies'), [])
  const [editing, setEditing] = useState<Supply | null>(null)
  const [purchase, setPurchase] = useState<Supply | null>(null)
  const [adjust, setAdjust] = useState<Supply | null>(null)
  const [history, setHistory] = useState<Supply | null>(null)
  const done = () => {
    setEditing(null)
    setPurchase(null)
    setAdjust(null)
    reload()
  }
  const stockValue = (data ?? []).reduce((s, x) => s + x.stockQuantity * x.unitCost, 0)

  return (
    <>
      <PageHeader eyebrow={`Valor em estoque: ${money(stockValue)}`} title="Insumos">
        {canEdit && (
          <Button onClick={() => setEditing({ id: 0, name: '', unit: 'un', unitCost: 0, stockQuantity: 0, minimumStock: 0, active: true })}>
            + Novo insumo
          </Button>
        )}
      </PageHeader>
      <div className="card overflow-x-auto">
        {loading ? (
          <Loading />
        ) : !data?.length ? (
          <Empty>Nenhum insumo cadastrado.</Empty>
        ) : (
          <table className="table-base">
            <thead>
              <tr>
                <th>Insumo</th>
                <th className="text-right!">Valor unitário</th>
                <th className="text-right!">Estoque</th>
                <th className="text-right!">Mínimo</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((s) => {
                const low = s.stockQuantity <= s.minimumStock
                return (
                  <tr key={s.id} className={s.active ? '' : 'opacity-60'}>
                    <td>
                      <span className="font-semibold">{s.name}</span>{' '}
                      {!s.active && <Badge className="border-line bg-sunken text-muted">inativo</Badge>}
                    </td>
                    <td className="text-right">{money(s.unitCost)} <span className="text-xs text-muted">/{s.unit}</span></td>
                    <td className="text-right">
                      <span className={`font-display text-lg ${low ? 'text-warn' : 'text-brand'}`}>{qty(s.stockQuantity)}</span>{' '}
                      <span className="text-xs text-muted">{s.unit}</span>
                      {low && <Badge className="ml-2 border-warn/30 bg-warn-soft text-warn">repor</Badge>}
                    </td>
                    <td className="text-right text-muted">{qty(s.minimumStock)}</td>
                    <td className="whitespace-nowrap text-right">
                      <Button size="sm" variant="ghost" onClick={() => setHistory(s)}>Movimentos</Button>
                      {canEdit && (
                        <>
                          <Button size="sm" variant="ghost" onClick={() => setPurchase(s)}>Entrada</Button>
                          <Button size="sm" variant="ghost" onClick={() => setAdjust(s)}>Ajustar</Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditing(s)}>Editar</Button>
                        </>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
      {editing && <SupplyForm supply={editing} onClose={() => setEditing(null)} onSaved={done} />}
      {purchase && <PurchaseForm supply={purchase} onClose={() => setPurchase(null)} onSaved={done} />}
      {adjust && <AdjustForm supply={adjust} onClose={() => setAdjust(null)} onSaved={done} />}
      {history && <Movements supply={history} onClose={() => setHistory(null)} />}
    </>
  )
}

function useSubmit(onSaved: () => void) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const submit = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar.')
    } finally {
      setBusy(false)
    }
  }
  return { error, busy, submit }
}

function SupplyForm({ supply, onClose, onSaved }: { supply: Supply; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    name: supply.name,
    unit: supply.unit,
    unitCost: String(supply.unitCost),
    minimumStock: String(supply.minimumStock),
    initialStock: '0',
    active: supply.active,
  })
  const { error, busy, submit } = useSubmit(onSaved)
  const body = { ...f, unitCost: num(f.unitCost), minimumStock: num(f.minimumStock), initialStock: num(f.initialStock) }

  return (
    <Modal
      title={supply.id ? 'Editar insumo' : 'Novo insumo'}
      onClose={onClose}
      footer={
        <>
          {supply.id > 0 && (
            <Button variant="danger" size="sm" className="mr-auto" onClick={() => confirm('Excluir este insumo?') && submit(() => api.del(`/supplies/${supply.id}`))}>
              Excluir
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button disabled={busy || !f.name.trim() || !isValidDecimal(f.unitCost) || !isValidDecimal(f.minimumStock) || (!supply.id && !isValidDecimal(f.initialStock))} onClick={() => submit(() => (supply.id ? api.put(`/supplies/${supply.id}`, body) : api.post('/supplies', body)))}>
            Salvar
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Nome *" className="sm:col-span-2">
          <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus />
        </Field>
        <Field label="Unidade *">
          <input className="input" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} placeholder="un, ml, par, cx" />
        </Field>
        <Field label="Valor unitário (R$)">
          <input className="input" inputMode="decimal" value={f.unitCost} onChange={(e) => setF({ ...f, unitCost: e.target.value })} />
        </Field>
        <Field label="Estoque mínimo">
          <input className="input" inputMode="decimal" value={f.minimumStock} onChange={(e) => setF({ ...f, minimumStock: e.target.value })} />
        </Field>
        {!supply.id && (
          <Field label="Estoque inicial">
            <input className="input" inputMode="decimal" value={f.initialStock} onChange={(e) => setF({ ...f, initialStock: e.target.value })} />
          </Field>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Ativo
        </label>
      </div>
      {error && <div className="mt-4"><Alert>{error}</Alert></div>}
    </Modal>
  )
}

function PurchaseForm({ supply, onClose, onSaved }: { supply: Supply; onClose: () => void; onSaved: () => void }) {
  const [quantity, setQuantity] = useState('')
  const [unitCost, setUnitCost] = useState(String(supply.unitCost))
  const [registerExpense, setRegisterExpense] = useState(true)
  const { error, busy, submit } = useSubmit(onSaved)
  const total = num(quantity) * num(unitCost) || 0

  return (
    <Modal
      title={`Entrada de estoque · ${supply.name}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button
            disabled={busy || !(num(quantity) > 0) || !isValidDecimal(unitCost)}
            onClick={() => submit(() => api.post(`/supplies/${supply.id}/purchase`, { quantity: num(quantity), unitCost: num(unitCost), registerExpense }))}
          >
            Registrar entrada
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`Quantidade (${supply.unit}) *`}>
          <input className="input" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} autoFocus />
        </Field>
        <Field label="Valor unitário (R$)">
          <input className="input" inputMode="decimal" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} />
        </Field>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" checked={registerExpense} onChange={(e) => setRegisterExpense(e.target.checked)} />
          Lançar saída de {money(total)} no fluxo de caixa
        </label>
      </div>
      <p className="mt-3 text-xs text-muted">O valor unitário do insumo será atualizado para o valor desta compra.</p>
      {error && <div className="mt-4"><Alert>{error}</Alert></div>}
    </Modal>
  )
}

function AdjustForm({ supply, onClose, onSaved }: { supply: Supply; onClose: () => void; onSaved: () => void }) {
  const [quantity, setQuantity] = useState(String(supply.stockQuantity))
  const [reason, setReason] = useState('')
  const { error, busy, submit } = useSubmit(onSaved)
  return (
    <Modal
      title={`Ajuste de estoque · ${supply.name}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button disabled={busy || !isValidDecimal(quantity)} onClick={() => submit(() => api.post(`/supplies/${supply.id}/adjust`, { newQuantity: num(quantity), reason }))}>Salvar ajuste</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`Quantidade real em estoque (${supply.unit})`}>
          <input className="input" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} autoFocus />
        </Field>
        <Field label="Motivo">
          <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Inventário, perda, vencimento…" />
        </Field>
      </div>
      {error && <div className="mt-4"><Alert>{error}</Alert></div>}
    </Modal>
  )
}

function Movements({ supply, onClose }: { supply: Supply; onClose: () => void }) {
  const { data, loading } = useData(() => api.get<StockMovement[]>(`/supplies/${supply.id}/movements`), [supply.id])
  return (
    <Modal title={`Movimentos · ${supply.name}`} onClose={onClose} wide>
      {loading ? (
        <Loading />
      ) : !data?.length ? (
        <Empty>Sem movimentações.</Empty>
      ) : (
        <table className="table-base">
          <thead>
            <tr>
              <th>Data</th>
              <th>Motivo</th>
              <th className="text-right!">Quantidade</th>
            </tr>
          </thead>
          <tbody>
            {data.map((m) => (
              <tr key={m.id}>
                <td>{fmtDateTime(m.date)}</td>
                <td>{m.reason}{m.appointmentId ? ` #${m.appointmentId}` : ''}</td>
                <td className={`text-right font-semibold ${m.quantity < 0 ? 'text-danger' : 'text-ok'}`}>
                  {m.quantity > 0 ? '+' : ''}
                  {qty(m.quantity)} {supply.unit}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Modal>
  )
}
