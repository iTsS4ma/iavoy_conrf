import { useMemo, useState } from 'react'
import { Card, Icon, Input, Spinner } from '@/shared/ui'
import { useDocumentText } from '../api/rules.api'
import type { RulePreview } from '../types'

type Piece = { text: string; ids: string[] }

const squash = (t: string) => t.replace(/\s+/g, ' ')

/**
 * Corta el texto en tramos marcando dónde están las citas (y lo buscado). Se compara sin importar espacios ni saltos
 * de línea, igual que el programa al comprobar la cita, pero se muestra el texto original con sus párrafos.
 */
function highlight(text: string, marks: { id: string; quote: string }[]): Piece[] {
  // Texto aplanado y, por cada carácter, su posición en el original
  let flat = ''
  const pos: number[] = []
  for (let i = 0; i < text.length; i++) {
    const space = /\s/.test(text[i])
    if (space && flat.endsWith(' ')) continue
    flat += space ? ' ' : text[i].toLowerCase()
    pos.push(i)
  }
  pos.push(text.length)
  const ranges: { start: number; end: number; id: string }[] = []
  for (const m of marks) {
    const q = squash(m.quote).trim().toLowerCase()
    if (q.length < 3) continue
    let at = flat.indexOf(q)
    while (at !== -1) {
      ranges.push({ start: pos[at], end: pos[at + q.length - 1] + 1, id: m.id })
      at = flat.indexOf(q, at + q.length)
    }
  }
  if (!ranges.length) return [{ text, ids: [] }]
  const cuts = [...new Set([0, text.length, ...ranges.flatMap((r) => [r.start, r.end])])].sort((x, y) => x - y)
  const out: Piece[] = []
  for (let i = 0; i < cuts.length - 1; i++) {
    const [x, y] = [cuts[i], cuts[i + 1]]
    out.push({ text: text.slice(x, y), ids: ranges.filter((r) => r.start <= x && r.end >= y).map((r) => r.id) })
  }
  return out
}

/** El documento de requisitos leído en la app, con las citas de cada regla o requerimiento marcadas. */
export function DocumentTextCard({ repoId, rules }: { repoId: string; rules: RulePreview[] }) {
  const { data, isLoading } = useDocumentText(repoId)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const marks = useMemo(
    () => [
      ...rules.filter((r) => r.quote).map((r) => ({ id: r.id, quote: r.quote ?? '' })),
      ...(search.trim().length >= 3 ? [{ id: 'búsqueda', quote: search }] : []),
    ],
    [rules, search],
  )
  const text = data?.text ?? ''
  const pieces = useMemo(() => (text ? highlight(text, marks) : []), [text, marks])

  if (isLoading) return <Card className="p-5"><Spinner className="w-4 h-4" /></Card>
  if (!data?.name) return null
  const quoted = rules.filter((r) => r.quote).length
  const found = new Set(pieces.flatMap((p) => p.ids))

  return (
    <Card className="p-5 sm:p-6">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-start gap-2 text-left">
        <Icon name="chevron" className={open ? 'mt-1 w-3.5 h-3.5 shrink-0 rotate-90 transition-transform' : 'mt-1 w-3.5 h-3.5 shrink-0 transition-transform'} />
        <span className="min-w-0">
          <span className="font-semibold">Documento de requisitos</span>
          <span className="block text-sm text-slate-500 break-words">
            {data.name} · {data.origin === 'subido' ? 'el que se importó en la app' : 'el del repositorio'}
            {data.text && ` · ${quoted ? `${[...found].filter((id) => id !== 'búsqueda').length} de ${quoted} citas encontradas` : 'sin citas para marcar'}`}
          </span>
        </span>
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          {data.unreadable ? (
            <p className="text-sm text-amber-700 dark:text-amber-300">El documento no tiene texto que se pueda leer (¿es un PDF escaneado?). Sube una versión en Word o un PDF con texto.</p>
          ) : (
            <>
              <p className="text-xs text-slate-500">Lo marcado es la cita de cada regla o requerimiento; pasa el cursor para ver cuál. Si algo salió mal, corrígelo con «Editar» en la tabla.</p>
              <Input placeholder="Buscar en el documento" aria-label="Buscar en el documento" value={search} onChange={(e) => setSearch(e.target.value)} />
              <div className="max-h-[28rem] overflow-y-auto scroll-thin rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-sm leading-relaxed whitespace-pre-wrap break-words">
                {pieces.map((p, i) =>
                  p.ids.length ? (
                    <mark key={i} title={p.ids.join(', ')} className={p.ids.includes('búsqueda') ? 'bg-sky-200 dark:bg-sky-500/40 rounded' : 'bg-amber-200 dark:bg-amber-500/40 rounded'}>
                      {p.text}
                    </mark>
                  ) : (
                    <span key={i}>{p.text}</span>
                  ),
                )}
              </div>
              {data.truncated && <p className="text-xs text-slate-400">El documento es muy largo: se muestra el inicio.</p>}
            </>
          )}
        </div>
      )}
    </Card>
  )
}
