import { api } from '../lib/api'
import type { AnamnesisAlert } from '../lib/types'
import { useData } from '../lib/useData'
import { Badge } from './ui'

/** Selos de alerta clínico (derivados da última anamnese). Visíveis a toda a equipe. */
export function PatientAlerts({ patientId, refreshKey = 0 }: { patientId: number; refreshKey?: number }) {
  const { data } = useData(() => api.get<AnamnesisAlert[]>(`/patients/${patientId}/alerts`), [patientId, refreshKey])
  if (!data?.length) return null
  return (
    <div className="flex flex-wrap gap-2" aria-label="Alertas clínicos">
      {data.map((a) => (
        <Badge key={a.code} className="border-danger/30 bg-danger-soft text-danger">⚠ {a.label}</Badge>
      ))}
    </div>
  )
}
