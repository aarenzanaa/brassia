import { useEffect, useMemo, useState } from 'react'
import { useRepetibles, tinte } from './graficos'
import { nueva, openRecipe, set, useStock, useStore } from './store'
import { fmt, palabraAmargor } from './ui'
const abrir = (id: string) => { openRecipe(id); set({ view: 'hacer' }) }
/** Punto de partida único: repetir, pedir una propuesta o empezar en blanco */
export default function Elegir() {
  const d = useStore(s => s.datos), sims = useStore(s => s.simulaciones), stock = useStock(), rep = useRepetibles(d, stock), aMedias = useStore(s => s.recipe !== s.saved ? s.recipe.name : null), [todas, setTodas] = useState(false), [q, setQ] = useState('')
  const xs = useMemo(() => rep.filter(x => (x.r.nombre ?? '').toLowerCase().includes(q.trim().toLowerCase())), [rep, q]), ver = todas ? xs : xs.slice(0, 6)
  useEffect(() => { if (!todas) setQ('') }, [todas])
  return <main className="page"><h1>¿Qué cerveza quieres hacer?</h1>
    {aMedias && <div className="todo"><button type="button" onClick={() => set({ view: 'hacer' })}><b>Seguir con «{aMedias}»</b><span>La dejaste a medias, sin guardar.</span></button></div>}
    <div className="puertas dos"><button type="button" onClick={() => set({ view: 'disenar' })}><b>Que me la propongas</b><span>Dices cómo la quieres y te doy la receta.</span></button><button type="button" onClick={() => { nueva(); set({ view: 'hacer' }) }}><b>Receta en blanco</b><span>Eliges tú cada ingrediente.</span></button></div>
    {sims.length > 0 && <section className="block"><h2>Tus recetas guardadas</h2><ul className="filas">{sims.map(x => <li key={x.id}><button type="button" onClick={() => abrir(x.id)}><i style={{ background: 'var(--gold)' }} /><b>{x.data.name}</b><span>{fmt(x.data.batchL, 0)} L</span></button></li>)}</ul></section>}
    {rep.length > 0 && <section className="block"><h2>Repetir una que ya hiciste</h2>{todas && <input type="search" aria-label="Buscar" placeholder="Buscar por nombre" value={q} onChange={e => setQ(e.target.value)} />}<ul className="filas">{ver.map(({ r, f, faltan }) => <li key={r.id}><button type="button" onClick={() => abrir('r' + r.id)}><i style={{ background: tinte(f) }} /><b>{r.nombre}<small>{[f.grado && `${fmt(f.grado)} %`, palabraAmargor(r.ibus || f.ibu)].filter(Boolean).join(', ')}</small></b><span className={faltan.length ? 'falta' : 'listo'}>{faltan.length ? `Falta ${faltan.length === 1 ? faltan[0].e.nombre : `comprar ${faltan.length} cosas`}` : 'Lo tienes todo'}</span></button></li>)}</ul>{!ver.length && <p className="note">Ninguna se llama así.</p>}{!todas && rep.length > 6 && <button type="button" className="ghost" onClick={() => setTodas(true)}>Ver las {rep.length}</button>}</section>}</main>
}
