import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { ajustePara, CAPACIDAD, ebcToHex, ficha, servida, simulate, tirada, toRecipe, vasoVacio, type EstadoVaso, type Servida, type Vaso } from '../../engine/src/index'
import { Cifra } from './graficos'
import { set, useAprendido, useResult, useStore } from './store'
import { Back, day, dur, fmt, palabraAlcohol, palabraAmargor, palabraColor, Pick, Slider } from './ui'
const Tirador = lazy(() => import('./tres/Tirador'))
const gas = (v: number) => v < 1.9 ? 'poco gas' : v < 2.6 ? 'gas normal' : v < 3.2 ? 'mucho gas' : 'muchísimo gas'
/** Lo medido manda; lo que no se midió sale de la simulación de esa misma receta */
function useCerveza() {
  const id = useStore(s => s.tira), d = useStore(s => s.datos), equipo = useStore(s => s.equipo), a = useAprendido(), actual = useStore(s => s.recipe), sim = useResult(), r = d.recetas.find(x => x.id === id)
  return useMemo(() => {
    const de = (s: typeof sim, vols: number): Servida => ({ abv: s.abv, ibu: s.ibu, ebc: s.ebc, fg: s.fg, vols, haze: s.sensory.haze, foam: s.sensory.foam })
    if (!r) return { nombre: actual.name, sub: 'Receta que estás preparando', c: de(sim, actual.pack.vols), og: sim.og, medido: false, deAzucar: false, temp: actual.pack.tempC }
    const q = toRecipe(d, r, equipo), s = simulate(q, ajustePara(a, q.yeast.item.id)), f = ficha(d, r), c = de(s, q.pack.vols)
    if (f.grado) c.abv = f.grado; if (f.df) c.fg = f.df / 1000; if (r.ibus || f.ibu) c.ibu = r.ibus || f.ibu; if (f.ebc) c.ebc = f.ebc
    return { nombre: r.nombre ?? 'Sin nombre', sub: [r.fecha && day(r.fecha), d.tipos_cerveza.find(t => t.id === r.tipo)?.nombre].filter(Boolean).join(', '), c, og: f.di ? f.di / 1000 : s.og, medido: Boolean(f.grado && f.df), deAzucar: f.azucar.length > 0, temp: 6 }
  }, [r, d, equipo, a, actual, sim])
}
export default function Grifo() {
  const id = useStore(s => s.tira), d = useStore(s => s.datos), b = useCerveza(), [temp, setTemp] = useState(b.temp), [vols, setVols] = useState(b.c.vols), [modo, setModo] = useState<Vaso>('inclinado'), [orden, setOrden] = useState<{ n: number; que: 'abrir' | 'cerrar' | 'vaciar' }>({ n: 0, que: 'vaciar' }), [e, setE] = useState<EstadoVaso>(vasoVacio), [cerca, setCerca] = useState(false)
  useEffect(() => { setTemp(b.temp); setVols(b.c.vols); setOrden(o => ({ n: o.n + 1, que: 'vaciar' })) }, [id])
  const c = useMemo(() => ({ ...b.c, vols }), [b.c, vols]), q = useMemo(() => tirada(c, temp, modo), [c, temp, modo]), fin = useMemo(() => servida(q, modo, 0), [q, modo]), mandar = (que: 'abrir' | 'cerrar' | 'vaciar') => setOrden(o => ({ n: o.n + 1, que })), ver = useCallback((x: EstadoVaso) => setE(x), [])
  const xs = useMemo(() => [...d.recetas].sort((p, r) => (r.fecha ?? '').localeCompare(p.fecha ?? '')), [d]), cm = (ml: number) => ml / CAPACIDAD * 15, plano = e.beer + e.foam < 1, llena = !e.abierto && e.beer + e.foam > CAPACIDAD * 0.4
  const filas: [string, string, string][] = [
    ['Color', `${fmt(c.ebc, 0)} EBC, ${palabraColor(c.ebc)}`, 'Se ve más claro en el chorro y más intenso en el vaso, donde la luz cruza más cerveza.'],
    ['Densidad', `de ${fmt(b.og * 1000, 0)} a ${fmt(c.fg * 1000, 0)}`, `${q.visc > 2.1 ? 'Cae espesa' : q.visc > 1.75 ? 'Cae con cuerpo' : 'Cae ligera'}: ${fmt(q.visc, 1)} veces más viscosa que el agua. Las burbujas suben ${q.subida < 0.7 ? 'despacio' : 'a buen ritmo'}.`],
    ['Carbonatación', `${fmt(vols, 1)} volúmenes, ${gas(vols)}`, `A ${fmt(temp, 0)} °C le sobran ${fmt(q.exceso, 1)}: es lo que se escapa en burbujas y espuma.`],
    ['Espuma', `${fmt(c.foam, 1)} de 10`, `${fmt(cm(fin.e.foam), 1)} cm al servir y baja a la mitad en ${dur(q.mitad / 60) === '0 min' || q.mitad < 90 ? fmt(q.mitad, 0) + ' s' : fmt(q.mitad / 60, 1) + ' min'}. ${q.encaje > 0.55 ? 'Deja encaje en el vaso.' : 'Deja poco encaje.'}`],
    ['Turbidez', `${fmt(c.haze, 1)} de 10`, c.haze > 5 ? 'Turbia: no se ve a través.' : c.haze > 2.5 ? 'Algo velada.' : 'Limpia y brillante cuando suben las burbujas.'],
    ['Alcohol', `${fmt(c.abv)} %, ${palabraAlcohol(c.abv)}`, c.abv > 6.5 ? 'Con tanto alcohol la espuma aguanta menos.' : 'No castiga la espuma.'],
    ['Amargor', `${fmt(c.ibu, 0)} IBU, ${palabraAmargor(c.ibu)}`, c.ibu > 35 ? 'El lúpulo ayuda a que la espuma dure y se pegue.' : 'Poco lúpulo para sujetar la espuma.']]
  return <main className="make grifo"><Back to={id ? 'cervezas' : 'hacer'}>{id ? 'Volver a la ficha' : 'Volver a la receta'}</Back><div className="cab"><div><h1>{b.nombre}</h1><p className="note">{b.sub}</p></div><div className="elige"><Pick bare label="Qué cerveza tiras" value={String(id ?? '')} options={[['', `Receta actual: ${useStore.getState().recipe.name}`], ...xs.map(r => [String(r.id), `${r.nombre}${r.fecha ? ', ' + day(r.fecha) : ''}`] as const)]} onChange={v => set({ tira: v ? Number(v) : null })} /></div></div>
    <div className="work"><div className="look"><div className="scene"><Suspense fallback={<p className="no3d">Preparando el grifo…</p>}><Tirador q={q} modo={modo} haze={c.haze} nombre={b.nombre} abv={c.abv} orden={orden} cerca={cerca} onEstado={ver} /></Suspense>
        <div className="player">{e.abierto ? <button type="button" onClick={() => mandar('cerrar')}>Cerrar el grifo</button> : <button type="button" className="blue" onClick={() => mandar('abrir')}>{llena ? 'Tirar otra' : plano ? 'Tirar la cerveza' : 'Seguir tirando'}</button>}{!plano && !e.abierto && <button type="button" onClick={() => mandar('vaciar')}>Vaciar</button>}<button type="button" aria-pressed={cerca} onClick={() => setCerca(!cerca)}>{cerca ? 'Ver el grifo' : 'Acercar'}</button></div></div>
      <section className="strip" aria-label="En el vaso"><div><span>Cerveza</span><b>{fmt(e.beer / 10, 0)} cl</b><small>{e.abierto ? 'cayendo' : 'en el vaso'}</small></div><div><span>Espuma</span><b>{fmt(cm(e.foam), 1)} cm</b><small>{e.foam < 4 ? 'sin espuma' : e.abierto ? 'subiendo' : 'bajando'}</small></div><div><span>Color</span><b><i style={{ background: ebcToHex(c.ebc) }} />{palabraColor(c.ebc).replace(/^./, x => x.toUpperCase())}</b><small>{e.turbio > 0.25 ? 'aún revuelta' : c.haze > 5 ? 'turbia' : 'asentada'}</small></div></section></div>
      <div className="panel"><div className="cuerpo"><h2>Cómo la sirves</h2><fieldset className="seg"><legend>El vaso</legend>{([['inclinado', 'Inclinado'], ['recto', 'Recto']] as const).map(([k, t]) => <button type="button" key={k} aria-pressed={modo === k} onClick={() => setModo(k)}>{t}</button>)}</fieldset>
          <Slider label="Temperatura" value={temp} min={1} max={20} unit="°C" onChange={setTemp} /><Slider label="Gas" value={vols} min={1} max={4.5} step={0.1} d={1} unit="vol" onChange={setVols} />{Math.abs(vols - b.c.vols) > 0.05 && <button type="button" className="ghost" onClick={() => setVols(b.c.vols)}>Volver al gas de esta cerveza, {fmt(b.c.vols, 1)}</button>}
          <div className="cifras dos"><Cifra k="Tarda en llenarse" v={fmt(fin.segundos, 0)} u="s" sub="un vaso de medio litro" /><Cifra k="Espuma al servir" v={fmt(cm(fin.e.foam), 1)} u="cm" sub={cm(fin.e.foam) > 4 ? 'demasiada: enfría o inclina' : cm(fin.e.foam) < 1 ? 'poca: prueba con el vaso recto' : 'en su punto'} /><Cifra k="Aguanta" v={q.mitad < 90 ? fmt(q.mitad, 0) : fmt(q.mitad / 60, 1)} u={q.mitad < 90 ? 's' : 'min'} sub="hasta quedar en la mitad" /><Cifra k="Presión de barril" v={fmt(q.presion, 1)} u="bar" sub={`para ese gas a ${fmt(temp, 0)} °C`} /></div>
          <h2>Qué hace cada parámetro</h2><dl className="efectos">{filas.map(([k, v, t]) => <div key={k}><dt>{k}</dt><dd><b>{v}</b><span>{t}</span></dd></div>)}</dl>
          <p className="note">{b.medido ? 'Alcohol y densidades son los que mediste.' : 'Alcohol y densidades son los previstos.'} Color, turbidez y espuma se calculan con tus ingredientes{b.deAzucar ? ', y el gas con el azúcar que pusiste al embotellar' : ''}. El comportamiento al servir es una estimación.</p></div></div></div></main>
}
