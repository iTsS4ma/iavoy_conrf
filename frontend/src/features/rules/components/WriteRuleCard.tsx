import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toastError } from '../utils/errors'
import { toast } from '@/shared/hooks/useToast'
import { Button, Card, Icon, SegmentedControl, Spinner } from '@/shared/ui'
import type { RuleClass } from '../types'
import { projectRulesQuery, rulesApi } from '../api/rules.api'

/** «Escribe una regla con tus palabras» (docs/PLAN_REGLAS_AUTOMATICO.md, paso 5): la IA la redacta y entra en borrador. */
export function WriteRuleCard({ repoId, canWrite, clase: fixed }: { repoId: string; canWrite?: boolean; clase?: RuleClass }) {
  const queryClient = useQueryClient()
  const [text, setText] = useState('')
  const [clase, setClase] = useState<RuleClass>(fixed ?? 'regla')
  const write = useMutation({
    mutationFn: () => rulesApi.writeRule(repoId, text, clase),
    onSuccess: (saved) => {
      queryClient.setQueryData(projectRulesQuery(repoId).queryKey, saved)
      setText('')
      toast(saved.messages?.[0] ?? 'Regla agregada en borrador')
    },
    onError: (e) => toastError(e, () => write.mutate()),
  })

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="font-semibold">{fixed === 'requerimiento' ? 'Escribe un requerimiento con tus palabras' : fixed === 'regla' ? 'Escribe una regla con tus palabras' : 'Escribe una regla o un requerimiento con tus palabras'}</h2>
      <p className="mt-1 text-sm text-slate-500">
        {clase === 'regla'
          ? 'Por ejemplo: «un descuento de más del 20% lo aprueba el gerente». La IA la convierte en una regla de negocio con ejemplos y te pregunta lo que falte; entra como borrador para que la apruebes.'
          : 'Por ejemplo: «el usuario puede buscar productos por nombre». La IA lo convierte en un requerimiento funcional con ejemplos y te pregunta lo que falte; entra como borrador para que lo apruebes.'}
      </p>
      {!fixed && (
      <SegmentedControl
          className="mt-3"
          options={[{ value: 'regla', label: 'Regla de negocio' }, { value: 'requerimiento', label: 'Requerimiento funcional' }]}
          value={clase}
          onChange={setClase}
        />
      )}
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={1000}
        rows={3}
        aria-label={clase === 'regla' ? 'Regla con tus palabras' : 'Requerimiento con tus palabras'}
        className="mt-3 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent p-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
      />
      <div className="mt-2">
        <Button onClick={() => write.mutate()} disabled={!text.trim() || write.isPending || canWrite === false}>
          {write.isPending ? <Spinner className="w-4 h-4" /> : <Icon name="wand" className="w-4 h-4" />}
          {clase === 'regla' ? 'Agregar la regla' : 'Agregar el requerimiento'}
        </Button>
      </div>
    </Card>
  )
}
