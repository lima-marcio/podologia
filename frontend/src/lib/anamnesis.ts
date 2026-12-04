import type {
  AnamnesisContent,
  Arch,
  Deformity,
  DiabetesType,
  FootExam,
  FootTemperature,
  Footwear,
  Gait,
  NailFinding,
  Sensitivity,
  SkinFinding,
  YesNoUnknown,
} from './types'

export const diabetesLabels: Record<DiabetesType, string> = { None: 'Não', Type1: 'Tipo 1', Type2: 'Tipo 2' }
export const yesNoUnknownLabels: Record<YesNoUnknown, string> = { Unknown: 'Não sabe', Yes: 'Sim', No: 'Não' }
export const footwearLabels: Record<Footwear, string> = {
  Social: 'Social',
  Sneakers: 'Tênis',
  HighHeels: 'Salto',
  Sandals: 'Sandália / chinelo',
  Boots: 'Bota / EPI',
  Other: 'Outro',
}
export const skinLabels: Record<SkinFinding, string> = {
  Hyperkeratosis: 'Hiperqueratose / calosidade',
  Fissures: 'Fissuras',
  InterdigitalMycosis: 'Micose interdigital',
  PlantarWart: 'Verruga plantar',
  Hyperhidrosis: 'Hiperidrose',
  Anhidrosis: 'Anidrose',
  Bromhidrosis: 'Bromidrose',
}
export const nailLabels: Record<NailFinding, string> = {
  Onychocryptosis: 'Onicocriptose (encravada)',
  Onychomycosis: 'Onicomicose',
  Onychogryphosis: 'Onicogrifose',
  Onycholysis: 'Onicólise',
  PincerNail: 'Unha em telha',
}
export const deformityLabels: Record<Deformity, string> = {
  HalluxValgus: 'Hálux valgo (joanete)',
  ClawHammerToes: 'Dedos em garra / martelo',
}
export const archLabels: Record<Arch, string> = { NotAssessed: 'Não avaliado', Normal: 'Normal', Flat: 'Plano', Cavus: 'Cavo' }
export const gaitLabels: Record<Gait, string> = { NotAssessed: 'Não avaliada', Neutral: 'Neutra', Pronated: 'Pronada', Supinated: 'Supinada' }
export const sensitivityLabels: Record<Sensitivity, string> = {
  NotAssessed: 'Não avaliada',
  Preserved: 'Preservada',
  Reduced: 'Diminuída',
  Absent: 'Ausente',
}
export const temperatureLabels: Record<FootTemperature, string> = { NotAssessed: 'Não avaliada', Normal: 'Normal', Cold: 'Fria', Warm: 'Quente' }

/** Itens de sim/não da saúde geral, na ordem da ficha. */
export const healthFlags = [
  ['hypertension', 'Hipertensão'],
  ['circulatoryProblems', 'Problemas circulatórios / varizes'],
  ['heartDisease', 'Cardiopatia'],
  ['pacemaker', 'Marcapasso'],
  ['pregnant', 'Gestante'],
  ['anticoagulant', 'Usa anticoagulante'],
] as const

export const emptyFoot = (): FootExam => ({
  skin: [],
  nails: [],
  deformities: [],
  arch: 'NotAssessed',
  gait: 'NotAssessed',
  sensitivity: 'NotAssessed',
  pulsesPalpable: null,
  temperature: 'NotAssessed',
  edema: false,
  notes: null,
})

export const emptyAnamnesis = (): AnamnesisContent => ({
  chiefComplaint: null,
  health: {
    diabetes: 'None',
    usesInsulin: null,
    glycemiaControlled: 'Unknown',
    hypertension: false,
    circulatoryProblems: false,
    heartDisease: false,
    pacemaker: false,
    pregnant: false,
    anticoagulant: false,
    infectiousDisease: false,
    infectiousDiseaseDetail: null,
    allergies: false,
    allergiesDetail: null,
    medications: null,
    surgeries: null,
    otherDiseases: null,
  },
  habits: { occupation: null, footwear: null, shoeSize: null, socks: null, physicalActivity: null, smoker: false, nailCutting: null },
  rightFoot: emptyFoot(),
  leftFoot: emptyFoot(),
  conduct: null,
})
