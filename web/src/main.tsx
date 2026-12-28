import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/bevan/latin-400.css'
import '@fontsource-variable/figtree/index.css'
import './styles.css'
import Almacen from './Almacen'
import Brew from './Brew'
import Cuaderno from './Cuaderno'
import DatosView from './Datos'
import Predict from './Predict'
import { cargar, deleteSim, edit, nueva, openRecipe, redo, saveRecipe, set, undo, useResult, useStore, type View } from './store'
import { day } from './ui'
import Utiles from './Utiles'
const VIEWS: [View, string][] = [['elaborar', 'Elaborar'], ['predecir', 'Predecir'], ['cuaderno', 'Cuaderno'], ['almacen', 'Almacén'], ['utiles', 'Útiles'], ['datos', 'Datos']]
const fromHash = () => { const h = location.hash.slice(1) as View; set({ view: VIEWS.some(v => v[0] === h) ? h : 'elaborar' }) }
function Tint() { const s = useResult(); useEffect(() => { document.documentElement.style.setProperty('--beer', s.hex) }, [s.hex]); return null }
function RecipeBar() {
  const recipe = useStore(s => s.recipe), saved = useStore(s => s.saved), id = useStore(s => s.recipeId), sims = useStore(s => s.simulaciones), brews = useStore(s => s.datos.recetas), past = useStore(s => s.past.length), future = useStore(s => s.future.length), own = sims.some(x => x.id === id), dirty = recipe !== saved
  const sorted = [...brews].sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? ''))
  return <div className="recipebar"><select aria-label="Abrir receta" value={id} onChange={e => openRecipe(e.target.value)}>{!id && <option value="">Receta nueva</option>}{sims.length > 0 && <optgroup label="Mis simulaciones">{sims.map(x => <option key={x.id} value={x.id}>{x.data.name}</option>)}</optgroup>}<optgroup label="Mis elaboraciones">{sorted.map(r => <option key={r.id} value={'r' + r.id}>{r.nombre}{r.fecha ? ', ' + day(r.fecha) : ''}</option>)}</optgroup></select>
    <input type="text" aria-label="Nombre de la receta" maxLength={120} value={recipe.name} onChange={e => edit(r => ({ ...r, name: e.target.value }))} /><button type="button" className="ghost" onClick={undo} disabled={!past}>Deshacer</button><button type="button" className="ghost" onClick={redo} disabled={!future}>Rehacer</button><button type="button" className="ghost" onClick={nueva}>Nueva</button>{own && <button type="button" className="ghost" onClick={() => void deleteSim()}>Borrar</button>}<button type="button" className="blue" onClick={() => void saveRecipe()} disabled={(!dirty && Boolean(id)) || !recipe.name.trim()}>{own ? (dirty ? 'Guardar' : 'Guardada') : 'Guardar simulación'}</button></div>
}
function App() {
  const view = useStore(s => s.view), toast = useStore(s => s.toast), ready = useStore(s => s.ready), error = useStore(s => s.error)
  useEffect(() => { void cargar(true); fromHash(); addEventListener('hashchange', fromHash)
    const key = (e: KeyboardEvent) => { if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).matches?.('input:not([type=range]):not([type=checkbox]),textarea')) return; const k = e.key.toLowerCase(); if (k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo() } else if (k === 'y') { e.preventDefault(); redo() } }
    addEventListener('keydown', key); return () => { removeEventListener('hashchange', fromHash); removeEventListener('keydown', key) } }, [])
  useEffect(() => { if (ready && view !== (location.hash.slice(1) || 'elaborar')) location.hash = view }, [view, ready])
  useEffect(() => { scrollTo(0, 0) }, [view])
  if (!ready) return <div className="boot"><strong className="logo"><i aria-hidden="true" />Brassia</strong><p>{error || 'Abriendo tu cuaderno…'}</p>{error && <button type="button" className="blue" onClick={() => void cargar(true)}>Reintentar</button>}</div>
  return <><Tint /><header><strong className="logo"><i aria-hidden="true" />Brassia</strong><nav aria-label="Secciones">{VIEWS.map(([v, n]) => <a key={v} href={'#' + v} aria-current={v === view ? 'page' : undefined}>{n}</a>)}</nav></header>
    {(view === 'elaborar' || view === 'predecir') && <RecipeBar />}
    {view === 'elaborar' ? <Brew /> : view === 'predecir' ? <Predict /> : view === 'cuaderno' ? <Cuaderno /> : view === 'almacen' ? <Almacen /> : view === 'utiles' ? <Utiles /> : <DatosView />}
    <div className={'toast' + (toast ? ' on' : '')} role="status">{toast}</div></>
}
createRoot(document.getElementById('root')!).render(<App />)
