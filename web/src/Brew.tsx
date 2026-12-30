import { lazy, Suspense, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ebcToHex, fitTargets, forecast, type Band, styleMatch, tidy, type GrainLine, type HopLine, type HopUse, type Recipe, type Result, type Sparge } from '../../engine/src/index'
import { enfocar, EscenaAmpliable, Icono, Modos, opcionesEstilo, Prevision, Recuperar } from './Elaborar'
import { Cifra, Margen } from './graficos'
import { empezar } from './jornada'
import { moment } from './levels'
import { registrar } from './registrar'
import { edit, get, irPaso, pasoDe, redo, say, saveRecipe, deleteSim, set, STAGES, undo, useAprendido, useCatalog, useResult, useStock, useStore, useStyles, useTune } from './store'
import { Back, Bars, Chart, dur, Fact, fmt, Mas, Num, palabraAmargor, palabraColor, Pick, sg, Slider } from './ui'
const Scene = lazy(() => import('./Scene'))
const at = <T,>(xs: T[], i: number, patch: Partial<T>) => xs.map((x, j) => j === i ? { ...x, ...patch } : x)
const eq = (patch: Partial<Recipe['equipment']>) => edit(r => ({ ...r, equipment: { ...r.equipment, ...patch } }))
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
export function describe(s: Result) {
  const f = s.sensory.flavour, top = (Object.entries(s.sensory.aroma) as [keyof Result['sensory']['aroma'], number][]).sort((x, y) => y[1] - x[1])[0]
  const note = f.tostado > 4 ? 'tostada' : f.lupulo > 4.5 ? { citrico: 'cítrica', tropical: 'tropical', floral: 'floral', herbal: 'herbal', resina: 'resinosa' }[top[0]] : f.frutal > 4 ? 'afrutada' : f.malta > 5 ? 'maltosa' : 'limpia'
  return `${cap(palabraColor(s.ebc))}, ${note} y de cuerpo ${f.cuerpo < 4 ? 'ligero' : f.cuerpo < 6.5 ? 'medio' : 'pleno'}`
}
const USES: readonly (readonly [HopUse, string])[] = [['hervido', 'Durante el hervido'], ['whirlpool', 'Al apagar el fuego'], ['dry-hop', 'En el fermentador, en frío'], ['primer-mosto', 'Antes de hervir']]

