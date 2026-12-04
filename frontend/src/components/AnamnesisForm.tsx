import { useState, type ReactNode } from 'react'
import { api } from '../lib/api'
import {
  archLabels,
  deformityLabels,
  diabetesLabels,
  emptyAnamnesis,
  footwearLabels,
  gaitLabels,
  healthFlags,
  nailLabels,
  sensitivityLabels,
  skinLabels,
  temperatureLabels,
  yesNoUnknownLabels,
} from '../lib/anamnesis'
import type { AnamnesisContent, FootExam, Footwear, GeneralHealth, Habits } from '../lib/types'
import { Alert, Button, Field, Modal } from './ui'

interface Props {
  patientId: number
  initial?: AnamnesisContent
  onClose: () => void
  onSaved: () => void
}

const text = (v: string) => (v.trim() ? v : null)

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <fieldset className="border-t border-line pt-5 first:border-t-0 first:pt-0">
      <legend className="mb-3 font-display text-lg">
        <span className="mr-2 text-accent">{n}.</span>
        {title}
      </legend>
      {children}
    </fieldset>
  )
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  )
}

function Select<T extends string>({ label, value, labels, onChange }: { label: string; value: T; labels: Record<T, string>; onChange: (v: T) => void }) {
  return (
    <Field label={label}>
      <select className="input" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {(Object.keys(labels) as T[]).map((k) => (
          <option key={k} value={k}>{labels[k]}</option>
        ))}
      </select>
    </Field>
  )
}

function MultiCheck<T extends string>({ title, values, labels, onChange }: { title: string; values: T[]; labels: Record<T, string>; onChange: (v: T[]) => void }) {
  return (
    <div>
      <p className="label">{title}</p>
      <div className="space-y-1">
        {(Object.keys(labels) as T[]).map((k) => (
          <Check key={k} label={labels[k]} checked={values.includes(k)} onChange={(on) => onChange(on ? [...values, k] : values.filter((x) => x !== k))} />
        ))}
      </div>
    </div>
  )
}

function FootFields({ title, foot, onChange }: { title: string; foot: FootExam; onChange: (f: FootExam) => void }) {
  const set = (patch: Partial<FootExam>) => onChange({ ...foot, ...patch })
  return (
    <div className="rounded-xl border border-line bg-sunken/40 p-4">
      <p className="mb-3 font-semibold text-brand">{title}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <MultiCheck title="Pele" values={foot.skin} labels={skinLabels} onChange={(skin) => set({ skin })} />
        <div className="space-y-4">
          <MultiCheck title="Unhas" values={foot.nails} labels={nailLabels} onChange={(nails) => set({ nails })} />
          <MultiCheck title="Deformidades" values={foot.deformities} labels={deformityLabels} onChange={(deformities) => set({ deformities })} />
        </div>
        <Select label="Arco plantar" value={foot.arch} labels={archLabels} onChange={(arch) => set({ arch })} />
        <Select label="Pisada" value={foot.gait} labels={gaitLabels} onChange={(gait) => set({ gait })} />
        <Select label="Sensibilidade (monofilamento)" value={foot.sensitivity} labels={sensitivityLabels} onChange={(sensitivity) => set({ sensitivity })} />
        <Select label="Temperatura" value={foot.temperature} labels={temperatureLabels} onChange={(temperature) => set({ temperature })} />
        <Field label="Pulsos palpáveis">
          <select
            className="input"
            value={foot.pulsesPalpable === null ? '' : String(foot.pulsesPalpable)}
            onChange={(e) => set({ pulsesPalpable: e.target.value === '' ? null : e.target.value === 'true' })}
          >
            <option value="">Não avaliado</option>
            <option value="true">Sim</option>
            <option value="false">Não</option>
          </select>
        </Field>
        <div className="flex items-end pb-2">
          <Check label="Edema" checked={foot.edema} onChange={(edema) => set({ edema })} />
        </div>
        <Field label="Observações do exame" className="sm:col-span-2">
          <textarea className="input min-h-16" value={foot.notes ?? ''} onChange={(e) => set({ notes: text(e.target.value) })} />
        </Field>
      </div>
    </div>
  )
}

