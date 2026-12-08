import { describe, expect, it } from 'vitest'
import type { BusinessRuleResult } from '@/features/rules/types'
import { coverage, plainRequirement, PRIORITY, statusOf } from '@/features/rules/utils/rules'

const rule = (id: string, status: BusinessRuleResult['status']) => ({ id, status, tests: [], evidence: [], detail: '' }) as unknown as BusinessRuleResult

describe('requerimientos funcionales', () => {
  it('dicen sus estados como funciones', () => {
    expect(statusOf('requerimiento', 'cumple').label).toBe('Implementado')
    expect(statusOf('requerimiento', 'no_cumple').label).toBe('Con fallas')
    expect(statusOf('requerimiento', 'no_implementada').label).toBe('No implementado')
    expect(statusOf('regla', 'cumple').label).toBe('Cumple')
    expect(statusOf('requerimiento', 'sin_verificar').label).toBe('Sin verificar')
  })

  it('su importancia es prioridad', () => {
    expect([PRIORITY.alta.label, PRIORITY.media.label, PRIORITY.baja.label]).toEqual(['Indispensable', 'Deseable', 'Opcional'])
  })

  it('cobertura funcional: implementados de los que se hacen en el código', () => {
    const rules = [rule('RF-001', 'cumple'), rule('RF-002', 'no_implementada'), rule('RF-003', 'no_cumple'), rule('RF-004', 'cumple'), rule('RF-005', 'fuera_del_codigo')]
    expect(coverage(rules)).toEqual({ done: 2, total: 4, pct: 50 })
    expect(coverage([])).toEqual({ done: 0, total: 0, pct: 0 })
    expect(plainRequirement(rules[1]).text).toMatch(/No encontré en el código la función/)
  })
})
