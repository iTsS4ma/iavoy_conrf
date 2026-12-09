# Requerimientos funcionales y edición del documento

Copia de trabajo de IA voy con tres cambios pedidos: requerimientos funcionales con el mismo flujo que las reglas de
negocio, leer en la app el documento PDF o Word que se sube, y un apartado para editar lo que se sacó de él.

## 1. Requerimientos funcionales (RF) = mismo flujo que las reglas de negocio (RN)

- Un solo archivo, `reglas_negocio.toml`. La clase sale del prefijo del `id`:
  - `RN-###` = regla de negocio (restricción o política: «el stock nunca es negativo»).
  - `RF-###` = requerimiento funcional (qué debe permitir hacer el sistema: «el usuario puede registrar un producto»).
- Como comparten formato, a los RF les aplica todo lo que ya existía: borrador → aprobación, dudas con Sí/No, ejemplos
  Dado/Cuando/Entonces, pruebas generadas por IA, arnés, prueba de fuerza, reporte y comparativa.
- Las pruebas se ligan igual: `def test_rf001_…` o `@pytest.mark.regla("RF-001")`.
- El importador (IA) clasifica cada punto del documento (`clase`: regla o requerimiento) y numera cada clase por separado
  (RN-001, RN-002… y RF-001, RF-002…).
- **Cada uno tiene su apartado.**
  - Configuración tiene las pestañas General · **Reglas de negocio** · **Requerimientos funcionales**.
  - El documento se sube una vez (en cualquiera de las dos) y de ahí salen las dos cosas.
  - Cada pestaña muestra solo lo suyo: preguntas, tabla de aprobación («Aprobación de reglas de negocio» / «Aprobación de requerimientos funcionales»), agregar a mano y «Escribe con tus palabras» ya de esa clase, y el documento con sus citas marcadas.
  - «Preparar todo» es uno solo para los dos (las pruebas se generan y corren juntas).
  - Si el documento no trajo requerimientos, su pestaña lo dice y deja agregarlos a mano.
- En el reporte, la pestaña «Reglas y requerimientos» muestra los resultados en dos tarjetas separadas («Reglas de negocio» y «Requerimientos funcionales»), cada una con su resumen (cumplen / no cumplen / sin verificar).

### En qué se distinguen de las reglas de negocio

Comparten el proceso (aprobar, «Preparar todo», pruebas, prueba de fuerza), pero un requerimiento se escribe, se edita y se
presenta como lo que es: una función que el sistema debe ofrecer.

| | Regla de negocio (RN) | Requerimiento funcional (RF) |
|---|---|---|
| Se escribe | Como en el programa original: la IA la redacta (título + descripción) y separa las compuestas | La IA lo analiza y lo reescribe con la estructura **«El sistema debe + verbo en infinitivo + a quién + qué hará»** («El sistema debe permitir al organizador registrar escuderías»); el a quién queda también en `actor` |
| Importancia | Gravedad: Alta / Media / Baja | **Prioridad**: Indispensable / Deseable / Opcional (es la misma `severidad`, leída como prioridad) |
| Escenarios | Ejemplos | **Criterios de aceptación** |
| Resultado | Cumple / No cumple / No implementada | **Implementado / Con fallas / No implementado** |
| Resumen del reporte | «X de Y reglas se cumplen» | **Cobertura funcional**: X de Y funciones implementadas y funcionando, con barra |

Al leer el documento: las reglas de negocio se sacan igual que en el programa original; los requerimientos se reescriben
con la estructura (uno por cada requerimiento del documento) y, si alguno no quedó así, se marca con una duda para
corregirlo con «Editar». «Escribe con tus palabras» usa la misma estructura para los requerimientos.

## 2. Leer el documento subido

- Al importar un PDF (con texto) o un Word desde Configuración → Reglas, o automáticamente al analizar, se guarda su texto
  (tabla `rules_document`, uno por proyecto).
- La tarjeta «Documento de requisitos» (paso 2) lo muestra con la cita de cada regla o requerimiento marcada y un buscador.
  Si nunca se importó en la app, muestra el documento del repositorio. Un PDF escaneado se avisa como ilegible.

## 3. Editar lo que salió del documento

En cada fila, «Editar» abre un formulario con título, descripción, gravedad, tipo de prueba, fuente, cita y ejemplos.

- Si cambia la cita, se vuelve a buscar en el texto guardado del documento (`cita_verificada`).
- Si una aprobada cambia de título, descripción o ejemplos, vuelve a borrador: hay que aprobarla otra vez y rehacer su prueba.
- «Quitar» borra una que no debió salir; «Agregar a mano» crea una regla o requerimiento en borrador sin IA.
- Funciona sobre las reglas guardadas en la app y sobre la copia de trabajo del repo (GitHub no se toca: hay que descargar
  el archivo y hacer commit, igual que antes).

## API nueva

| Método | Ruta | Qué hace |
|---|---|---|
| PUT | `/api/projects/{id}/reglas/regla/{rule_id}` | Corrige campos y ejemplos |
| DELETE | `/api/projects/{id}/reglas/regla/{rule_id}` | Quita una regla o requerimiento |
| POST | `/api/projects/{id}/reglas/manual` | Agrega a mano (`clase`: regla o requerimiento) |
| GET | `/api/projects/{id}/reglas/texto` | Texto del documento de requisitos |

`POST /api/projects/{id}/reglas/redactar` acepta además `clase`. La vista de cada regla trae `clase`.

## Archivos tocados

- Backend:
  - `app/analyses/reglas.py`: ids RN/RF, `is_requirement`, `set_scenarios`, booleanos en `set_fields`.
  - `app/analysis/ia_voy_reglas.py` y `app/projects/reglas_pruebas.py`: `test_rf###`.
  - `app/projects/reglas_importar.py`: `clase`, `ids_for` y `readable_text`.
  - `app/projects/reglas.py`: endpoints nuevos.
  - `app/projects/reglas_auto.py`: guarda el texto.
  - `app/db.py`: tabla `rules_document`.
  - `app/analyses/reglas_store.py`.
- Frontend:
  - Pestaña «Requerimientos funcionales» en `SettingsPage.tsx`; resultados separados en `RulesTab.tsx`.
  - `RuleEditor.tsx` y `DocumentTextCard.tsx` (nuevos).
  - `RulesApprovalTable.tsx`, `WriteRuleCard.tsx`, `RulesSettings.tsx`.
  - `types.ts`, `rules.api.ts`, `endpoints.ts`, ícono `pencil`.
  - Simulación MSW (`mocks/rules.ts`, `mocks/handlers/index.ts`).
- Pruebas:
  - `backend/tests/test_requerimientos.py` (12 nuevas).
  - Prueba e2e «requerimientos funcionales…».
  - Mensaje de formato actualizado en las pruebas existentes.

## Verificación

- Backend: `pytest`: 631 a 632 pasan y 6 se saltan. `test_la_prueba_de_fuerza_acepta_varias_pruebas_por_regla` a veces falla y a veces pasa; ya fallaba antes de este cambio en el repo original. `ruff check` sin errores.
- Frontend:
  - `tsc -b` y `oxlint` sin errores.
  - `vitest`: 90 pasan.
  - Playwright: pasan las 29 pruebas de punta a punta, incluida la del apartado de requerimientos.
