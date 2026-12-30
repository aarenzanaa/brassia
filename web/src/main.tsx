import { useEffect, useLayoutEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/ibm-plex-sans/wght.css'
import './styles.css'
import './elegir.css'
import './asistentes.css'
import './pick.css'
import Almacen from './Almacen'
import Brew from './Brew'
import Cuaderno from './Cuaderno'
import { Archivo, Editor, MasView } from './Datos'
import Disenar from './Disenar'
import Elegir from './Elegir'
import Equipo from './Equipo'
import Grifo from './Grifo'
import Hoy, { Pastilla } from './Hoy'
import Inicio from './Inicio'
import { useVigia, Vigia } from './jornada'
import Predict from './Predict'
import { cargar, get, redo, say, set, undo, useResult, useStore, type View } from './store'
import Utiles from './Utiles'
const MENU: [View, string, string][] = [
  ['inicio', 'Inicio', 'M4 11 12 4l8 7v9h-5v-6H9v6H4Z'],
  ['elegir', 'Elaborar', 'M6 3h9v18H6ZM15 7h3a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-3M9 7v10M12 7v10'],
  ['cervezas', 'Cervezas', 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2ZM9 9h6M9 13h6'],
  ['almacen', 'Almacén', 'M3 9 12 4l9 5v11H3ZM8 20v-7h8v7'],
  ['mas', 'Más', 'M5 12h.01M12 12h.01M19 12h.01']]
const PAGES: Record<View, () => React.ReactNode> = { elegir: Elegir, hoy: Hoy, disenar: Disenar, grifo: Grifo, inicio: Inicio, hacer: Brew, probar: Predict, cervezas: Cuaderno, almacen: Almacen, mas: MasView, calculadoras: Utiles, equipo: Equipo, copias: Archivo, tablas: Editor }
const PARENT: Partial<Record<View, View>> = { hacer: 'elegir', probar: 'elegir', hoy: 'elegir', disenar: 'elegir', grifo: 'cervezas', calculadoras: 'mas', equipo: 'mas', copias: 'mas', tablas: 'mas' }
const OLD: Record<string, View> = { elaborar: 'elegir', predecir: 'probar', cuaderno: 'cervezas', utiles: 'calculadoras', datos: 'mas' }
const fromHash = () => { const h = location.hash.slice(1); set({ view: h in PAGES ? h as View : OLD[h] ?? 'inicio' }) }
function Tint() { const s = useResult(); useEffect(() => { document.documentElement.style.setProperty('--beer', s.hex) }, [s.hex]); return null }
function Vigilar() { useVigia(); return null }
function App() {
  const view = useStore(s => s.view), toast = useStore(s => s.toast), ready = useStore(s => s.ready), error = useStore(s => s.error), jornada = useStore(s => s.jornada), Page = PAGES[view], [corto, setCorto] = useState(() => { try { return localStorage.getItem('menu') === 'corto' } catch { return false } })
  useLayoutEffect(() => { document.documentElement.dataset.menu = corto ? 'corto' : 'largo'; try { localStorage.setItem('menu', corto ? 'corto' : 'largo') } catch { /* sin almacenamiento, no se recuerda */ } }, [corto])
  useEffect(() => { void cargar(true); fromHash(); addEventListener('hashchange', fromHash)
    const key = (e: KeyboardEvent) => { if (get().view !== 'hacer' || !(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).matches?.('input:not([type=range]):not([type=checkbox]),textarea')) return; const k = e.key.toLowerCase(); if (k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo() } else if (k === 'y') { e.preventDefault(); redo() } }
    const leave = (e: BeforeUnloadEvent) => { if (get().sucio) e.preventDefault() }
    addEventListener('keydown', key); addEventListener('beforeunload', leave); return () => { removeEventListener('hashchange', fromHash); removeEventListener('keydown', key); removeEventListener('beforeunload', leave) } }, [])
  useEffect(() => { if (ready && view !== (location.hash.slice(1) || 'inicio')) location.hash = view }, [view, ready])
  useEffect(() => { scrollTo(0, 0) }, [view])
  // con la portada ya a la vista, se adelanta la descarga del 3D (salvo con el ahorro de datos activado)
  useEffect(() => { if (!ready || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return; const t = setTimeout(() => void import('./Scene').catch(() => {}), 1200); return () => clearTimeout(t) }, [ready])
  if (!ready) return <div className="boot"><strong className="logo"><img src="./icono.svg" alt="" width="36" height="36" />Brau meister</strong><p>{error || 'Abriendo tus cervezas…'}</p>{error && <button type="button" className="blue" onClick={() => void cargar(true)}>Reintentar</button>}</div>
  const main = PARENT[view] ?? view, go = (e: React.MouseEvent, v: View) => { if (get().sucio) { e.preventDefault(); say('Tienes cambios sin guardar. Guárdalos o descártalos primero.') } else if (v === 'cervezas') set({ brew: null }) }
  return <><Tint />{jornada && <Vigia j={jornada} />}<Vigilar /><aside><div className="tope"><a className="logo" href="#inicio" onClick={e => go(e, 'inicio')}><img src="./icono.svg" alt="" width="36" height="36" /><span>Brau meister</span></a>{jornada && view !== 'hoy' && <Pastilla j={jornada} />}</div><nav aria-label="Secciones"><ul>{MENU.map(([v, n, icon]) => { const a = v === 'elegir' && jornada ? 'hoy' : v; return <li key={v}><a title={corto ? n : undefined} href={'#' + a} aria-current={a === view ? 'page' : v === main ? 'location' : undefined} className={v === main ? 'en' : ''} onClick={e => go(e, v)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg><span>{n}</span></a></li> })}</ul></nav><button type="button" className="recoger" aria-expanded={!corto} title={corto ? 'Desplegar el menú' : 'Recoger el menú'} onClick={() => setCorto(!corto)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4ZM9 5v14M16 9l-3 3 3 3" /></svg><span>{corto ? 'Desplegar' : 'Recoger'} el menú</span></button></aside>
    <div className="content" data-c={view}><Page /></div><div className={'toast' + (toast ? ' on' : '')} role="status">{toast}</div></>
}
createRoot(document.getElementById('root')!).render(<App />)
