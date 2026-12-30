import { useMemo } from 'react'
import { create } from 'zustand'
import { aprender, ajustePara, catalogo, equipoDe, existencias, gastosFijos, NO_TUNING, simulate, toRecipe, toStyle, WATERS, type Aprendido, type ClaveMedida, type Datos, type Equipment, type Recipe, type Stage, type TableName, type Tuning } from '../../engine/src/index'

export type View = 'elegir' | 'hoy' | 'disenar' | 'grifo' | 'inicio' | 'hacer' | 'probar' | 'cervezas' | 'almacen' | 'mas' | 'calculadoras' | 'equipo' | 'copias' | 'tablas'
export const STAGES: { id: Stage; tab: string; text: string }[] = [
  { id: 'molienda', tab: 'Maltas', text: 'Más malta suele dar más alcohol. Ajusta los kilos y revisa la previsión.' },
  { id: 'macerado', tab: 'Macerado', text: 'Una temperatura más baja suele dar un final más seco. Una más alta aporta cuerpo.' },
  { id: 'hervido', tab: 'Lúpulos', text: 'El lúpulo da amargor si hierve mucho rato y aroma si entra al final.' },
  { id: 'fermentacion', tab: 'Levadura', text: 'La levadura convierte el azúcar en alcohol y gas. Cada una trabaja bien en su temperatura.' },
  { id: 'vaso', tab: 'Embotellado', text: 'El azúcar que añades al embotellar hace las burbujas.' }]
/** Pasos del asistente: estilo, las cinco etapas y el resumen */
export const pasoDe = (s: { ini: boolean; fin: boolean; stage: number }) => s.ini ? 0 : s.fin ? 6 : s.stage + 1
export const irPaso = (k: number) => { if (k <= 0) set({ ini: true, fin: false, stage: 0, cam: 4, p: null, playing: false }); else if (k >= 6) set({ ini: false, fin: true, cam: 4, p: null, playing: false }); else goStage(k - 1) }
export interface Simulacion { id: string; data: Recipe }
export interface Importacion { nombre: string; fecha: string; report: { tabla: string; origen: string; leidas: number; importadas: number; huerfanas: number }[] }
/** Un día de elaboración en marcha. Las horas van en milisegundos */
export interface Jornada { receta: Recipe; inicio: number; mod: number; paso: number; hechos: string[]; medidas: Partial<Record<ClaveMedida, number>>; avisados: string[]; crono: { paso: string; fin: number | null; queda: number; total: number } | null; hervido: number | null; minHervido: number | null }
interface Borrador { recipe: Recipe; recipeId: string; saved: Recipe | null; paso?: number }
interface State {
  ready: boolean; error: string; datos: Datos; simulaciones: Simulacion[]; equipo: Equipment; equipos: Equipment[]; importacion: Importacion | null; base: string
  recipe: Recipe; recipeId: string; saved: Recipe | null; past: Recipe[]; future: Recipe[]; anterior?: Borrador
  view: View; stage: number; cam: number | null; p: number | null; playing: boolean; toast: string; brew: number | null; tira: number | null; fin: boolean; ini: boolean; sucio: boolean; jornada: Jornada | null; ejemplo: boolean
}
const KEY = 'brassia-borrador-2'
export const useStore = create<State>()(() => ({ ready: false, error: '', past: [], future: [], saved: null, view: 'inicio', fin: true, ini: false, sucio: false, tira: null, stage: 0, cam: 4, p: null, playing: false, toast: '', brew: null } as unknown as State))
export const { getState: get, setState: set } = useStore

