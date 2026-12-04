import type { ReactNode } from 'react'
import {
  archLabels,
  deformityLabels,
  diabetesLabels,
  footwearLabels,
  gaitLabels,
  healthFlags,
  nailLabels,
  sensitivityLabels,
  skinLabels,
  temperatureLabels,
  yesNoUnknownLabels,
} from '../lib/anamnesis'
import type { AnamnesisContent, FootExam } from '../lib/types'

type Row = [string, ReactNode]

/** Mostra só as linhas preenchidas. */
function Rows({ rows }: { rows: Row[] }) {
  const filled = rows.filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== false)
  if (!filled.length) return <p className="text-sm text-muted">Nada registrado.</p>
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      {filled.map(([k, v]) => (
        <div key={k}>
          <dt className="label">{k}</dt>
          <dd className="whitespace-pre-line">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 font-display text-base text-brand">{title}</h3>
      {children}
    </div>
  )
}

const list = <T extends string>(values: T[], labels: Record<T, string>) => (values.length ? values.map((v) => labels[v]).join(', ') : null)
const yesNo = (v: boolean | null) => (v === null ? null : v ? 'Sim' : 'Não')

function Foot({ title, f }: { title: string; f: FootExam }) {
  return (
    <div className="rounded-xl border border-line bg-sunken/40 p-4">
      <p className="mb-2 font-semibold">{title}</p>
      <Rows
        rows={[
          ['Pele', list(f.skin, skinLabels)],
          ['Unhas', list(f.nails, nailLabels)],
          ['Deformidades', list(f.deformities, deformityLabels)],
          ['Arco plantar', f.arch !== 'NotAssessed' ? archLabels[f.arch] : null],
          ['Pisada', f.gait !== 'NotAssessed' ? gaitLabels[f.gait] : null],
          ['Sensibilidade', f.sensitivity !== 'NotAssessed' ? sensitivityLabels[f.sensitivity] : null],
          ['Pulsos palpáveis', yesNo(f.pulsesPalpable)],
          ['Temperatura', f.temperature !== 'NotAssessed' ? temperatureLabels[f.temperature] : null],
          ['Edema', f.edema ? 'Sim' : null],
          ['Observações', f.notes],
        ]}
      />
    </div>
  )
}

export function AnamnesisSummary({ c }: { c: AnamnesisContent }) {
  const h = c.health
  const flags = healthFlags.filter(([k]) => h[k]).map(([, label]) => label)
  return (
    <div className="space-y-6">
      <Block title="Queixa principal">
        <Rows rows={[['Queixa', c.chiefComplaint]]} />
      </Block>
      <Block title="Saúde geral">
        <Rows
          rows={[
            ['Diabetes', h.diabetes !== 'None' ? diabetesLabels[h.diabetes] : 'Não'],
            ['Usa insulina', h.diabetes !== 'None' ? yesNo(h.usesInsulin) : null],
            ['Glicemia controlada', h.diabetes !== 'None' && h.glycemiaControlled !== 'Unknown' ? yesNoUnknownLabels[h.glycemiaControlled] : null],
            ['Condições', flags.length ? flags.join(', ') : null],
            ['Alergias', h.allergies ? h.allergiesDetail || 'Sim' : null],
            ['Doença infectocontagiosa', h.infectiousDisease ? h.infectiousDiseaseDetail || 'Sim' : null],
            ['Medicamentos em uso', h.medications],
            ['Cirurgias em pés / pernas', h.surgeries],
            ['Outras doenças', h.otherDiseases],
          ]}
        />
      </Block>
      <Block title="Hábitos">
        <Rows
          rows={[
            ['Profissão / tempo em pé', c.habits.occupation],
            ['Calçado mais usado', c.habits.footwear ? footwearLabels[c.habits.footwear] : null],
            ['Número do calçado', c.habits.shoeSize],
            ['Tipo de meia', c.habits.socks],
            ['Atividade física', c.habits.physicalActivity],
            ['Fumante', c.habits.smoker ? 'Sim' : null],
            ['Como corta as unhas', c.habits.nailCutting],
          ]}
        />
      </Block>
      <Block title="Avaliação dos pés">
        <div className="grid gap-4 lg:grid-cols-2">
          <Foot title="Pé direito" f={c.rightFoot} />
          <Foot title="Pé esquerdo" f={c.leftFoot} />
        </div>
      </Block>
      <Block title="Conduta e orientações">
        <Rows rows={[['Conduta', c.conduct]]} />
      </Block>
    </div>
  )
}