function Player({ r, s }: { r: Recipe; s: Result }) {
  const cam = useStore(x => x.cam), p = useStore(x => x.p), playing = useStore(x => x.playing)
  useEffect(() => {
    if (!playing) return
    let id = 0, last = performance.now()
    const tick = (now: number) => {
      const cur = get(), next = (cur.p ?? 0) + Math.max(0, Math.min(0.1, (now - last) / 1000)) / 6.5; last = now
      if (next >= 5) return set({ p: 4.999, playing: false })
      const st = Math.floor(next); set({ p: next, ...(cur.cam !== st ? { cam: st } : {}) }); id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id)
  }, [playing])
  const stop = () => { const c = get(); set({ p: null, playing: false, cam: c.fin || c.ini ? 4 : c.stage }) }
  if (p === null) return <div className="player"><button type="button" onClick={() => set({ playing: true, p: 0, cam: 0 })}>Ver el proceso</button><button type="button" onClick={() => set({ cam: get().cam === null ? (get().fin || get().ini ? 4 : get().stage) : null })}>{cam === null ? 'Acercar' : 'Ver todo'}</button></div>
  return <div className="player on"><p>{moment(r, s, p)}</p><input type="range" aria-label="Momento del proceso" min="0" max="4.999" step="0.001" value={p} style={{ '--k': `${p / 5 * 100}%` } as React.CSSProperties} onChange={e => { const v = Number(e.target.value); set({ p: v, playing: false, cam: Math.floor(v) }) }} /><button type="button" onClick={() => p > 4.98 ? set({ p: 0, playing: true }) : set({ playing: !playing })}>{playing ? 'Pausar' : p > 4.98 ? 'Repetir' : 'Seguir'}</button><button type="button" onClick={stop}>Cerrar</button></div>
}
function useRango(r: Recipe) {
  const tune = useTune(), a = useAprendido(), slow = useDeferredValue(r), spread = tune.n && a.error ? Math.min(4, Math.max(1, a.error.di * 1.25 / 1.9)) : 1, [f, setF] = useState(() => forecast(r, tune, 80, spread))
  useEffect(() => { const t = setTimeout(() => setF(forecast(slow, tune, 200, spread)), 180); return () => clearTimeout(t) }, [slow, tune, spread])
  // Con bastantes elaboraciones medidas, manda el error que de verdad ha tenido con ellas
  const e = tune.n >= 8 ? a.error?.p80 : undefined, s = useResult(), b = (v: number, q: number): Band => ({ lo: Math.max(0, v - q), mid: v, hi: v + q })
  return { ...f, ...(e ? { abv: b(s.abv, e.grado), og: b(s.og, e.di / 1000), fg: b(s.fg, e.df / 1000) } : {}), propio: e ? a.error!.n : 0 }
}
const Banda = ({ k, b, d, x = 1, u = '' }: { k: string; b: Band; d: number; x?: number; u?: string }) => <li><span>{k}</span><b>{fmt(b.mid * x, d)}{u}</b><i aria-hidden="true"><i style={{ left: '15%', right: '15%' }} /><u /></i><small>{fmt(b.lo * x, d)}</small><small>{fmt(b.hi * x, d)}</small></li>
function Fiable({ r, s }: { r: Recipe; s: Result }) {
  const f = useRango(r), faltan = useStore(x => !(x.equipo.medidos ?? []).includes('hopperL'))
  return <section><p>{f.propio ? `8 de cada 10 veces caerá dentro de estos márgenes. Salen de comparar mis previsiones con ${f.propio} elaboraciones tuyas.` : 'Márgenes orientativos. Con 8 elaboraciones medidas saldrán de tus propios resultados.'}</p><ul className="bandas"><Banda k="Alcohol" b={f.abv} d={1} u=" %" /><Banda k="Densidad inicial" b={f.og} d={0} x={1000} /><Banda k="Densidad final" b={f.fg} d={0} x={1000} /><Banda k="Amargor" b={{ ...f.ibu, mid: s.ibu }} d={0} u=" IBU" /><Banda k="Color" b={{ ...f.ebc, mid: s.ebc }} d={0} u=" EBC" /></ul><p className="note">El amargor y el color son estimados: no se miden en casa.{faltan && <> Para afinar más, <a href="#equipo">mide tu equipo</a>.</>}</p></section>
}
function Previsto({ r, s, estilo, muestra }: React.ComponentProps<typeof Prevision>) {
  const f = useRango(r)
  return <Prevision r={r} s={s} estilo={estilo} muestra={muestra} margen={`entre ${fmt(f.abv.lo)} y ${fmt(f.abv.hi)} %`} />
}
/** Lo que hay que comprar para esta receta */
function useFaltan(r: Recipe) {
  const stock = useStock(), sum = new Map<string, { n: string; q: number; u: string; d: number }>()
  for (const [k, n, q, u, d] of [...r.grains.map(g => [g.item.id, g.item.name, g.kg, 'kg', 2] as const), ...r.hops.map(h => [h.item.id, h.item.name, h.g, 'g', 0] as const), [r.yeast.item.id, r.yeast.item.name, r.yeast.amount, 'sobres', 0] as const]) if (q > 0) sum.set(k, { n, u, d, q: (sum.get(k)?.q ?? 0) + q })
  return [...sum].flatMap(([k, x]) => { const e = stock.get(Number(k.slice(1))), q = x.q - Math.max(0, e?.quedan ?? 0); return e && q > .01 ? [{ id: k, t: `${fmt(q, x.d)} ${x.u === 'sobres' && Math.round(q) === 1 ? 'sobre' : x.u} de ${x.n}` }] : [] })
}
const lista = (xs: string[], vacio: string) => xs.length ? xs.join(', ') : vacio
/** Cada parte de la receta en una línea */
const resumen = (r: Recipe, s: Result) => [
  lista(r.grains.map(g => `${fmt(g.kg, 2)} kg ${g.item.name.replace(/ \(.*\)$/, '')}`), 'Sin maltas todavía'),
  r.mash.steps.map(x => `${fmt(x.min, 0)} min a ${fmt(x.temp, 0)} °C`).join(', '),
  `${fmt(r.boil.min, 0)} min. ${lista(r.hops.map(h => `${fmt(h.g, 0)} g ${h.item.name.replace(/ \(.*\)$/, '')}`), 'Sin lúpulo')}`,
  `${r.yeast.item.name}, ${fmt(r.ferm.steps.reduce((q, x) => q + x.days, 0), 0)} días a ${fmt(r.equipment.tempControl ? r.ferm.steps[0].temp : r.ferm.ambient, 0)} °C`,
  r.pack.method === 'botella' ? `${fmt(s.pack.primingG, 0)} g de ${r.pack.sugar === 'sacarosa' ? 'azúcar' : 'dextrosa'}, unas ${fmt(s.finalL / 0.33, 0)} botellas` : `Barril a ${fmt(s.pack.kegBar, 1)} bar`]

/** Lo que hace la temperatura del macerado, en una línea */
const Escala = ({ v }: { v: number }) => <div className="escala" role="img" aria-label={`A ${fmt(v, 0)} grados queda ${v < 65 ? 'seca y con más alcohol' : v < 68 ? 'equilibrada' : 'con cuerpo y algo dulce'}`}><i style={{ left: `${Math.min(98, Math.max(2, (v - 60) / 12 * 100))}%` }}><b>{fmt(v, 0)} °C</b></i><div><span>60 °C<small>Seca, más alcohol</small></span><span>66 °C<small>Equilibrada</small></span><span>72 °C<small>Con cuerpo, más dulce</small></span></div></div>
/** Cuándo entra cada lúpulo */
function Linea({ r }: { r: Recipe }) {
  const xs = r.hops.filter(h => h.g > 0).map(h => ({ n: h.item.name.replace(/ \(.*\)$/, ''), g: h.g, k: h.use === 'hervido' ? 1 - Math.min(h.min, r.boil.min) / r.boil.min : h.use === 'primer-mosto' ? 0 : h.use === 'whirlpool' ? 1 : 1.14, c: h.use === 'hervido' ? (h.min > 30 ? 'amargor' : h.min > 10 ? 'sabor' : 'aroma') : h.use === 'primer-mosto' ? 'amargor' : 'aroma' })).sort((a, b) => a.k - b.k)
  if (!xs.length) return null
  return <div className="linea"><p><span>Empieza a hervir</span><span>Apagas el fuego</span></p><div>{xs.map((x, i) => <i key={i} style={{ left: `${x.k / 1.14 * 100}%` }} />)}</div><ul>{xs.map((x, i) => <li key={i}><b>{fmt(x.g, 0)} g {x.n}</b><span>{x.c === 'amargor' ? 'da amargor' : x.c === 'sabor' ? 'da sabor' : 'da aroma'}</span></li>)}</ul></div>
}