/* ---------- Servidor ---------- */
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let r: Response
  const raw = body instanceof Blob
  try { r = await fetch('/api/' + path, { method, headers: body === undefined ? undefined : { 'content-type': raw ? 'application/octet-stream' : 'application/json' }, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) }) } catch { throw new Error('La aplicación no responde. Comprueba que Brau meister sigue en marcha.') }
  if (r.status === 204) return undefined as T
  const j = await r.json().catch(() => null)
  if (!r.ok) throw new Error(j?.error ?? `Error ${r.status}`)
  return j as T
}
export async function cargar(first = false) {
  try {
    const t = await api<{ datos: Datos; simulaciones: Simulacion[]; equipos: Equipment[]; importacion: Importacion | null; base: string; jornada: Jornada | null; ejemplo: boolean }>('todo')
    const equipo = t.equipos.find(e => e.id === 'mi-equipo') ?? equipoDe(t.datos)
    set({ ...t, equipo, ready: true, error: '' })
    if (first) {
      let d: (Borrador & { anterior?: Borrador }) | null = null
      try { d = JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { /* sin borrador */ }
      if (d?.recipe?.grains && d.recipe.mash) {
        restaurar(d, d.anterior?.recipe?.mash ? d.anterior : undefined)
      } else abrirPrimera()
    } else if (!sigueAbierta()) abrirPrimera()
  } catch (e) { set({ error: (e as Error).message, ready: get().ready }) }
}
const sigueAbierta = () => { const { recipeId: id, datos, simulaciones } = get(); return !id || (id[0] === 'r' ? datos.recetas.some(r => 'r' + r.id === id) : simulaciones.some(s => s.id === id)) }
const abrirPrimera = () => { const last = [...get().datos.recetas].sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? ''))[0]; if (last) openRecipe('r' + last.id); else nueva(true) }
/** Ejecuta un cambio en el servidor y avisa si falla */
export async function intentar<T>(fn: () => Promise<T>, ok?: string): Promise<T | undefined> { try { const r = await fn(); if (ok) say(ok); return r } catch (e) { say((e as Error).message, true); return undefined } }
export async function guardarFila(tabla: TableName, row: Record<string, unknown>, ok = 'Guardado') {
  return intentar(async () => {
    const out = await api<{ id: number }>(row.id === undefined ? `tabla/${tabla}` : `tabla/${tabla}/${row.id}`, row.id === undefined ? 'POST' : 'PUT', row)
    const d = get().datos, xs = d[tabla] as unknown as { id: number }[]
    set({ datos: { ...d, [tabla]: xs.some(x => x.id === out.id) ? xs.map(x => x.id === out.id ? out : x) : [...xs, out] } }); return out
  }, ok)
}
export async function borrarFila(tabla: TableName, id: number) {
  return intentar(async () => { await api(`tabla/${tabla}/${id}`, 'DELETE'); if (tabla === 'recetas') await cargar(); else { const d = get().datos; set({ datos: { ...d, [tabla]: (d[tabla] as unknown as { id: number }[]).filter(x => x.id !== id) } }) } return true }, 'Borrado')
}

