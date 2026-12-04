export type Role = 'Admin' | 'Recepcao' | 'Profissional'

export interface User {
  id: number
  name: string
  email: string
  role: Role
  active: boolean
  workDays: number[]
}

export interface Professional {
  id: number
  name: string
  workDays: number[]
}

export interface Patient {
  id: number
  name: string
  cpf?: string | null
  phone?: string | null
  email?: string | null
  birthDate?: string | null
  address?: string | null
  clinicalNotes?: string | null
  createdAt?: string
}

export interface Service {
  id: number
  name: string
  description?: string | null
  price: number
  durationMinutes: number
  active: boolean
}

export interface Supply {
  id: number
  name: string
  unit: string
  unitCost: number
  stockQuantity: number
  minimumStock: number
  active: boolean
}

export type AppointmentStatus = 'Scheduled' | 'Confirmed' | 'Completed' | 'Canceled' | 'NoShow'

export interface AppointmentSupply {
  supplyId: number
  supplyName: string
  unit: string
  quantity: number
  unitCost: number
}

export interface Appointment {
  id: number
  patientId: number
  patientName: string
  patientPhone?: string | null
  professionalId: number
  professionalName: string
  serviceId: number
  serviceName: string
  start: string
  end: string
  status: AppointmentStatus
  price: number
  notes?: string | null
  supplies: AppointmentSupply[]
  suppliesCost: number
}

export interface FollowUp {
  id: number
  date: string
  description: string
  appointmentId?: number | null
  professionalId: number
  professionalName: string
}

export type CashEntryType = 'Income' | 'Expense'

export interface CashEntry {
  id: number
  date: string
  type: CashEntryType
  category: string
  description?: string | null
  amount: number
  appointmentId?: number | null
}

export interface StockMovement {
  id: number
  date: string
  quantity: number
  reason: string
  appointmentId?: number | null
}

export type DiabetesType = 'None' | 'Type1' | 'Type2'
export type YesNoUnknown = 'Unknown' | 'Yes' | 'No'
export type Footwear = 'Social' | 'Sneakers' | 'HighHeels' | 'Sandals' | 'Boots' | 'Other'
export type SkinFinding = 'Hyperkeratosis' | 'Fissures' | 'InterdigitalMycosis' | 'PlantarWart' | 'Hyperhidrosis' | 'Anhidrosis' | 'Bromhidrosis'
export type NailFinding = 'Onychocryptosis' | 'Onychomycosis' | 'Onychogryphosis' | 'Onycholysis' | 'PincerNail'
export type Deformity = 'HalluxValgus' | 'ClawHammerToes'
export type Arch = 'NotAssessed' | 'Normal' | 'Flat' | 'Cavus'
export type Gait = 'NotAssessed' | 'Neutral' | 'Pronated' | 'Supinated'
export type Sensitivity = 'NotAssessed' | 'Preserved' | 'Reduced' | 'Absent'
export type FootTemperature = 'NotAssessed' | 'Normal' | 'Cold' | 'Warm'

export interface GeneralHealth {
  diabetes: DiabetesType
  usesInsulin: boolean | null
  glycemiaControlled: YesNoUnknown
  hypertension: boolean
  circulatoryProblems: boolean
  heartDisease: boolean
  pacemaker: boolean
  pregnant: boolean
  anticoagulant: boolean
  infectiousDisease: boolean
  infectiousDiseaseDetail: string | null
  allergies: boolean
  allergiesDetail: string | null
  medications: string | null
  surgeries: string | null
  otherDiseases: string | null
}

export interface Habits {
  occupation: string | null
  footwear: Footwear | null
  shoeSize: string | null
  socks: string | null
  physicalActivity: string | null
  smoker: boolean
  nailCutting: string | null
}

export interface FootExam {
  skin: SkinFinding[]
  nails: NailFinding[]
  deformities: Deformity[]
  arch: Arch
  gait: Gait
  sensitivity: Sensitivity
  pulsesPalpable: boolean | null
  temperature: FootTemperature
  edema: boolean
  notes: string | null
}

export interface AnamnesisContent {
  chiefComplaint: string | null
  health: GeneralHealth
  habits: Habits
  rightFoot: FootExam
  leftFoot: FootExam
  conduct: string | null
}

export interface Anamnesis {
  id: number
  patientId: number
  version: number
  createdAt: string
  professionalId: number
  professionalName: string
  patientConfirmed: boolean
  content: AnamnesisContent
}

export interface AnamnesisVersionSummary {
  version: number
  createdAt: string
  professionalName: string
}

export interface AnamnesisAlert {
  code: string
  label: string
}
