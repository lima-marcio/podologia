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
