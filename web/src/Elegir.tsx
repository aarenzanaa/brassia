import { useMemo, useState } from 'react'
import { colorReceta, ebcToHex, notaMedia } from '../../engine/src/index'
import { useRepetibles, tinte } from './graficos'
import { catasDe } from './Seguimiento'
import { nueva, openRecipe, set, useStock, useStore } from './store'
import { day, fmt, palabraAmargor, palabraColor } from './ui'
import { Icono, Recuperar, useCambioReceta } from './Elaborar'
import { VasoReceta } from './VasoReceta'
import fermentador from './assets/fermentador.svg'
import degustacion from './assets/degustacion.svg'

export default function Elegir() {
  const d = useStore(s => s.datos), sims = useStore(s => s.simulaciones)
  const stock = useStock(), rep = useRepetibles(d, stock)
  const aMedias = useStore(s => s.recipe !== s.saved ? s.recipe.name || 'Sin nombre' : null)
  const [todas, setTodas] = useState(false), [q, setQ] = useState(''), [solo, setSolo] = useState(false)
  const { cambiar, aviso } = useCambioReceta()
  const abrir = (id?: string) => cambiar(() => {
    if (id) openRecipe(id)
    else nueva()
    set({ view: 'hacer' })
  })
  const termino = q.trim().toLowerCase()
  const porNombre = rep.filter(x => x.r.nombre?.toLowerCase().includes(termino))
  const disponibles = porNombre.filter(x => !x.faltan.length)
  const xs = solo ? disponibles : porNombre
  const ver = todas || termino || solo ? xs : xs.slice(0, 9)
  const veces = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of d.recetas) {
      const k = r.nombre?.trim().toLowerCase() ?? ''
      m.set(k, (m.get(k) ?? 0) + 1)
    }
    return m
  }, [d])

  return <main className="page elegir">
    <h1>¿Qué cerveza quieres hacer?</h1>
    {aviso}
    {aMedias && <div className="todo"><button type="button" onClick={() => set({ view: 'hacer' })}><b>Seguir con «{aMedias}»</b><span>Borrador sin guardar</span></button></div>}
    <Recuperar />
    <div className="puertas dos">
      <button type="button" onClick={() => abrir()}>
        <b>Crear paso a paso <Icono nombre="siguiente" /></b>
        <span>Elige un estilo y combina maltas, lúpulos y levadura.</span>
        <img className="art" src={fermentador} alt="" />
      </button>
      <button type="button" onClick={() => set({ view: 'disenar' })}>
        <b>Ayúdame a elegir <Icono nombre="siguiente" /></b>
        <span>Te sugiero una receta según tus gustos y lo que tienes.</span>
        <img className="art" src={degustacion} alt="" />
      </button>
    </div>
    {sims.length > 0 && <section className="block"><h2>Tus recetas guardadas</h2>
      <ul className="botes">{sims.map(x => <li key={x.id}><button type="button" onClick={() => abrir(x.id)}>
        <VasoReceta hex={ebcToHex(colorReceta(x.data))} />
        <div><b>{x.data.name}</b><span>{fmt(x.data.batchL, 0)} L, {x.data.grains.length} {x.data.grains.length === 1 ? 'malta' : 'maltas'} y {x.data.hops.length} {x.data.hops.length === 1 ? 'lúpulo' : 'lúpulos'}</span></div>
        <Icono nombre="abrir" />
      </button></li>)}</ul>
    </section>}
    {rep.length > 0 && <section className="block">
      <div className="cab">
        <h2>Repetir receta<span aria-live="polite">{xs.length}</span></h2>
        <label className="filtrar"><input type="checkbox" checked={solo} onChange={e => setSolo(e.target.checked)} />Tengo todo ({disponibles.length})</label>
        <label className="buscar"><Icono nombre="buscar" /><input type="search" aria-label="Buscar por nombre" placeholder="Buscar por nombre" value={q} onChange={e => setQ(e.target.value)} /></label>
      </div>
      {ver.length ? <ul className="botes">{ver.map(({ r, f, faltan, coste }) => {
        const n = veces.get(r.nombre?.trim().toLowerCase() ?? '') ?? 1, nota = notaMedia(catasDe(d, r.id))
        return <li key={r.id}><button type="button" onClick={() => abrir('r' + r.id)}>
          <VasoReceta hex={tinte(f)} />
          <div>
            <b>{r.nombre}{nota !== null && <em>★ {fmt(nota)}</em>}</b>
            <span>{[f.grado && fmt(f.grado) + ' %', palabraAmargor(r.ibus || f.ibu), f.ebc && palabraColor(f.ebc)].filter(Boolean).join(' · ')}</span>
            <span>{n} {n === 1 ? 'vez' : 'veces'}{r.fecha && ' · ' + day(r.fecha).replace(/^\d+ (de )?/, '')}</span>
            <strong className={faltan.length ? '' : 'listo'}>
              <Icono nombre={faltan.length ? 'compra' : 'listo'} />
              {faltan.length ? (faltan.length === 1 ? 'Falta ' + faltan[0].e.nombre : `Faltan ${faltan.length} ingredientes`) + (coste > 0.5 ? ` · ≈ ${fmt(coste, 0)} €` : '') : 'Lo tienes todo'}
            </strong>
          </div>
          <Icono nombre="abrir" />
        </button></li>
      })}</ul> : <p className="note">{porNombre.length ? 'Te faltan ingredientes. Desmarca «Tengo todo» para ver qué necesitas comprar.' : 'Ninguna se llama así.'}</p>}
      {ver.length < xs.length && <button type="button" className="masr" onClick={() => setTodas(true)}>Ver las {xs.length} recetas <Icono nombre="bajar" /></button>}
    </section>}
  </main>
}
