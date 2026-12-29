import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/ibm-plex-sans/wght.css'
import './styles.css'
import Almacen from './Almacen'
import Brew from './Brew'
import Cuaderno from './Cuaderno'
import { Archivo, Editor, MasView } from './Datos'
import Disenar from './Disenar'
import Equipo from './Equipo'
import Grifo from './Grifo'
import Hoy, { Pastilla } from './Hoy'
import Inicio from './Inicio'
import { useVigia, Vigia } from './jornada'
import Predict from './Predict'
import { cargar, get, redo, say, set, undo, useResult, useStore, type View } from './store'
import Utiles from './Utiles'
type Item = [View, string, string]
const GROUPS: [string, Item[]][] = [
  ['', [['inicio', 'Inicio', 'M4 11 12 4l8 7v9h-5v-6H9v6H4Z']]],
  ['Elaborar', [['hacer', 'Hacer cerveza', 'M6 3h9v18H6ZM15 7h3a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-3M9 7v10M12 7v10'], ['disenar', 'Receta a medida', 'M5 20 15 10M13 6l5 5M19 3v4M17 5h4M7 4v4M5 6h4M20 14v3M18.5 15.5h3'], ['hoy', 'Día de elaboración', 'M12 4a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM12 8v5l3 2M9 2h6'], ['probar', 'Probar cambios', 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6']]],
  ['Registro', [['grifo', 'Tirar del grifo', 'M9 3h4v7H9ZM11 10v3M7 13h10v3h-3M8 16h8l-1 5H9Z'], ['cervezas', 'Mis cervezas', 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2ZM9 9h6M9 13h6'], ['almacen', 'Almacén', 'M3 9 12 4l9 5v11H3ZM8 20v-7h8v7']]],
  ['Herramientas', [['calculadoras', 'Calculadoras', 'M6 3h12v18H6ZM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01'], ['equipo', 'Mi equipo', 'M5 5h14l-5 8v6h-4v-6Z'], ['copias', 'Copias e importar', 'M12 3v11M8 10l4 4 4-4M4 17v4h16v-4'], ['tablas', 'Todas las tablas', 'M4 5h16v14H4ZM4 10h16M4 14.5h16M10 5v14']]],
  ['Más', [['mas', 'Más', 'M5 12h.01M12 12h.01M19 12h.01']]]]
const CORTO: Partial<Record<View, string>> = { hacer: 'Elaborar', cervezas: 'Cervezas' }
const PAGES: Record<View, () => React.ReactNode> = { hoy: Hoy, disenar: Disenar, grifo: Grifo, inicio: Inicio, hacer: Brew, probar: Predict, cervezas: Cuaderno, almacen: Almacen, mas: MasView, calculadoras: Utiles, equipo: Equipo, copias: Archivo, tablas: Editor }
const PARENT: Partial<Record<View, View>> = { probar: 'hacer', hoy: 'hacer', disenar: 'hacer', grifo: 'cervezas', calculadoras: 'mas', equipo: 'mas', copias: 'mas', tablas: 'mas' }
const OLD: Record<string, View> = { elaborar: 'hacer', predecir: 'probar', cuaderno: 'cervezas', utiles: 'calculadoras', datos: 'mas' }
const fromHash = () => { const h = location.hash.slice(1); set({ view: h in PAGES ? h as View : OLD[h] ?? 'inicio' }) }
function Tint() { const s = useResult(); useEffect(() => { document.documentElement.style.setProperty('--beer', s.hex) }, [s.hex]); return null }
function Vigilar() { useVigia(); return null }
function App() {
  const view = useStore(s => s.view), toast = useStore(s => s.toast), ready = useStore(s => s.ready), error = useStore(s => s.error), jornada = useStore(s => s.jornada), Page = PAGES[view]
  useEffect(() => { void cargar(true); fromHash(); addEventListener('hashchange', fromHash)
    const key = (e: KeyboardEvent) => { if (get().view !== 'hacer' || !(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).matches?.('input:not([type=range]):not([type=checkbox]),textarea')) return; const k = e.key.toLowerCase(); if (k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo() } else if (k === 'y') { e.preventDefault(); redo() } }
    const leave = (e: BeforeUnloadEvent) => { if (get().sucio) e.preventDefault() }
    addEventListener('keydown', key); addEventListener('beforeunload', leave); return () => { removeEventListener('hashchange', fromHash); removeEventListener('keydown', key); removeEventListener('beforeunload', leave) } }, [])
  useEffect(() => { if (ready && view !== (location.hash.slice(1) || 'inicio')) location.hash = view }, [view, ready])
  useEffect(() => { scrollTo(0, 0) }, [view])
  // con la portada ya a la vista, se adelanta la descarga del 3D (salvo con el ahorro de datos activado)
  useEffect(() => { if (!ready || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return; const t = setTimeout(() => void import('./Scene').catch(() => {}), 1200); return () => clearTimeout(t) }, [ready])
  if (!ready) return <div className="boot"><strong className="logo"><i aria-hidden="true" />Brau meister</strong><p>{error || 'Abriendo tus cervezas…'}</p>{error && <button type="button" className="blue" onClick={() => void cargar(true)}>Reintentar</button>}</div>
  const main = PARENT[view] ?? view, go = (e: React.MouseEvent, v: View) => { if (get().sucio) { e.preventDefault(); say('Tienes cambios sin guardar. Guárdalos o descártalos primero.') } else if (v === 'cervezas') set({ brew: null }); else if (v === 'grifo') set({ tira: get().brew ?? get().tira }) }
  return <><Tint />{jornada && <Vigia j={jornada} />}<Vigilar /><aside><div className="tope"><a className="logo" href="#inicio" onClick={e => go(e, 'inicio')}><i aria-hidden="true" />Brau meister</a>{jornada && view !== 'hoy' && <Pastilla j={jornada} />}</div><nav aria-label="Secciones">{GROUPS.map(([g, items], k) => <div key={g} className={'group' + (g === 'Más' ? ' solo-movil' : '')}>{g && g !== 'Más' && <h2 id={'g' + k}>{g}</h2>}<ul aria-labelledby={g && g !== 'Más' ? 'g' + k : undefined}>{items.map(([v, n, icon]) => <li key={v} data-c={v} className={v === 'probar' || v === 'hoy' || v === 'disenar' || v === 'grifo' || PARENT[v] === 'mas' ? 'solo-ancho' : ''}><a href={'#' + v} aria-current={v === view ? 'page' : undefined} className={v === main ? 'en' : ''} onClick={e => go(e, v)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg><span className="largo">{n}</span><span className="corto" aria-hidden="true">{CORTO[v] ?? n}</span></a></li>)}</ul></div>)}</nav></aside>
    <div className="content" data-c={view}><Page /></div><div className={'toast' + (toast ? ' on' : '')} role="status">{toast}</div></>
}
createRoot(document.getElementById('root')!).render(<App />)