const borrador = (s: State): Borrador => ({ recipe: s.recipe, recipeId: s.recipeId, saved: s.saved, paso: pasoDe(s) })
function restaurar(d: Borrador, anterior?: Borrador) {
  abrir(d.recipe, d.recipeId)
  set({ anterior, saved: JSON.stringify(d.saved) === JSON.stringify(d.recipe) ? d.recipe : d.saved })
  if (d.paso !== undefined && d.paso >= 0 && d.paso <= 6) irPaso(d.paso)
}
// Solo se guarda una versión anterior. Recuperarla intercambia ambos borradores.
export const reservarBorrador = () => set({ anterior: borrador(get()) })
export function recuperarBorrador() {
  const s = get()
  if (!s.anterior) return
  restaurar(s.anterior, s.recipe !== s.saved ? borrador(s) : undefined)
  set({ view: 'hacer' })
}
let timer = 0
function persistir() {
  timer = 0
  const s = get()
  try { localStorage.setItem(KEY, JSON.stringify({ ...borrador(s), anterior: s.anterior })) } catch { /* almacenamiento no disponible */ }
}
useStore.subscribe((s, o) => {
  if (!s.recipe || (s.recipe === o.recipe && s.saved === o.saved && s.anterior === o.anterior && pasoDe(s) === pasoDe(o))) return
  clearTimeout(timer)
  timer = window.setTimeout(persistir, 300)
})
window.addEventListener('pagehide', () => { if (timer) { clearTimeout(timer); persistir() } })
let last = 0
/** Cambia la receta. Los movimientos seguidos de un control cuentan como un solo paso para deshacer. */
export function edit(fn: (r: Recipe) => Recipe, separar = false) {
  const s = get(), now = Date.now(), join = !separar && now - last < 600 && s.past.length > 0
  last = separar ? 0 : now; set({ recipe: fn(s.recipe), past: join ? s.past : [...s.past.slice(-59), s.recipe], future: [] })
}
export const undo = () => { const s = get(), r = s.past.at(-1); last = 0; if (r) set({ recipe: r, past: s.past.slice(0, -1), future: [s.recipe, ...s.future] }) }
export const redo = () => { const s = get(), r = s.future[0]; last = 0; if (r) set({ recipe: r, future: s.future.slice(1), past: [...s.past, s.recipe] }) }
let toastTimer = 0
export const say = (toast: string, long = false) => { set({ toast }); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => set({ toast: '' }), long ? 7000 : 3200) }
const abrir = (recipe: Recipe, recipeId: string) => { last = 0; set({ recipe, recipeId, saved: recipe, past: [], future: [], p: null, playing: false, stage: 0, cam: 4, fin: true, ini: false }) }
export function openRecipe(id: string) {
  const s = get()
  if (id[0] === 'r') { const r = s.datos.recetas.find(x => 'r' + x.id === id); if (r) abrir(toRecipe(s.datos, r, s.equipo), id) } else { const x = s.simulaciones.find(q => q.id === id); if (x) abrir(x.data, id) }
}
/** Abre una receta que aún no está guardada */
export const abrirSuelta = (r: Recipe) => { abrir(r, ''); set({ saved: null }) }
export function nueva(inicial = false) {
  const { datos, equipo } = get(), c = catalogo(datos), base = toRecipe(datos, { id: -1, nombre: 'Receta nueva', litros_despues: 20 } as Datos['recetas'][number], equipo, c)
  // de lo que hay en el almacén, aquello de lo que más queda
  const hay = existencias(datos), mas = <T extends { id: string }>(xs: T[]) => [...xs].sort((a, b) => Math.max(0, hay.get(Number(b.id.slice(1)))?.quedan ?? 0) - Math.max(0, hay.get(Number(a.id.slice(1)))?.quedan ?? 0))[0] as T | undefined
  const malt = mas(c.fermentables.filter(f => f.group === 'base')), lupulo = mas(c.hops), levadura = mas(c.yeasts), t = datos.tipos_cerveza.find(x => /american pale ale/i.test(x.nombre ?? '')) ?? datos.tipos_cerveza.find(x => /pale ale/i.test(x.nombre ?? '')) ?? datos.tipos_cerveza[0], styleId = t ? 't' + t.id : 't1'
  abrir({ ...base, styleId, mash: { ...base.mash, sparge: 'lotes' }, grains: malt ? [{ item: malt, kg: 4.5 }] : [], ...(levadura ? { yeast: { ...base.yeast, item: levadura } } : {}), hops: lupulo ? [{ item: lupulo, g: 25, use: 'hervido', min: 60, form: 'pellet' }] : [] }, ''); set({ saved: inicial ? get().recipe : null, fin: false, ini: true, cam: 4 })
}
/** Las elaboraciones no se tocan: al guardar un cambio sobre una se crea una simulación aparte */
export const saveRecipe = () => intentar(async () => {
  const s = get(), own = s.simulaciones.some(x => x.id === s.recipeId), out = await api<Simulacion>(own ? 'simulaciones/' + s.recipeId : 'simulaciones', own ? 'PUT' : 'POST', s.recipe)
  set({ simulaciones: own ? s.simulaciones.map(x => x.id === out.id ? out : x) : [out, ...s.simulaciones], recipeId: out.id, saved: s.recipe })
}, 'Receta guardada')
export const deleteSim = () => intentar(async () => { const s = get(); await api('simulaciones/' + s.recipeId, 'DELETE'); set({ simulaciones: s.simulaciones.filter(x => x.id !== s.recipeId) }); abrirPrimera() }, 'Receta borrada')
export const saveEquipo = (e: Equipment) => intentar(async () => { await api('equipos/' + e.id, 'PUT', e); set({ equipo: e }); edit(r => ({ ...r, equipment: e })) }, 'Equipo guardado y puesto en la receta abierta')
export const goStage = (i: number, cam = true) => { const s = get(); set({ stage: i, fin: false, ini: false, playing: false, ...(cam ? { cam: i } : {}), ...(s.p !== null ? { p: i + 0.5 } : {}) }) }

/* ---------- Derivados de la base de datos ---------- */
const memo = <A extends unknown[], R>(fn: (...a: A) => R) => { let k: A | null = null, v: R; return (...a: A) => { if (!k || a.some((x, i) => x !== k![i])) { v = fn(...a); k = a } return v } }
const cat = memo((d: Datos) => ({ ...catalogo(d), waters: WATERS })), stock = memo(existencias), styles = memo((t: Datos['tipos_cerveza']) => t.filter(x => x.di_max && x.nombre).map(toStyle)), learned = memo((d: Datos, e: Equipment) => aprender(d, e))
export const useCatalog = () => cat(useStore(s => s.datos)), useStock = () => stock(useStore(s => s.datos)), useStyles = () => styles(useStore(s => s.datos.tipos_cerveza)), useAprendido = (): Aprendido => learned(useStore(s => s.datos), useStore(s => s.equipo))
export function useTune(de?: Recipe): Tuning & { n: number } {
  const a = useAprendido(), y = useStore(s => (de ?? s.recipe).yeast.item.id), own = useStore(s => (de ?? s.recipe).equipment.id === 'mi-equipo'), d = useStore(s => s.datos)
  return useMemo(() => own ? { ...ajustePara(a, y), fijos: gastosFijos(d), n: a.n } : { ...NO_TUNING, n: 0 }, [a, y, own, d])
}
export function useResult() { const recipe = useStore(s => s.recipe), tune = useTune(); return useMemo(() => simulate(recipe, tune), [recipe, tune]) }