function Paso({ r, s, stage, objetivo }: { r: Recipe; s: Result; stage: number; objetivo: React.ReactNode }) {
  const cat = useCatalog(), stock = useStock(), e = r.equipment, amount = (id: string) => stock.get(Number(id.slice(1)))?.quedan ?? 0
  const has = <T extends { id: string; name: string }>(xs: T[], cur: T) => [...(xs.some(x => x.id === cur.id) ? xs : [cur, ...xs])].sort((a, b) => Number(amount(b.id) > 0) - Number(amount(a.id) > 0)).map(x => [x.id, x.id[0] === 'e' && amount(x.id) <= 0 ? x.name + ' (no queda)' : x.name] as const)
  const left = (id: string, need: number, unit: string) => { const x = stock.get(Number(id.slice(1))), d = unit === 'kg' ? 2 : 0; if (!x) return null; const q = Math.max(0, x.quedan); return q + 1e-6 >= need ? <small>Tienes {fmt(q, d)} {unit}</small> : <small className="lack">Te faltan {fmt(need - q, d)} {unit}. Tienes {fmt(q, d)}.</small> }
  const grain = (i: number, p: Partial<GrainLine>) => edit(q => ({ ...q, grains: at(q.grains, i, p) })), hop = (i: number, p: Partial<HopLine>) => edit(q => ({ ...q, hops: at(q.hops, i, p) })), mash = (p: Partial<Recipe['mash']>) => edit(q => ({ ...q, mash: { ...q.mash, ...p } })), ferm = (p: Partial<Recipe['ferm']>) => edit(q => ({ ...q, ferm: { ...q.ferm, ...p } })), pack = (p: Partial<Recipe['pack']>) => edit(q => ({ ...q, pack: { ...q.pack, ...p } })), boil = (p: Partial<Recipe['boil']>) => edit(q => ({ ...q, boil: { ...q.boil, ...p } })), salts = (p: Partial<Recipe['salts']>) => edit(q => ({ ...q, salts: { ...q.salts, ...p } }))
  const X = ({ name, on }: { name: string; on: () => void }) => <button type="button" className="x" aria-label={'Quitar ' + name} onClick={on}>×</button>
  const kilos = r.grains.reduce((q, g) => q + g.kg, 0)
  if (stage === 0) {
    const colores = new Map(cat.fermentables.map(x => [x.id, ebcToHex(x.ebc)]))
    return <>
    <div className="items">{r.grains.map((g, i) => <div className="item" key={i}><div><Pick bare label="Malta" value={g.item.id} options={has(cat.fermentables, g.item).map(([id, nombre]) => [id, nombre, colores.get(id)] as const)} onChange={id => grain(i, { item: cat.fermentables.find(x => x.id === id) ?? g.item })} /><X name={g.item.name} on={() => edit(q => ({ ...q, grains: q.grains.filter((_, j) => j !== i) }))} /></div><Slider botones label="Kilos" value={g.kg} min={0} max={Math.max(3, Math.ceil(e.mashTunL * 0.24))} step={0.05} d={2} unit="kg" onChange={kg => grain(i, { kg })} /><p className="pie">{left(g.item.id, g.kg, 'kg')}<small><i style={{ background: ebcToHex(g.item.ebc) }} />{fmt(kilos ? g.kg / kilos * 100 : 0, 0)} % del grano, color {fmt(g.item.ebc, 0)}</small></p></div>)}
    {objetivo}
    <button type="button" className="add" onClick={() => edit(q => ({ ...q, grains: [...q.grains, { item: cat.fermentables.find(x => amount(x.id) > 0 && !q.grains.some(g => g.item.id === x.id)) ?? cat.fermentables[0], kg: 0.2 }] }))}>+ Añadir otra malta</button></div>
    <p className="tip">{s.mill.loads ? <>Con tu tolva de {fmt(e.hopperL, 0)} L harás <b>{s.mill.loads} {s.mill.loads === 1 ? 'carga' : 'cargas'}</b> y tardarás {fmt(s.mill.total, 0)} minutos en moler.</> : 'Añade malta para empezar.'}</p>
    <Mas title="Tolva y rodillos"><Slider botones label="Capacidad de la tolva" value={e.hopperL} min={2} max={Math.max(60, e.hopperL)} unit="L" onChange={hopperL => eq({ hopperL })} /><Slider botones label="Separación de rodillos" value={r.mill.gap} min={0.6} max={2} step={0.05} d={2} unit="mm" onChange={gap => edit(q => ({ ...q, mill: { gap } }))} hint="Más juntos, más azúcar, pero el filtrado puede atascarse." /><Slider botones label="Velocidad" value={e.rpm} min={60} max={500} step={10} unit="rpm" onChange={rpm => eq({ rpm })} /></Mas></>
  }
  if (stage === 1) return <>
    <Escala v={r.mash.steps.reduce((a, b) => b.min > a.min ? b : a).temp} />
    <p className="tip">Calienta <b>{fmt(s.water.mash)} L</b> de agua a <b>{fmt(s.water.strikeTemp, 0)} °C</b> y añade el grano.{s.water.sparge > 0.1 && <> Después lava con <b>{fmt(s.water.sparge)} L</b> a 76 °C.</>}</p>
    <div className="items">{r.mash.steps.map((x, i) => <div className="item" key={i}><div><b>{r.mash.steps.length > 1 ? `Reposo ${i + 1}` : 'Reposo'}</b>{r.mash.steps.length > 1 && <X name={`reposo ${i + 1}`} on={() => mash({ steps: r.mash.steps.filter((_, j) => j !== i) })} />}</div><Slider botones label="Temperatura" value={x.temp} min={45} max={78} d={0} unit="°C" onChange={temp => mash({ steps: at(r.mash.steps, i, { temp }) })} /><Slider botones label="Minutos" value={x.min} min={5} max={120} step={5} unit="min" onChange={min => mash({ steps: at(r.mash.steps, i, { min }) })} /></div>)}
    {r.mash.steps.length < 6 && <button type="button" className="add" onClick={() => mash({ steps: [...r.mash.steps, { temp: 72, min: 15 }] })}>+ Añadir otro reposo</button>}</div>
    <Mas title="Agua y lavado"><Pick<Sparge> label="Lavado del grano" value={r.mash.sparge} options={[['lotes', 'Por lotes'], ['continuo', 'Continuo'], ['ninguno', 'Sin lavado'], ['bolsa', 'En bolsa']]} onChange={sparge => mash({ sparge })} /><Slider botones label="Agua por kilo de grano" value={r.mash.ratio} min={2} max={5} step={0.1} d={1} unit="L" onChange={ratio => mash({ ratio })} /><Slider botones label="Temperatura del grano" value={r.mash.grainTemp} min={0} max={35} unit="°C" onChange={grainTemp => mash({ grainTemp })} /><Pick label="Tipo de agua" value={r.water.id} options={has(cat.waters, r.water)} onChange={id => edit(q => ({ ...q, water: cat.waters.find(x => x.id === id) ?? q.water }))} /><Slider botones label="Yeso" value={r.salts.gypsum} min={0} max={20} step={0.5} d={1} unit="g" onChange={gypsum => salts({ gypsum })} /><Slider botones label="Cloruro cálcico" value={r.salts.cacl} min={0} max={20} step={0.5} d={1} unit="g" onChange={cacl => salts({ cacl })} /><Slider botones label="Ácido láctico" value={r.salts.lactic} min={0} max={15} step={0.5} d={1} unit="ml" onChange={lactic => salts({ lactic })} /><p className="note">pH estimado: {fmt(s.water.ph, 2)}. Lo ideal es entre 5,2 y 5,6.</p></Mas></>
  if (stage === 2) return <>
    <Slider botones label="Minutos de hervido" value={r.boil.min} min={15} max={120} step={5} unit="min" onChange={min => boil({ min })} />
    <Linea r={r} />
    <div className="items">{r.hops.map((h, i) => <div className="item" key={i}><div><Pick bare label="Lúpulo" value={h.item.id} options={has(cat.hops, h.item)} onChange={id => hop(i, { item: cat.hops.find(x => x.id === id) ?? h.item })} /><X name={h.item.name} on={() => edit(q => ({ ...q, hops: q.hops.filter((_, j) => j !== i) }))} /></div><Slider botones label="Gramos" value={h.g} min={0} max={Math.max(100, Math.round(r.batchL * 6))} unit="g" onChange={g => hop(i, { g })} /><p className="pie">{left(h.item.id, h.g, 'g')}<small>{fmt(h.item.alpha, 1)} % de alfa-ácidos</small></p><Pick label="Cuándo se añade" value={h.use} options={USES} onChange={use => hop(i, { use })} />{h.use === 'hervido' && <Slider botones label="Minutos hirviendo" value={h.min} min={0} max={r.boil.min} unit="min" onChange={min => hop(i, { min })} />}</div>)}
    {objetivo}
    <button type="button" className="add" onClick={() => edit(q => ({ ...q, hops: [...q.hops, { item: cat.hops.find(h => amount(h.id) > 0) ?? cat.hops[0], g: 15, use: 'hervido', min: 10, form: 'pellet' }] }))}>+ Añadir otro lúpulo</button></div>
    <Mas title="Fórmula de amargor, reposo y evaporación"><Pick label="Fórmula de amargor" value={r.ibuMethod ?? 'tinseth'} options={[['brau', 'La clásica'], ['tinseth', 'Tinseth']]} onChange={ibuMethod => edit(q => ({ ...q, ibuMethod }))} /><p className="note">La clásica da {fmt(s.ibuTabla, 0)} IBU y Tinseth {fmt(s.ibuTinseth, 0)}.</p><Slider botones label="Reposo tras apagar" value={r.boil.wpMin} min={0} max={60} step={5} unit="min" onChange={wpMin => boil({ wpMin })} /><Slider botones label="Temperatura del reposo" value={r.boil.wpTemp} min={50} max={98} unit="°C" onChange={wpTemp => boil({ wpTemp })} /><Slider botones label="Evaporación" value={e.evaporation} min={0.5} max={Math.max(8, e.evaporation * 2)} step={0.1} d={1} unit="L/h" onChange={evaporation => eq({ evaporation })} /><Slider botones label="Altitud" value={e.altitude} min={0} max={3000} step={50} unit="m" onChange={altitude => eq({ altitude })} /></Mas></>
  if (stage === 3) { const y = r.yeast.item; return <>
    <div className="items"><div className="item"><Pick label="Levadura" value={y.id} options={has(cat.yeasts, y)} onChange={id => edit(q => ({ ...q, yeast: { ...q.yeast, item: cat.yeasts.find(x => x.id === id) ?? q.yeast.item } }))} />{left(y.id, r.yeast.amount, 'sobres')}<p className="note">Trabaja a gusto entre {y.tMin} y {y.tMax} °C.</p></div>
    {r.ferm.steps.map((x, i) => <div className="item" key={i}>{r.ferm.steps.length > 1 && <div><b>Fase {i + 1}</b><X name={`fase ${i + 1}`} on={() => ferm({ steps: r.ferm.steps.filter((_, j) => j !== i) })} /></div>}{e.tempControl && <Slider botones label="Temperatura" value={x.temp} min={4} max={38} unit="°C" onChange={temp => ferm({ steps: at(r.ferm.steps, i, { temp }) })} />}<Slider botones label="Días" value={x.days} min={1} max={30} unit="días" onChange={days => ferm({ steps: at(r.ferm.steps, i, { days }) })} /></div>)}</div>
    <p className="tip">{s.ferm.daysToFinish ? <>Terminará hacia el <b>día {fmt(s.ferm.daysToFinish, 0)}</b>, con densidad final <b>{fmt(s.fg * 1000, 0)}</b>.</> : 'Con estos días no llega a terminar.'}</p>
    <Chart label="Densidad durante la fermentación" x="días" h={170} y={v => fmt(v * 1000, 0)} series={[{ name: 'Densidad', color: '#1b4fb3', fill: true, pts: s.ferm.points.map(q => [q.day, q.sg]) }]} />
    <Mas title="Sobres, control de temperatura y maduración"><Slider botones label="Sobres" value={r.yeast.amount} min={0} max={10} unit="" onChange={v => edit(q => ({ ...q, yeast: { ...q.yeast, amount: v } }))} hint={`Un ${fmt(s.ferm.pitch * 100, 0)} % de lo recomendado.`} /><Slider botones label="Levadura viva" value={r.yeast.viability} min={10} max={100} step={5} unit="%" onChange={viability => edit(q => ({ ...q, yeast: { ...q.yeast, viability } }))} /><label className="check"><input type="checkbox" checked={e.tempControl} onChange={x => eq({ tempControl: x.target.checked })} />Controlo la temperatura</label>{!e.tempControl && <Slider botones label="Temperatura de la habitación" value={r.ferm.ambient} min={5} max={35} unit="°C" onChange={ambient => ferm({ ambient })} />}{r.ferm.steps.length < 4 && <button type="button" className="add" onClick={() => ferm({ steps: [...r.ferm.steps, { temp: Math.min(y.tMax, (r.ferm.steps.at(-1)?.temp ?? 18) + 2), days: 3 }] })}>Añadir otra fase</button>}<Slider botones label="Maduración" value={r.ferm.condDays} min={0} max={60} unit="días" onChange={condDays => ferm({ condDays })} /><Slider botones label="Temperatura de maduración" value={r.ferm.condTemp} min={0} max={20} unit="°C" onChange={condTemp => ferm({ condTemp })} /></Mas></> }
  return <>
    <fieldset className="seg"><legend>Gas</legend>{([['Poco', 1.8], ['Normal', 2.4], ['Mucho', 3]] as const).map(([n, v]) => <button type="button" key={n} aria-pressed={Math.abs(r.pack.vols - v) < 0.31} onClick={() => pack({ vols: v })}>{n}</button>)}</fieldset>
    <p className="tip">{r.pack.method === 'botella' ? <>Añade <b>{fmt(s.pack.primingG, 0)} g de {r.pack.sugar === 'sacarosa' ? 'azúcar' : 'dextrosa'}</b> para {fmt(s.finalL, 0)} litros, unas {fmt(s.finalL / 0.33, 0)} botellas de 33 cl.</> : <>Pon el barril a <b>{fmt(s.pack.kegBar, 1)} bar</b>.</>}</p>
    <Mas title="Envase, gas exacto y espera"><Pick label="Envase" value={r.pack.method} options={[['botella', 'Botella'], ['barril', 'Barril']]} onChange={method => pack({ method })} /><Slider botones label="Gas exacto" value={r.pack.vols} min={1.2} max={4.5} step={0.1} d={1} unit="vol" onChange={vols => pack({ vols })} />{r.pack.method === 'botella' && <Pick label="Azúcar" value={r.pack.sugar} options={[['sacarosa', 'Azúcar blanca'], ['dextrosa', 'Dextrosa']]} onChange={sugar => pack({ sugar })} />}<Slider botones label="Temperatura al servir" value={r.pack.tempC} min={0} max={16} unit="°C" onChange={tempC => pack({ tempC })} /><Slider botones label="Semanas de espera" value={r.pack.weeks} min={1} max={40} unit="sem" onChange={weeks => pack({ weeks })} /></Mas></>
}

