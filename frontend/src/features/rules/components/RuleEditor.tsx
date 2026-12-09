import { useState } from 'react'
import type { Severity } from '@/shared/types/common'
import { Button, Icon, Input, Label, Modal, SegmentedControl, Select, Spinner } from '@/shared/ui'
import type { RuleClass, RuleEdit, RuleKind, RuleNew, RulePreview, RuleScenario } from '../types'

const KINDS: { value: RuleKind; label: string }[] = [
  { value: 'datos', label: 'Datos' },
  { value: 'flujo', label: 'Flujo' },
  { value: 'calculo', label: 'Cálculo' },
  { value: 'permisos', label: 'Permisos' },
  { value: 'auditoria', label: 'Auditoría' },
  { value: 'integracion', label: 'Integración' },
  { value: 'proceso', label: 'Proceso (fuera del código)' },
]

const areaClass =
  'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent p-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15'


/**
 * Corregir lo que salió del documento (o escribir uno a mano): título, descripción, gravedad, tipo, fuente, cita del
 * documento y ejemplos Dado/Cuando/Entonces. `rule` = editar esa; sin `rule` = agregar una nueva.
 */
export function RuleEditor({ rule, defaultClase, busy, onCancel, onSave }: {
  rule?: RulePreview
  /** En el apartado de requerimientos (o de reglas) lo nuevo ya es de esa clase */
  defaultClase?: RuleClass
  busy: boolean
  onCancel: () => void
  onSave: (body: RuleEdit | RuleNew) => void
}) {
  const [clase, setClase] = useState<RuleClass>(rule?.clase ?? defaultClase ?? 'regla')
  const [title, setTitle] = useState(rule?.title ?? '')
  const [actor, setActor] = useState(rule?.actor ?? '')
  const [description, setDescription] = useState(rule?.description ?? '')
  const [severity, setSeverity] = useState<Severity>(rule?.severity ?? 'media')
  const [tipo, setTipo] = useState<RuleKind | ''>(rule?.tipo ?? '')
  const [source, setSource] = useState(rule?.source ?? '')
  const [quote, setQuote] = useState(rule?.quote ?? '')
  const [scenarios, setScenarios] = useState<RuleScenario[]>(rule?.scenarios ?? [])

  // Un requerimiento funcional se escribe distinto: quién lo usa, qué acción, para qué, prioridad y criterios de aceptación
  const rf = clase === 'requerimiento'
  const item = rf ? 'Criterio' : 'Ejemplo'
  const setScenario = (i: number, key: keyof RuleScenario, value: string) =>
    setScenarios((list) => list.map((s, n) => (n === i ? { ...s, [key]: value } : s)))
  const complete = scenarios.filter((s) => s.given.trim() && s.when.trim() && s.then.trim())
  const incomplete = scenarios.length !== complete.length
  const valid = title.trim() && description.trim() && !incomplete

  const save = () => {
    const body: RuleEdit = {
      title: title.trim(),
      ...(rf ? { actor: actor.trim() } : {}),
      description: description.trim(),
      severity,
      source: source.trim(),
      quote: quote.trim(),
      scenarios: complete,
      ...(tipo ? { tipo } : {}),
    }
    onSave(rule ? body : ({ ...body, clase } as RuleNew))
  }

  return (
    <Modal onClose={onCancel} className="max-w-2xl p-5 sm:p-6">
      <h2 className="font-semibold">{rule ? `Editar ${rule.id}` : clase === 'requerimiento' ? 'Agregar un requerimiento funcional' : defaultClase ? 'Agregar una regla de negocio' : 'Agregar a mano'}</h2>
      <p className="mt-1 text-sm text-slate-500">
        {rule
          ? 'Corrige lo que la IA sacó del documento. Si estaba aprobada y cambias su texto o sus ejemplos, vuelve a borrador para revisarla otra vez.'
          : 'Sin IA: entra como borrador para que la revises y la apruebes.'}
      </p>
      <div className="mt-4 space-y-3">
        {!rule && !defaultClase && (
          <div>
            <Label>Qué es</Label>
            <SegmentedControl
              options={[{ value: 'regla', label: 'Regla de negocio' }, { value: 'requerimiento', label: 'Requerimiento funcional' }]}
              value={clase}
              onChange={setClase}
            />
          </div>
        )}
        {rf && (
          <div>
            <Label htmlFor="rule-actor">Quién lo usa (actor)</Label>
            <Input id="rule-actor" value={actor} maxLength={120} placeholder="cajero, agente de soporte, administrador…" onChange={(e) => setActor(e.target.value)} />
          </div>
        )}
        <div>
          <Label htmlFor="rule-title">{rf ? 'Requerimiento (El sistema debe + verbo + a quién + qué hará)' : 'Título'}</Label>
          <Input id="rule-title" value={title} maxLength={120} placeholder={rf ? 'El sistema debe permitir al organizador registrar escuderías' : undefined} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="rule-description">{rf ? 'Descripción (misma estructura, con el detalle)' : 'Descripción'}</Label>
          <textarea id="rule-description" value={description} maxLength={2000} rows={3} onChange={(e) => setDescription(e.target.value)} className={areaClass} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="rule-severity">{rf ? 'Prioridad' : 'Gravedad si no se cumple'}</Label>
            <Select id="rule-severity" value={severity} onChange={(e) => setSeverity(e.target.value as Severity)}>
              <option value="alta">{rf ? 'Indispensable' : 'Alta'}</option>
              <option value="media">{rf ? 'Deseable' : 'Media'}</option>
              <option value="baja">{rf ? 'Opcional' : 'Baja'}</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="rule-kind">Tipo de prueba</Label>
            <Select id="rule-kind" value={tipo} onChange={(e) => setTipo(e.target.value as RuleKind | '')}>
              {!rule?.tipo && <option value="">Sin tipo</option>}
              {KINDS.map((k) => (
                <option key={k.value} value={k.value}>{k.label}</option>
              ))}
            </Select>
          </div>
        </div>
        <div>
          <Label htmlFor="rule-source">Fuente (capítulo, página u hoja del documento)</Label>
          <Input id="rule-source" value={source} maxLength={120} onChange={(e) => setSource(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="rule-quote">Cita del documento (se busca tal cual en el texto del documento)</Label>
          <textarea id="rule-quote" value={quote} maxLength={2000} rows={2} onChange={(e) => setQuote(e.target.value)} className={areaClass} />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <Label className="mb-0">{rf ? 'Criterios de aceptación (Dado · Cuando · Entonces)' : 'Ejemplos (Dado · Cuando · Entonces)'}</Label>
            <Button variant="ghost" disabled={scenarios.length >= 10} onClick={() => setScenarios((l) => [...l, { given: '', when: '', then: '' }])}>
              <Icon name="plus" className="w-4 h-4" />
              {rf ? 'Agregar criterio' : 'Agregar ejemplo'}
            </Button>
          </div>
          {scenarios.length === 0 && (
            <p className="text-xs text-slate-400">
              {rf ? 'Sin criterios. Cada criterio dice cuándo la función está bien hecha y se vuelve una prueba.' : 'Sin ejemplos. Con ejemplos concretos la prueba que se genera es más precisa.'}
            </p>
          )}
          <ul className="mt-1 space-y-2">
            {scenarios.map((s, i) => (
              <li key={i} className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1.5">
                <Input aria-label={`${item} ${i + 1}: dado`} placeholder="Dado (cómo está el sistema)" value={s.given} onChange={(e) => setScenario(i, 'given', e.target.value)} />
                <Input aria-label={`${item} ${i + 1}: cuando`} placeholder="Cuando (qué pasa)" value={s.when} onChange={(e) => setScenario(i, 'when', e.target.value)} />
                <Input aria-label={`${item} ${i + 1}: entonces`} placeholder="Entonces (qué debe ocurrir)" value={s.then} onChange={(e) => setScenario(i, 'then', e.target.value)} />
                <Button variant="ghost" onClick={() => setScenarios((l) => l.filter((_, n) => n !== i))}>{rf ? 'Quitar criterio' : 'Quitar ejemplo'}</Button>
              </li>
            ))}
          </ul>
          {incomplete && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">Completa los tres campos de cada {item.toLowerCase()} o quítalo.</p>}
        </div>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button onClick={save} disabled={!valid || busy}>
          {busy ? <Spinner className="w-4 h-4" /> : <Icon name="check" className="w-4 h-4" />}
          Guardar
        </Button>
      </div>
    </Modal>
  )
}
