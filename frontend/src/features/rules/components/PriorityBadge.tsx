import type { Severity } from '@/shared/types/common'
import { Chip } from '@/shared/ui'
import { PRIORITY } from '../utils/rules'

/** La importancia de un requerimiento funcional: Indispensable, Deseable u Opcional (en las reglas es la gravedad) */
export function PriorityBadge({ sev }: { sev: Severity }) {
  return (
    <Chip tone={PRIORITY[sev].tone} title={`Prioridad: ${PRIORITY[sev].hint}`}>
      {PRIORITY[sev].label}
    </Chip>
  )
}