function Resultado({ r, s, partes }: { r: Recipe; s: Result; partes: React.ReactNode }) {
  const f = s.sensory.flavour, tune = useTune(), STYLES = useStyles(), style = STYLES.find(x => x.id === r.styleId) ?? STYLES[0], best = useMemo(() => [...STYLES].map(x => [x, styleMatch(s, x).score] as const).sort((a, b) => b[1] - a[1])[0], [STYLES, s]), [abv, setAbv] = useState(6), [ibu, setIbu] = useState(40)
  const hop = r.hops.filter(h => h.use === 'hervido').sort((a, b) => b.min - a.min), of = (u: HopUse) => r.hops.filter(h => h.use === u), list = (xs: HopLine[]) => xs.map(h => `${fmt(h.g, 0)} g de ${h.item.name}`).join(', ')
  const steps: [string, string][] = [['Muele', `${fmt(s.mill.kg, 2)} kg de malta: ${r.grains.map(g => `${fmt(g.kg, 2)} de ${g.item.name}`).join(', ')}. ${s.mill.loads} ${s.mill.loads === 1 ? 'carga' : 'cargas'} de tolva.`],
    ['Macera', `Calienta ${fmt(s.water.mash)} L a ${fmt(s.water.strikeTemp, 0)} °C y mezcla. ${r.mash.steps.map(x => `${fmt(x.min, 0)} minutos a ${fmt(x.temp, 0)} °C`).join(', luego ')}.`], ...(s.water.sparge > 0.1 ? [['Lava el grano', `Con ${fmt(s.water.sparge)} L a 76 °C. Tienes que juntar ${fmt(s.boil.pre)} L.`] as [string, string]] : []),
    ['Hierve', `${fmt(r.boil.min, 0)} minutos.${of('primer-mosto').length ? ` Al principio, ${list(of('primer-mosto'))}.` : ''}${hop.map(h => ` Cuando falten ${fmt(Math.min(h.min, r.boil.min), 0)} minutos, ${fmt(h.g, 0)} g de ${h.item.name}.`).join('')}${of('whirlpool').length ? ` Al apagar, ${list(of('whirlpool'))}.` : ''}`],
    ['Fermenta', `Enfría y echa ${fmt(r.yeast.amount, 0)} ${r.yeast.amount === 1 ? 'sobre' : 'sobres'} de ${r.yeast.item.name}. ${r.ferm.steps.map(x => `${fmt(x.days, 0)} días a ${fmt(r.equipment.tempControl ? x.temp : r.ferm.ambient, 0)} °C`).join(', luego ')}.${of('dry-hop').length ? ` Al final, en frío, ${list(of('dry-hop'))}.` : ''}`],
    ['Embotella', `Solo cuando la densidad ronde ${fmt(s.fg * 1000, 0)} y no cambie en 3 días. ${r.pack.method === 'botella' ? `Con ${fmt(s.pack.primingG, 0)} g de ${r.pack.sugar === 'sacarosa' ? 'azúcar' : 'dextrosa'}.` : `Barril a ${fmt(s.pack.kegBar, 1)} bar.`}`]]
  const copy = async () => { try { await navigator.clipboard.writeText([r.name, ...steps.map(([a, b]) => `${a}: ${b}`)].join('\n')); say('Pasos copiados') } catch { say('No se ha podido copiar. Selecciona el texto a mano.') } }
  const semanas = Math.ceil((r.ferm.steps.reduce((q, x) => q + x.days, 0) + r.ferm.condDays + r.pack.weeks * 7) / 7)
  return <div className="final"><div className="cifras"><Cifra k="Litros" v={fmt(r.batchL, 0)} u="L" sub={r.pack.method === 'botella' ? `unas ${fmt(s.finalL / 0.33, 0)} botellas` : 'en barril'} /><Cifra k="Cuesta" v={fmt(s.cost, 0)} u="€" sub={`${fmt(s.costPerL, 2)} € por litro`} /><Cifra k="Elaborarla lleva" v={dur(Math.round(s.brewDay / 30) * 30)} sub="el primer día" /><Cifra k="Lista en" v={semanas} u="semanas" sub="en su punto" /></div>
    <div className="dosc"><section><h3>La receta</h3>{partes}</section><section><h3>A qué sabrá</h3><p>{describe(s)}. Se parece a una {best?.[0].name}.</p><Bars rows={[['Amargor', f.amargor], ['Lúpulo', f.lupulo], ['Cuerpo', f.cuerpo], ['Malta', f.malta], ['Dulzor', f.dulzor], ['Tostado', f.tostado], ['Fruta', f.frutal]]} /><dl className="facts"><Fact k="Densidad inicial" v={fmt(s.og * 1000, 0)} /><Fact k="Densidad final" v={fmt(s.fg * 1000, 0)} /></dl></section></div>
    <div><Mas title="Cuánto puede variar"><Fiable r={r} s={s} /></Mas>
    {style && <Mas title="¿Encaja en su estilo?"><Pick label="Estilo" value={style.id} options={opcionesEstilo(STYLES)} onChange={styleId => edit(q => ({ ...q, styleId }), true)} /><Margen k="Alcohol" v={s.abv} r={style.abv} d={1} u=" %" /><Margen k="Amargor" v={s.ibu} r={style.ibu} d={0} u=" IBU" /><Margen k="Color" v={s.ebc} r={style.ebc} d={0} u=" EBC" /><Margen k="Densidad inicial" v={s.og * 1000} r={[style.og[0] * 1000, style.og[1] * 1000]} d={0} /><Margen k="Densidad final" v={s.fg * 1000} r={[style.fg[0] * 1000, style.fg[1] * 1000]} d={0} /></Mas>}
    <Mas title="Quiero un alcohol y un amargor concretos"><div className="grid"><label>Alcohol, %<Num value={abv} min={1} max={14} onChange={setAbv} /></label><label>Amargor, IBU<Num value={ibu} d={0} max={150} onChange={setIbu} /></label><button type="button" className="blue" disabled={s.og <= 1.001} onClick={() => { edit(q => tidy(fitTargets(q, { abv, ibu }, tune))); say('Maltas y lúpulos ajustados. Puedes deshacerlo.') }}>Ajustar la receta</button></div></Mas>
    <Mas title="Los pasos por escrito"><ol>{steps.map(([a, b]) => <li key={a}><b>{a}</b><span>{b}</span></li>)}</ol><button type="button" className="ghost" onClick={copy}>Copiar los pasos</button></Mas>
    <Mas title="Datos técnicos"><dl className="facts"><Fact k="Rendimiento" v={fmt(s.mash.efficiency * 100, 0) + ' %'} /><Fact k="Antes de hervir" v={fmt(s.boil.pre) + ' L a ' + fmt(s.boil.preGravity * 1000, 0)} /><Fact k="Atenuación" v={fmt(s.attenuation * 100, 0) + ' %'} /><Fact k="Calorías, 33 cl" v={fmt(s.kcal, 0)} /><Fact k="Espuma" v={fmt(s.sensory.foam) + ' de 10'} /><Fact k="Mejor antes de" v={s.sensory.shelfWeeks + ' semanas'} /></dl></Mas></div></div>
}

