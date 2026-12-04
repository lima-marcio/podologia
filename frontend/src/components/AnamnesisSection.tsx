import { useState } from 'react'
import { api, ApiError } from '../lib/api'
import { fmtDateTime } from '../lib/format'
import type { Anamnesis, AnamnesisContent, AnamnesisVersionSummary } from '../lib/types'
import { useData } from '../lib/useData'
import { AnamnesisForm } from './AnamnesisForm'
import { AnamnesisSummary } from './AnamnesisSummary'
import { Alert, Badge, Button, Empty, Loading } from './ui'

/** Seção "Anamnese" da ficha do paciente (Admin e Profissional). */
export function AnamnesisSection({ patientId, onSaved }: { patientId: number; onSaved: () => void }) {
  const [selected, setSelected] = useState<number | null>(null) // null = última versão
  // Conteúdo inicial do formulário: undefined = fechado; null = ficha nova; objeto = revisão da versão atual.
  const [formInitial, setFormInitial] = useState<AnamnesisContent | null | undefined>(undefined)
  const versions = useData(() => api.get<AnamnesisVersionSummary[]>(`/patients/${patientId}/anamnesis/versions`), [patientId])
  const current = useData(async () => {
    const path = selected ? `/anamnesis/versions/${selected}` : '/anamnesis'
    try {
      return await api.get<Anamnesis>(`/patients/${patientId}${path}`)
    } catch (e) {
      if (e instanceof ApiError && e.status === 404 && !selected) return null // ainda sem ficha
      throw e
    }
  }, [patientId, selected])

  const latestVersion = versions.data?.[0]?.version
  const a = current.data

  // Nova revisão parte sempre da versão atual, mesmo que uma anterior esteja aberta na tela.
  // Busca sempre no servidor: evita partir de uma versão em cache já superada por outro profissional
  // e nunca abre ficha em branco para quem já tem ficha só porque a lista de versões falhou.
  const openForm = async () => {
    try {
      setFormInitial((await api.get<Anamnesis>(`/patients/${patientId}/anamnesis`)).content)
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return setFormInitial(null) // ainda sem ficha
      alert(e instanceof Error ? e.message : 'Erro ao carregar a ficha.')
    }
  }

  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4">
        <h2 className="text-xl">Anamnese</h2>
        <div className="flex flex-wrap items-center gap-2">
          {!!versions.data?.length && (
            <select
              className="input w-auto! py-1.5 text-sm"
              aria-label="Versão da ficha"
              value={selected ?? ''}
              onChange={(e) => setSelected(e.target.value ? Number(e.target.value) : null)}
            >
              {versions.data.map((v) => (
                <option key={v.version} value={v.version === latestVersion ? '' : v.version}>
                  Versão {v.version} · {fmtDateTime(v.createdAt)}{v.version === latestVersion ? ' (atual)' : ''}
                </option>
              ))}
            </select>
          )}
          <Button size="sm" onClick={openForm} disabled={current.loading || versions.loading}>
            {latestVersion || a ? 'Nova revisão' : 'Preencher ficha'}
          </Button>
        </div>
      </div>

      <div className="px-6 py-5">
        {current.loading ? (
          <Loading />
        ) : current.error ? (
          <Alert>{current.error}</Alert>
        ) : !a ? (
          <Empty>Paciente ainda não tem ficha de anamnese.</Empty>
        ) : (
          <>
            <p className="mb-5 flex flex-wrap items-center gap-2 text-xs text-muted">
              <span>Versão {a.version} · {fmtDateTime(a.createdAt)} · {a.professionalName}</span>
              {a.patientConfirmed ? (
                <Badge className="border-ok/30 bg-ok-soft text-ok">Confirmada pelo paciente</Badge>
              ) : (
                <Badge className="border-warn/30 bg-warn-soft text-warn">Sem confirmação do paciente</Badge>
              )}
              {selected !== null && <Badge className="border-line bg-sunken text-muted">Versão anterior</Badge>}
            </p>
            <AnamnesisSummary c={a.content} />
          </>
        )}
      </div>

      {formInitial !== undefined && (
        <AnamnesisForm
          patientId={patientId}
          initial={formInitial ?? undefined}
          onClose={() => setFormInitial(undefined)}
          onSaved={() => {
            setFormInitial(undefined)
            versions.reload()
            // Com uma versão antiga aberta, trocar a seleção já recarrega a atual; recarregar junto criaria corrida.
            if (selected === null) current.reload()
            else setSelected(null)
            onSaved()
          }}
        />
      )}
    </section>
  )
}