export function AnamnesisForm({ patientId, initial, onClose, onSaved }: Props) {
  const [start] = useState(() => structuredClone(initial ?? emptyAnamnesis()))
  const [c, setC] = useState<AnamnesisContent>(() => structuredClone(start))
  const [confirmed, setConfirmed] = useState(false)
  const dirty = confirmed || JSON.stringify(c) !== JSON.stringify(start)
  // Esc, clique fora, X e Cancelar passam por aqui: a ficha é longa, não descartar sem perguntar.
  const close = () => {
    if (dirty && !confirm('Descartar o que foi preenchido nesta ficha?')) return
    onClose()
  }
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const h = c.health
  const setHealth = (patch: Partial<GeneralHealth>) => setC({ ...c, health: { ...h, ...patch } })
  const setHabits = (patch: Partial<Habits>) => setC({ ...c, habits: { ...c.habits, ...patch } })

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      await api.post(`/patients/${patientId}/anamnesis`, { content: c, patientConfirmed: confirmed })
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      title={initial ? 'Nova revisão da anamnese' : 'Ficha de anamnese'}
      onClose={close}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={close}>Cancelar</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Salvando…' : 'Salvar'}</Button>
        </>
      }
    >
      <div className="space-y-6">
        <Section n={1} title="Queixa principal">
          <textarea className="input min-h-16" value={c.chiefComplaint ?? ''} onChange={(e) => setC({ ...c, chiefComplaint: text(e.target.value) })} autoFocus />
        </Section>

        <Section n={2} title="Saúde geral">
          <div className="grid gap-4 sm:grid-cols-3">
            <Select label="Diabetes" value={h.diabetes} labels={diabetesLabels} onChange={(diabetes) => setHealth({ diabetes })} />
            {h.diabetes !== 'None' && (
              <>
                <Field label="Usa insulina">
                  <select
                    className="input"
                    value={h.usesInsulin === null ? '' : String(h.usesInsulin)}
                    onChange={(e) => setHealth({ usesInsulin: e.target.value === '' ? null : e.target.value === 'true' })}
                  >
                    <option value="">Não informado</option>
                    <option value="true">Sim</option>
                    <option value="false">Não</option>
                  </select>
                </Field>
                <Select label="Glicemia controlada" value={h.glycemiaControlled} labels={yesNoUnknownLabels} onChange={(glycemiaControlled) => setHealth({ glycemiaControlled })} />
              </>
            )}
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {healthFlags.map(([key, label]) => (
              <Check key={key} label={label} checked={h[key]} onChange={(v) => setHealth({ [key]: v })} />
            ))}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Check label="Alergias" checked={h.allergies} onChange={(allergies) => setHealth({ allergies })} />
              {h.allergies && (
                <input className="input" placeholder="Quais? (medicamentos, látex, produtos…)" value={h.allergiesDetail ?? ''} onChange={(e) => setHealth({ allergiesDetail: text(e.target.value) })} />
              )}
            </div>
            <div className="space-y-2">
              <Check label="Doença infectocontagiosa" checked={h.infectiousDisease} onChange={(infectiousDisease) => setHealth({ infectiousDisease })} />
              {h.infectiousDisease && (
                <input className="input" placeholder="Qual?" value={h.infectiousDiseaseDetail ?? ''} onChange={(e) => setHealth({ infectiousDiseaseDetail: text(e.target.value) })} />
              )}
            </div>
            <Field label="Medicamentos em uso">
              <textarea className="input min-h-16" value={h.medications ?? ''} onChange={(e) => setHealth({ medications: text(e.target.value) })} />
            </Field>
            <Field label="Cirurgias em pés / pernas">
              <textarea className="input min-h-16" value={h.surgeries ?? ''} onChange={(e) => setHealth({ surgeries: text(e.target.value) })} />
            </Field>
            <Field label="Outras doenças" className="sm:col-span-2">
              <input className="input" value={h.otherDiseases ?? ''} onChange={(e) => setHealth({ otherDiseases: text(e.target.value) })} />
            </Field>
          </div>
        </Section>

        <Section n={3} title="Hábitos">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Profissão / tempo em pé" className="sm:col-span-2">
              <input className="input" value={c.habits.occupation ?? ''} onChange={(e) => setHabits({ occupation: text(e.target.value) })} />
            </Field>
            <Field label="Calçado mais usado">
              <select className="input" value={c.habits.footwear ?? ''} onChange={(e) => setHabits({ footwear: (e.target.value || null) as Footwear | null })}>
                <option value="">Não informado</option>
                {(Object.keys(footwearLabels) as Footwear[]).map((k) => (
                  <option key={k} value={k}>{footwearLabels[k]}</option>
                ))}
              </select>
            </Field>
            <Field label="Número do calçado">
              <input className="input" value={c.habits.shoeSize ?? ''} onChange={(e) => setHabits({ shoeSize: text(e.target.value) })} />
            </Field>
            <Field label="Tipo de meia">
              <input className="input" value={c.habits.socks ?? ''} onChange={(e) => setHabits({ socks: text(e.target.value) })} />
            </Field>
            <Field label="Atividade física">
              <input className="input" value={c.habits.physicalActivity ?? ''} onChange={(e) => setHabits({ physicalActivity: text(e.target.value) })} />
            </Field>
            <Field label="Como corta as unhas" className="sm:col-span-2">
              <input className="input" value={c.habits.nailCutting ?? ''} onChange={(e) => setHabits({ nailCutting: text(e.target.value) })} />
            </Field>
            <div className="flex items-end pb-2">
              <Check label="Fumante" checked={c.habits.smoker} onChange={(smoker) => setHabits({ smoker })} />
            </div>
          </div>
        </Section>

        <Section n={4} title="Avaliação dos pés">
          <div className="grid gap-4 xl:grid-cols-2">
            <FootFields title="Pé direito" foot={c.rightFoot} onChange={(rightFoot) => setC({ ...c, rightFoot })} />
            <FootFields title="Pé esquerdo" foot={c.leftFoot} onChange={(leftFoot) => setC({ ...c, leftFoot })} />
          </div>
        </Section>

        <Section n={5} title="Conduta e orientações">
          <textarea className="input min-h-20" value={c.conduct ?? ''} onChange={(e) => setC({ ...c, conduct: text(e.target.value) })} />
        </Section>

        <Section n={6} title="Confirmação">
          <Check label="Paciente confirmou que as informações são verdadeiras" checked={confirmed} onChange={setConfirmed} />
          <p className="mt-1 text-xs text-muted">Data e profissional são registrados automaticamente ao salvar.</p>
        </Section>
      </div>
      {error && <div className="mt-4"><Alert>{error}</Alert></div>}
    </Modal>
  )
}