const PREGUNTAS = ['¿Qué cerveza quieres hacer?', '¿Qué maltas lleva?', '¿A qué temperatura maceras?', '¿Qué lúpulos lleva y cuándo entran?', '¿Con qué levadura fermenta?', '¿Cuánto gas quieres?', 'Tu receta está lista']
const PASOS = ['Estilo', ...STAGES.map(x => x.tab), 'Resumen']
/** Cómo va un valor frente a lo que pide el estilo, y cómo arreglarlo */
function Meta({ k, v, r, d, u, estilo, arreglo, on }: { k: string; v: number; r: [number, number]; d: number; u: string; estilo: string; arreglo: string; on?: () => void }) {
  const ok = v >= r[0] - 1e-9 && v <= r[1] + 1e-9
  return <div className={'meta' + (ok ? ' ok' : '')}><div><b>{ok ? `${k}: vas bien` : `${k}: ${v < r[0] ? 'te quedas corto' : 'te pasas'}`}</b><span>Una {estilo} tiene de {fmt(r[0], d)} a {fmt(r[1], d)}{u.replace(' ', '\u00a0')}. La tuya, {fmt(v, d)}{u.replace(' ', '\u00a0')}.</span></div>{!ok && on && <button type="button" className="ghost" onClick={on}>{arreglo}</button>}</div>
}
export default function Brew() {
  const r = useStore(x => x.recipe), paso = useStore(pasoDe), id = useStore(x => x.recipeId), sims = useStore(x => x.simulaciones), dirty = useStore(x => x.recipe !== x.saved), past = useStore(x => x.past.length), future = useStore(x => x.future.length), jornada = useStore(x => x.jornada), s = useResult(), own = sims.some(x => x.id === id), faltan = useFaltan(r), lineas = resumen(r, s), sinMalta = !r.grains.some(g => g.kg > 0)
  const STYLES = useStyles(), tune = useTune(), style = STYLES.find(x => x.id === r.styleId) ?? STYLES[0], [borrar, setBorrar] = useState(false), cuerpo = useRef<HTMLDivElement>(null), primera = useRef(true)
  const [mostrarPasos, desplegar] = useState(false)
  const vista = useRef<HTMLDivElement>(null)
  const siguiente = PASOS[paso + 1]
  // cada paso empieza por arriba
  useLayoutEffect(() => { if (primera.current) { primera.current = false; return } cuerpo.current?.scrollTo(0, 0); vista.current?.scrollTo(0, 0); scrollTo(0, 0) }, [paso])
  const litros = (b: number) => edit(q => { const k = b / q.batchL; return { ...q, batchL: b, grains: q.grains.map(g => ({ ...g, kg: g.kg * k })), hops: q.hops.map(h => ({ ...h, g: h.g * k })) } }), medio = (x: [number, number]) => (x[0] + x[1]) / 2
  // Solo el vaso de Estilo usa la referencia. Comparaciones, guardado y proceso conservan la simulación.
  const [misMaltas, verMaltas] = useState(false)
  const enVaso = useStore(x => x.cam === 4 && x.p === null)
  useLayoutEffect(() => verMaltas(false), [paso, r.styleId])
  const comparar = paso === 0 && enVaso && style?.ebc[1] > 0
  const ebcEstilo = comparar && !misMaltas ? medio(style.ebc) : null
  const vistaVaso = useMemo(() => ebcEstilo === null ? s : { ...s, ebc: ebcEstilo, hex: ebcToHex(ebcEstilo) }, [s, ebcEstilo])
  const suyos = [new Set(r.grains.map(g => g.item.id)), null, new Set(r.hops.map(h => h.item.id)), new Set([r.yeast.item.id]), null], etapa = STAGES[paso - 1], avisos = s.notices.filter(n => n.level !== 'nota'), mios = etapa ? avisos.filter(n => n.stage === etapa.id) : []
  const ajustar = (t: { abv: number; ibu: number }) => { edit(q => tidy(fitTargets(q, t, tune)), true); say('Cantidades ajustadas. Puedes deshacerlo.') }
  const partes = <ul className="partes">{STAGES.map((x, k) => { const f = faltan.filter(q => suyos[k]?.has(q.id)), n = avisos.find(q => q.stage === x.id); return <li key={x.id}><button type="button" onClick={() => irPaso(k + 1)}><b>{x.tab}</b><span>{lineas[k]}</span>{f.length > 0 && <small className="lack">Te falta {f.map(q => q.t).join(' y ')}</small>}{n && <small className="ojo">{n.text}</small>}<em>Cambiar</em></button></li> })}</ul>
  return <main className="make asistente">
    <div className="cabecera-receta"><Back to="elegir">Elaborar</Back><Modos /></div>
    <div className="title"><h1 className="oculto">Receta</h1><input aria-label="Nombre de la receta" type="text" maxLength={120} value={r.name} onChange={e => edit(q => ({ ...q, name: e.target.value }))} />{past > 0 && <button type="button" className="ghost" onClick={undo}>Deshacer</button>}{future > 0 && <button type="button" className="ghost" onClick={redo}>Rehacer</button>}{dirty && <button type="button" className="ghost" onClick={() => void saveRecipe()}>Guardar receta</button>}</div>
    <div className="progreso-movil">
      <b>Paso {paso + 1} de 7 · {PASOS[paso]}</b>
      <button type="button" className="enlace" aria-expanded={mostrarPasos} aria-controls="lista-pasos" onClick={() => desplegar(!mostrarPasos)}>{mostrarPasos ? 'Ocultar pasos' : 'Ver pasos'}</button>
      <div aria-hidden="true">{PASOS.map((n, k) => <i key={n} className={k < paso ? 'hecho' : k === paso ? 'actual' : ''} />)}</div>
    </div>
    <ol id="lista-pasos" className={'pasos' + (mostrarPasos ? ' desplegados' : '')} aria-label="Pasos de la receta">{PASOS.map((n, k) => <li key={n} className={k < paso ? 'hecho' : ''}><button type="button" aria-current={k === paso ? 'step' : undefined} disabled={sinMalta && k > 1} onClick={() => { desplegar(false); irPaso(k) }}><b>{k < paso ? '✓' : k + 1}</b><span>{n}</span></button></li>)}</ol>
    <div className="work"><div className="panel"><div className="cuerpo" ref={cuerpo} tabIndex={-1}><small className="cual">Paso {paso + 1} de 7 · {PASOS[paso]}</small><h2 className="pregunta">{PREGUNTAS[paso]}</h2>
        {paso === 0 && <><p>El vaso muestra el color típico del estilo. En el siguiente paso lo calcularé con tus maltas.</p><div className="items"><div className="item"><Pick label="Estilo" value={style?.id ?? ''} options={opcionesEstilo(STYLES)} onChange={styleId => edit(q => ({ ...q, styleId }), true)} />{style && <ul className="rasgos"><li><b>{fmt(style.abv[0])} a {fmt(style.abv[1])} %</b><span>de alcohol</span></li><li><b>{cap(palabraAmargor(medio(style.ibu)))}</b><span>{fmt(style.ibu[0], 0)} a {fmt(style.ibu[1], 0)} IBU</span></li><li><b><i style={{ background: ebcToHex(medio(style.ebc)) }} />{cap(palabraColor(medio(style.ebc)))}</b><span>de color</span></li></ul>}</div><div className="item"><Slider botones label="Cuántos litros" value={r.batchL} min={5} max={Math.max(28, Math.round(r.equipment.fermenterL * 1.1))} unit="L" onChange={litros} hint={`Unas ${fmt(r.batchL / 0.33 * 0.94, 0)} botellas de 33 cl. En tu fermentador caben ${fmt(r.equipment.fermenterL, 0)} L.`} /></div></div><p className="tip">¿No sabes qué ingredientes poner? <button type="button" className="enlace" onClick={() => set({ view: 'disenar' })}>Que me los proponga Brau meister</button></p></>}
        {etapa && <><p>{etapa.text}</p>
          {mios.length > 0 && <div className="notices" role="status">{mios.slice(0, 3).map(n => <div key={n.text} className={n.level}><b>{n.text}</b><span>{n.fix}</span></div>)}</div>}
          <Paso r={r} s={s} stage={paso - 1} objetivo={<>
            {style && paso === 1 && !sinMalta && <Meta k="Alcohol" v={s.abv} r={style.abv} d={1} u=" %" estilo={style.name} arreglo={`Ajustar los kilos a ${fmt(medio(style.abv))} %`} on={() => ajustar({ abv: medio(style.abv), ibu: s.ibu })} />}
            {style && paso === 3 && <Meta k="Amargor" v={s.ibu} r={style.ibu} d={0} u=" IBU" estilo={style.name} arreglo={`Ajustar los gramos a ${fmt(medio(style.ibu), 0)} IBU`} on={r.hops.some(h => h.g > 0) ? () => ajustar({ abv: s.abv, ibu: medio(style.ibu) }) : undefined} />}
          </>} />
        </>}
        {paso === 6 && <><Recuperar /><div className="resumen-movil"><Prevision r={r} s={s} estilo={style?.name ?? r.name} /></div><Resultado r={r} s={s} partes={partes} /><div className="row extra"><button type="button" className="ghost" onClick={() => set({ tira: null, view: 'grifo' })}>Verla en el grifo</button><button type="button" className="ghost" onClick={() => set({ view: 'probar' })}>¿Qué pasa si cambio algo?</button><button type="button" className="ghost" disabled={sinMalta} onClick={() => void registrar(r, s)}>Ya la hice: apuntarla</button>{own && (borrar ? <><button type="button" className="red" onClick={() => { setBorrar(false); void deleteSim().then(() => set({ view: 'elegir' })) }}>Sí, borrar la receta</button><button type="button" className="ghost" onClick={() => setBorrar(false)}>No</button></> : <button type="button" className="ghost" onClick={() => setBorrar(true)}>Borrar receta</button>)}</div></>}
        </div>
        <div className="empieza">
          {paso > 0 && <button type="button" className="ghost" onClick={() => irPaso(paso - 1)}><Icono nombre="anterior" /> Atrás</button>}
          {sinMalta && paso > 0 ? <p>Añade malta para seguir.</p> : paso === 6 ?
            <p className="fin-p">{faltan.length ? `Te ${faltan.length === 1 ? 'falta 1 ingrediente' : `faltan ${faltan.length} ingredientes`}.` : 'Tienes todos los ingredientes.'}</p> :
            <button type="button" className="enlace ver-prevision" onClick={() => enfocar(vista.current)}>Previsión</button>}
          {paso < 6 ? <button type="button" className="gold avanzar" aria-label={`Siguiente · ${siguiente}`} disabled={sinMalta && paso > 0} onClick={() => irPaso(paso + 1)}>
            <span className="ancho-si">Siguiente · </span>{siguiente} <Icono nombre="siguiente" />
          </button> : jornada ? <button type="button" className="gold" onClick={() => set({ view: 'hoy' })}>Seguir con «{jornada.receta.name}»</button> :
            <button type="button" className="gold" disabled={sinMalta} onClick={() => empezar(r)}>Empezar a elaborar</button>}
        </div>
      </div>
      <div className="look" ref={vista} tabIndex={-1}>
        <div className="visual-receta">
          <Previsto r={r} s={vistaVaso} estilo={style?.name ?? r.name} muestra={comparar ? { estilo: !misMaltas, cambiar: () => verMaltas(v => !v) } : undefined} />
          <EscenaAmpliable><Suspense fallback={<p className="no3d">Montando la cervecería…</p>}><Scene r={r} s={vistaVaso} referencia={ebcEstilo !== null} /></Suspense></EscenaAmpliable>
        </div>
        <Player r={r} s={s} />
        {style && !sinMalta && <div className="encaje"><b>Tu receta frente a una {style.name}</b><Margen k="Alcohol" v={s.abv} r={style.abv} d={1} u=" %" /><Margen k="Amargor" v={s.ibu} r={style.ibu} d={0} u=" IBU" /><Margen k="Color" v={s.ebc} r={style.ebc} d={0} u=" EBC" /></div>}
        <button type="button" className="enlace ver-prevision" onClick={() => enfocar(cuerpo.current)}>Volver a la receta</button>
      </div>
    </div>
  </main>
}
