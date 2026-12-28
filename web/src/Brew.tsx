import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { fitTargets, forecast, styleMatch, tidy, type GrainLine, type HopLine, type HopUse, type Recipe, type Result, type Sparge } from '../../engine/src/index'
import { moment } from './levels'
import { registrar } from './registrar'
import { edit, get, goStage, say, set, STAGES, useAprendido, useCatalog, useResult, useStock, useStore, useStyles, useTune } from './store'
import { Bars, Chart, dur, Fact, fmt, Num, Pick, sg, Slider } from './ui'
const Scene = lazy(() => import('./Scene'))

const at = <T,>(xs: T[], i: number, patch: Partial<T>) => xs.map((x, j) => j === i ? { ...x, ...patch } : x)
const eq = (patch: Partial<Recipe['equipment']>) => edit(r => ({ ...r, equipment: { ...r.equipment, ...patch } }))
const colorName = (e: number) => e < 6 ? 'Pajiza' : e < 10 ? 'Dorada clara' : e < 16 ? 'Dorada' : e < 26 ? 'Ámbar' : e < 40 ? 'Cobriza' : e < 60 ? 'Marrón' : 'Negra'
export function describe(s: Result) {
  const f = s.sensory.flavour, a = s.sensory.aroma, top = (Object.entries(a) as [keyof typeof a, number][]).sort((x, y) => y[1] - x[1])[0]
  const note = f.tostado > 4 ? 'tostada' : f.lupulo > 4.5 ? { citrico: 'cítrica', tropical: 'tropical', floral: 'floral', herbal: 'herbal', resina: 'resinosa' }[top[0]] : f.frutal > 4 ? 'afrutada' : f.malta > 5 ? 'maltosa' : 'limpia'
  return `${colorName(s.ebc)}, ${note} y de cuerpo ${f.cuerpo < 4 ? 'ligero' : f.cuerpo < 6.5 ? 'medio' : 'pleno'}`
}

function Timeline({ r, s }: { r: Recipe; s: Result }) {
  const p = useStore(x => x.p), playing = useStore(x => x.playing)
  useEffect(() => {
    if (!playing) return
    let id = 0, last = performance.now()
    const tick = (now: number) => {
      const cur = get(), next = (cur.p ?? 0) + Math.max(0, Math.min(0.1, (now - last) / 1000)) / 6.5; last = now
      if (next >= 5) return set({ p: 4.999, playing: false })
      const st = Math.floor(next); set({ p: next, ...(st !== cur.stage || cur.cam !== st ? { stage: st, cam: st } : {}) })
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id)
  }, [playing])
  return <div className="timeline">
    <button type="button" className="gold" onClick={() => playing ? set({ playing: false }) : set({ playing: true, p: p === null || p > 4.98 ? 0 : p })}>{playing ? 'Pausar' : p !== null && p < 4.98 ? 'Seguir' : 'Ver el proceso'}</button>
    <div><label htmlFor="tiempo" aria-live="off">{p === null ? 'Arrastra para recorrer la elaboración, del grano al vaso' : moment(r, s, p)}</label>
      <input id="tiempo" type="range" min="0" max="4.999" step="0.001" value={p ?? 0} style={{ '--k': `${(p ?? 0) / 5 * 100}%` } as React.CSSProperties} onChange={e => { const v = Number(e.target.value), st = Math.floor(v); set({ p: v, playing: false, stage: st, cam: st }) }} />
      <div className="ticks" aria-hidden="true">{STAGES.map(x => <span key={x.id}>{x.tab}</span>)}</div></div>
    <button type="button" className="ghost" onClick={() => set({ cam: null, p: null, playing: false })}>Vista completa</button>
  </div>
}

function Figures({ r, s }: { r: Recipe; s: Result }) {
  const tune = useTune(), a = useAprendido(), STYLES = useStyles(), slow = useDeferredValue(r)
  // Con lotes medidos, el ancho del rango sale de cuánto se equivoca el modelo contigo
  const spread = tune.n && a.error ? Math.min(4, Math.max(1, a.error.di * 1.25 / 1.9)) : 1, [f, setF] = useState(() => forecast(r, tune, 80, spread))
  useEffect(() => { const t = setTimeout(() => setF(forecast(slow, tune, 200, spread)), 180); return () => clearTimeout(t) }, [slow, tune, spread])
  const style = STYLES.find(x => x.id === r.styleId) ?? STYLES[0]
  if (!style) return null
  const m = styleMatch(s, style)
  const cells: [string, string, string, 'abv' | 'ibu' | 'og' | 'fg' | 'ebc'][] = [
    ['Alcohol', fmt(s.abv) + ' %', `${fmt(f.abv.lo)} a ${fmt(f.abv.hi)}`, 'abv'], ['Amargor', fmt(s.ibu, 0) + ' IBU', `${fmt(f.ibu.lo, 0)} a ${fmt(f.ibu.hi, 0)}`, 'ibu'],
    ['Densidad inicial', sg(s.og), `${sg(f.og.lo)} a ${sg(f.og.hi)}`, 'og'], ['Densidad final', sg(s.fg), `${sg(f.fg.lo)} a ${sg(f.fg.hi)}`, 'fg'], ['Color', fmt(s.ebc, 0) + ' EBC', `${fmt(f.ebc.lo, 0)} a ${fmt(f.ebc.hi, 0)}`, 'ebc']]
  return <section className="figures" aria-label="Predicción">
    <h2>{describe(s)}</h2>
    <dl>{cells.map(([k, v, range, key]) => { const ok = m.parts.find(x => x.k === key)!.ok; return <div key={k}><dt>{k}</dt><dd className="big">{v}</dd><dd>{range}</dd><dd className="fit">{ok ? 'Dentro del estilo' : 'Fuera del estilo'}</dd></div> })}</dl>
    <div className="styleRow"><Pick label="Comparada con" value={style.id} options={STYLES.map(x => [x.id, x.name] as const)} onChange={styleId => edit(q => ({ ...q, styleId }))} /><p><b>{Math.round(m.score * 100)} %</b> de parecido. El rango cubre 8 de cada 10 elaboraciones{'n' in tune && tune.n ? `, corregido con ${tune.n} ${tune.n === 1 ? 'elaboración tuya' : 'elaboraciones tuyas'}` : ''}.</p></div>
  </section>
}

const USES: readonly (readonly [HopUse, string])[] = [['primer-mosto', 'Primer mosto'], ['hervido', 'Hervido'], ['whirlpool', 'Reposo en caliente'], ['dry-hop', 'En frío']]
function Panel({ r, s }: { r: Recipe; s: Result }) {
  const cat = useCatalog(), stock = useStock(), stage = useStore(x => x.stage), e = r.equipment
  const amount = (id: string) => stock.get(Number(id.slice(1)))?.quedan ?? 0
  /** Primero lo que hay en el almacén */
  const has = <T extends { id: string; name: string }>(xs: T[], cur: T) => [...(xs.some(x => x.id === cur.id) ? xs : [cur, ...xs])].sort((a, b) => Number(amount(b.id) > 0) - Number(amount(a.id) > 0)).map(x => [x.id, x.id[0] === 'e' && amount(x.id) <= 0 ? x.name + ', sin existencias' : x.name] as const)
  const grain = (i: number, p: Partial<GrainLine>) => edit(q => ({ ...q, grains: at(q.grains, i, p) })), hop = (i: number, p: Partial<HopLine>) => edit(q => ({ ...q, hops: at(q.hops, i, p) }))
  const left = (id: string, need: number, unit: string) => { const x = stock.get(Number(id.slice(1))); return !x ? undefined : x.quedan + 1e-6 >= need ? `Te quedan ${fmt(x.quedan, unit === 'kg' ? 2 : 0)} ${unit} en el almacén.` : `Te faltan ${fmt(need - Math.max(0, x.quedan), unit === 'kg' ? 2 : 0)} ${unit}: quedan ${fmt(Math.max(0, x.quedan), unit === 'kg' ? 2 : 0)}.` }
  if (stage === 0) return <>
    <Slider label="Capacidad de la tolva" value={e.hopperL} min={2} max={Math.max(60, e.hopperL)} unit="L" onChange={hopperL => eq({ hopperL })} />
    <Slider label="Separación de rodillos" value={r.mill.gap} min={0.6} max={2} step={0.05} d={2} unit="mm" onChange={gap => edit(q => ({ ...q, mill: { gap } }))} />
    <Slider label="Velocidad de rodillos" value={e.rpm} min={60} max={500} step={10} unit="rpm" onChange={rpm => eq({ rpm })} />
    <Slider label="Tamaño del lote" value={r.batchL} min={5} max={Math.max(28, Math.round(e.fermenterL * 1.1))} unit="L" onChange={batchL => edit(q => ({ ...q, batchL }))} hint="Mantiene los kilos de malta: más litros, cerveza más ligera." />
    <h3>Maltas y azúcares</h3>
    {r.grains.map((g, i) => <div className="line" key={i}><div className="lineTop"><span className="swatch" style={{ background: g.item.ebc > 600 ? '#24100d' : g.item.ebc > 200 ? '#4a1c10' : g.item.ebc > 60 ? '#94431b' : g.item.ebc > 20 ? '#c67a2a' : '#efc25a' }} /><Pick bare label="Malta" value={g.item.id} options={has(cat.fermentables, g.item)} onChange={id => grain(i, { item: cat.fermentables.find(x => x.id === id) ?? g.item })} /><button type="button" className="x" aria-label={`Quitar ${g.item.name}`} onClick={() => edit(q => ({ ...q, grains: q.grains.filter((_, j) => j !== i) }))}>×</button></div><Slider label={`${fmt(s.mash.grainKg ? g.kg / r.grains.reduce((a, x) => a + x.kg, 0) * 100 : 0, 0)} % del total`} value={g.kg} min={0} max={Math.max(3, Math.ceil(e.mashTunL * 0.24))} step={0.05} d={2} unit="kg" onChange={kg => grain(i, { kg })} hint={left(g.item.id, g.kg, 'kg')} /></div>)}
    <button type="button" className="add" onClick={() => edit(q => ({ ...q, grains: [...q.grains, { item: cat.fermentables.find(x => (stock.get(Number(x.id.slice(1)))?.quedan ?? 0) > 0 && !q.grains.some(g => g.item.id === x.id)) ?? cat.fermentables[0], kg: 0.2 }] }))}>Añadir malta</button></>
  if (stage === 1) return <>
    {r.mash.steps.map((x, i) => <div className="line" key={i}><div className="lineTop"><b>{r.mash.steps.length > 1 ? `Escalón ${i + 1}` : 'Reposo único'}</b>{r.mash.steps.length > 1 && <button type="button" className="x" aria-label={`Quitar escalón ${i + 1}`} onClick={() => edit(q => ({ ...q, mash: { ...q.mash, steps: q.mash.steps.filter((_, j) => j !== i) } }))}>×</button>}</div><Slider label="Temperatura" value={x.temp} min={45} max={78} step={0.5} d={1} unit="°C" onChange={temp => edit(q => ({ ...q, mash: { ...q.mash, steps: at(q.mash.steps, i, { temp }) } }))} /><Slider label="Duración" value={x.min} min={5} max={120} step={5} unit="min" onChange={min => edit(q => ({ ...q, mash: { ...q.mash, steps: at(q.mash.steps, i, { min }) } }))} /></div>)}
    {r.mash.steps.length < 5 && <button type="button" className="add" onClick={() => edit(q => ({ ...q, mash: { ...q.mash, steps: [...q.mash.steps, { temp: 72, min: 15 }] } }))}>Añadir escalón</button>}
    <Pick<Sparge> label="Lavado del grano" value={r.mash.sparge} options={[['lotes', 'Por lotes'], ['continuo', 'Continuo'], ['ninguno', 'Sin lavado'], ['bolsa', 'En bolsa (BIAB)']]} onChange={sparge => edit(q => ({ ...q, mash: { ...q.mash, sparge } }))} />
    <Slider label="Agua por kilo de grano" value={r.mash.ratio} min={2} max={5} step={0.1} d={1} unit="L/kg" onChange={ratio => edit(q => ({ ...q, mash: { ...q.mash, ratio } }))} />
    <Slider label="Temperatura del grano" value={r.mash.grainTemp} min={0} max={35} unit="°C" onChange={grainTemp => edit(q => ({ ...q, mash: { ...q.mash, grainTemp } }))} />
    <h3>Agua</h3>
    <Pick label="Agua de partida" value={r.water.id} options={has(cat.waters, r.water)} onChange={id => edit(q => ({ ...q, water: cat.waters.find(x => x.id === id) ?? q.water }))} />
    <Slider label="Yeso" value={r.salts.gypsum} min={0} max={20} step={0.5} d={1} unit="g" onChange={gypsum => edit(q => ({ ...q, salts: { ...q.salts, gypsum } }))} />
    <Slider label="Cloruro cálcico" value={r.salts.cacl} min={0} max={20} step={0.5} d={1} unit="g" onChange={cacl => edit(q => ({ ...q, salts: { ...q.salts, cacl } }))} />
    <Slider label="Ácido láctico al 88 %" value={r.salts.lactic} min={0} max={15} step={0.5} d={1} unit="ml" onChange={lactic => edit(q => ({ ...q, salts: { ...q.salts, lactic } }))} /></>
  if (stage === 2) return <>
    <Slider label="Duración del hervido" value={r.boil.min} min={15} max={120} step={5} unit="min" onChange={min => edit(q => ({ ...q, boil: { ...q.boil, min } }))} />
    <Pick label="Fórmula de amargor" value={r.ibuMethod ?? 'tinseth'} options={[['brau', 'La de Brau meister, por tiempos'], ['tinseth', 'Tinseth, por densidad y altitud']]} onChange={ibuMethod => edit(q => ({ ...q, ibuMethod }))} />
    <p className="note">Brau meister da {fmt(s.ibuTabla, 0)} IBU y Tinseth {fmt(s.ibuTinseth, 0)}.</p>
    <h3>Lúpulos</h3>
    {r.hops.map((h, i) => <div className="line" key={i}><div className="lineTop"><Pick bare label="Lúpulo" value={h.item.id} options={has(cat.hops, h.item)} onChange={id => hop(i, { item: cat.hops.find(x => x.id === id) ?? h.item })} /><button type="button" className="x" aria-label={`Quitar ${h.item.name}`} onClick={() => edit(q => ({ ...q, hops: q.hops.filter((_, j) => j !== i) }))}>×</button></div>
      <Pick bare label="Momento" value={h.use} options={USES} onChange={use => hop(i, { use })} />
      <Slider label={h.use === 'dry-hop' ? 'Solo aroma' : `Aporta ${fmt(s.boil.hopIbu[i], 0)} IBU`} value={h.g} min={0} max={Math.max(100, Math.round(r.batchL * 6))} unit="g" onChange={g => hop(i, { g })} hint={left(h.item.id, h.g, 'g')} />
      {h.use === 'hervido' && <Slider label="Minutos antes de apagar" value={h.min} min={0} max={r.boil.min} unit="min" onChange={min => hop(i, { min })} />}</div>)}
    <button type="button" className="add" onClick={() => edit(q => ({ ...q, hops: [...q.hops, { item: cat.hops.find(h => (stock.get(Number(h.id.slice(1)))?.quedan ?? 0) > 0) ?? cat.hops[0], g: 15, use: 'hervido', min: 10, form: 'pellet' }] }))}>Añadir lúpulo</button>
    <h3>Después de apagar</h3>
    <Slider label="Reposo en caliente" value={r.boil.wpMin} min={0} max={60} step={5} unit="min" onChange={wpMin => edit(q => ({ ...q, boil: { ...q.boil, wpMin } }))} />
    <Slider label="Temperatura del reposo" value={r.boil.wpTemp} min={50} max={98} unit="°C" onChange={wpTemp => edit(q => ({ ...q, boil: { ...q.boil, wpTemp } }))} />
    <Slider label="Evaporación" value={e.evaporation} min={0.5} max={Math.max(8, e.evaporation * 2)} step={0.1} d={1} unit="L/h" onChange={evaporation => eq({ evaporation })} />
    <Slider label="Altitud" value={e.altitude} min={0} max={3000} step={50} unit="m" onChange={altitude => eq({ altitude })} hint={`Aquí el agua hierve a ${fmt(s.boil.temp)} °C.`} /></>
  if (stage === 3) { const y = r.yeast.item; return <>
    <Pick label="Levadura" value={y.id} options={has(cat.yeasts, y)} onChange={id => edit(q => { const item = cat.yeasts.find(x => x.id === id) ?? q.yeast.item; return { ...q, yeast: { ...q.yeast, item, amount: item.unit === q.yeast.item.unit ? q.yeast.amount : item.unit === 'g' ? 11.5 : 1 } } })} />
    <p className="note">Trabaja bien de {y.tMin} a {y.tMax} °C y aguanta hasta un {fmt(y.tolerance, 0)} % de alcohol.</p>
    <Slider label="Cantidad" value={r.yeast.amount} min={0} max={y.unit === 'g' ? Math.max(35, Math.round(r.batchL * 1.5)) : 10} step={y.unit === 'g' ? 0.5 : 1} d={y.unit === 'g' ? 1 : 0} unit={y.unit === 'g' ? 'g' : 'sobres'} onChange={amount => edit(q => ({ ...q, yeast: { ...q.yeast, amount } }))} hint={`Un ${fmt(s.ferm.pitch * 100, 0)} % de las células recomendadas. ${left(y.id, r.yeast.amount, 'sobres') ?? ''}`} />
    <Slider label="Células vivas" value={r.yeast.viability} min={10} max={100} step={5} unit="%" onChange={viability => edit(q => ({ ...q, yeast: { ...q.yeast, viability } }))} />
    <label className="check"><input type="checkbox" checked={e.tempControl} onChange={x => eq({ tempControl: x.target.checked })} />Controlo la temperatura del fermentador</label>
    {!e.tempControl && <Slider label="Temperatura de la habitación" value={r.ferm.ambient} min={5} max={35} unit="°C" onChange={ambient => edit(q => ({ ...q, ferm: { ...q.ferm, ambient } }))} hint={`La cerveza llegará a ${fmt(s.ferm.peakT)} °C.`} />}
    {r.ferm.steps.map((x, i) => <div className="line" key={i}><div className="lineTop"><b>Fase {i + 1}</b>{r.ferm.steps.length > 1 && <button type="button" className="x" aria-label={`Quitar fase ${i + 1}`} onClick={() => edit(q => ({ ...q, ferm: { ...q.ferm, steps: q.ferm.steps.filter((_, j) => j !== i) } }))}>×</button>}</div>{e.tempControl && <Slider label="Temperatura" value={x.temp} min={4} max={38} step={0.5} d={1} unit="°C" onChange={temp => edit(q => ({ ...q, ferm: { ...q.ferm, steps: at(q.ferm.steps, i, { temp }) } }))} />}<Slider label="Días" value={x.days} min={1} max={30} unit="días" onChange={days => edit(q => ({ ...q, ferm: { ...q.ferm, steps: at(q.ferm.steps, i, { days }) } }))} /></div>)}
    {r.ferm.steps.length < 4 && <button type="button" className="add" onClick={() => edit(q => ({ ...q, ferm: { ...q.ferm, steps: [...q.ferm.steps, { temp: Math.min(y.tMax, (q.ferm.steps.at(-1)?.temp ?? 18) + 2), days: 3 }] } }))}>Añadir fase</button>}
    <h3>Maduración</h3>
    <Slider label="Temperatura" value={r.ferm.condTemp} min={0} max={20} unit="°C" onChange={condTemp => edit(q => ({ ...q, ferm: { ...q.ferm, condTemp } }))} />
    <Slider label="Días" value={r.ferm.condDays} min={0} max={60} unit="días" onChange={condDays => edit(q => ({ ...q, ferm: { ...q.ferm, condDays } }))} /></> }
  return <>
    <Pick label="Envase" value={r.pack.method} options={[['botella', 'Botella'], ['barril', 'Barril']]} onChange={method => edit(q => ({ ...q, pack: { ...q.pack, method } }))} />
    <Slider label="Carbonatación" value={r.pack.vols} min={1.2} max={4.5} step={0.1} d={1} unit="vol" onChange={vols => edit(q => ({ ...q, pack: { ...q.pack, vols } }))} hint="Volúmenes de CO₂ por volumen de cerveza." />
    {r.pack.method === 'botella' && <Pick label="Azúcar de embotellado" value={r.pack.sugar} options={[['sacarosa', 'Azúcar blanco'], ['dextrosa', 'Dextrosa']]} onChange={sugar => edit(q => ({ ...q, pack: { ...q.pack, sugar } }))} />}
    <Slider label={r.pack.method === 'barril' ? 'Temperatura del barril' : 'Temperatura al servir'} value={r.pack.tempC} min={0} max={16} unit="°C" onChange={tempC => edit(q => ({ ...q, pack: { ...q.pack, tempC } }))} />
    <Slider label="Semanas de espera" value={r.pack.weeks} min={1} max={40} unit="sem" onChange={weeks => edit(q => ({ ...q, pack: { ...q.pack, weeks } }))} /></>
}

function StageData({ r, s }: { r: Recipe; s: Result }) {
  const stage = useStore(x => x.stage), p = useStore(x => x.p), k = p !== null && Math.floor(p) === stage ? p - stage : null
  const m = s.mash.points, loads = Math.min(s.mill.loads, 6)
  const facts: [string, string][][] = [
    [['Malta por moler', fmt(s.mill.kg, 2) + ' kg'], ['Cabe en la tolva', fmt(s.mill.loadKg) + ' kg'], ['Ocupa', fmt(s.mill.volume) + ' L'], ['Ritmo', fmt(s.mill.kgPerMin) + ' kg/min'], ['Tiempo total', fmt(s.mill.total) + ' min'], ['Grano aprovechado', fmt(s.mill.crush * 100, 0) + ' %']],
    [['Agua de macerado', fmt(s.water.mash) + ' L'], ['Caliéntala a', fmt(s.water.strikeTemp) + ' °C'], ['Agua de lavado', fmt(s.water.sparge) + ' L'], ['pH estimado', fmt(s.water.ph, 2)], ['Rendimiento', fmt(s.mash.efficiency * 100, 0) + ' %'], ['Riesgo de atasco', fmt(s.mash.stuck * 100, 0) + ' %']],
    [['Antes de hervir', fmt(s.boil.pre) + ' L a ' + sg(s.boil.preGravity)], ['Se evapora', fmt(s.boil.evaporated) + ' L'], ['Al fermentador', fmt(r.batchL) + ' L'], ['Amargor y densidad', fmt(s.buGu, 2)], ['Sulfato y cloruro', `${fmt(s.water.so4, 0)} y ${fmt(s.water.cl, 0)} mg/L`], ['Energía del día', fmt(s.energy) + ' kWh']],
    [['Termina hacia el', s.ferm.daysToFinish ? 'día ' + fmt(s.ferm.daysToFinish, 0) : 'No termina'], ['Atenuación', fmt(s.attenuation * 100, 0) + ' %'], ['Temperatura máxima', fmt(s.ferm.peakT) + ' °C'], ['Espacio libre', fmt(s.ferm.headspace * 100, 0) + ' %'], ['Diacetilo', fmt(s.sensory.diacetyl) + ' de 10'], ['Notas de alcohol', fmt(s.sensory.fusel) + ' de 10']],
    [['Cerveza final', fmt(s.finalL) + ' L'], r.pack.method === 'botella' ? ['Azúcar al embotellar', fmt(s.pack.primingG, 0) + ' g'] : ['Presión del barril', fmt(s.pack.kegBar, 2) + ' bar'], ['Espuma', fmt(s.sensory.foam) + ' de 10'], ['Turbidez', fmt(s.sensory.haze) + ' de 10'], ['Calorías, 33 cl', fmt(s.kcal, 0) + ' kcal'], ['Mejor antes de', s.sensory.shelfWeeks + ' semanas']]]
  const a = s.sensory.aroma
  return <section><h2>{['Cargas de la tolva', 'Qué pasa en el macerador', 'Cómo sube el amargor', 'Densidad día a día', 'A qué huele'][stage]}</h2>
    {stage === 0 && <><div className="bars loads">{Array.from({ length: loads }, (_, i) => { const kg = i === s.mill.loads - 1 ? s.mill.kg - s.mill.loadKg * i : s.mill.loadKg; return <div key={i}><span>Carga {i + 1}</span><span className="track"><span style={{ width: kg / s.mill.loadKg * 100 + '%' }} /></span><b>{fmt(kg)} kg</b></div> })}</div>{s.mill.loads > loads && <p>Y {s.mill.loads - loads} cargas más.</p>}{!s.mill.loads && <p>No hay malta que moler.</p>}</>}
    {stage === 1 && <Chart label="Conversión del almidón y enzimas durante el macerado" x="min" y={v => fmt(v, 0) + ' %'} y0={0} y1={100} cursor={k === null ? null : k * m.at(-1)!.min} series={[{ name: 'Almidón convertido', color: '#2450b2', fill: true, pts: m.map(q => [q.min, q.converted * 100]) }, { name: 'Enzima que da alcohol', color: '#b5532a', pts: m.map(q => [q.min, q.beta * 100]) }, { name: 'Enzima que da cuerpo', color: '#d99a00', pts: m.map(q => [q.min, q.alpha * 100]) }]} />}
    {stage === 2 && <Chart label="Amargor acumulado durante el hervido" x="min" y={v => fmt(v, 0)} y0={0} cursor={k === null ? null : k * r.boil.min} series={[{ name: 'IBU', color: '#2450b2', fill: true, pts: Array.from({ length: 61 }, (_, i) => [r.boil.min * i / 60, s.boil.ibuAt(r.boil.min * i / 60)]) }]} />}
    {stage === 3 && <Chart label="Densidad durante la fermentación" x="días" xd={1} y={v => sg(v)} cursor={k === null ? null : k * s.ferm.totalDays} series={[{ name: 'Densidad', color: '#2450b2', fill: true, pts: s.ferm.points.map(q => [q.day, q.sg]) }]} />}
    {stage === 4 && <Bars rows={[['Cítrico', a.citrico], ['Tropical', a.tropical], ['Floral', a.floral], ['Herbal', a.herbal], ['Resina', a.resina]]} color="#6c9a3f" />}
    <dl className="facts">{facts[stage].map(([n, v]) => <Fact key={n} k={n} v={v} />)}</dl></section>
}

function Sheet({ r, s }: { r: Recipe; s: Result }) {
  const hop = r.hops.filter(h => h.use === 'hervido').sort((a, b) => b.min - a.min), wp = r.hops.filter(h => h.use === 'whirlpool'), dry = r.hops.filter(h => h.use === 'dry-hop'), first = r.hops.filter(h => h.use === 'primer-mosto')
  const list = (xs: HopLine[]) => xs.map(h => `${fmt(h.g, 0)} g de ${h.item.name}`).join(', ')
  const steps: [string, string][] = [
    ['Moler', `${fmt(s.mill.kg, 2)} kg a ${fmt(r.mill.gap, 2)} mm, en ${s.mill.loads} ${s.mill.loads === 1 ? 'carga' : 'cargas'} de tolva.`],
    ['Macerar', `Calienta ${fmt(s.water.mash)} L a ${fmt(s.water.strikeTemp)} °C y mezcla. ${r.mash.steps.map(x => `${fmt(x.min, 0)} min a ${fmt(x.temp)} °C`).join(', después ')}.`],
    ...(s.water.sparge > 0.1 ? [['Lavar', `${fmt(s.water.sparge)} L a 76 °C. Recoge ${fmt(s.boil.pre)} L a ${sg(s.boil.preGravity)}.`] as [string, string]] : []),
    ['Hervir', `${fmt(r.boil.min, 0)} min.${first.length ? ` Con el primer mosto: ${list(first)}.` : ''}${hop.map(h => ` A falta de ${fmt(Math.min(h.min, r.boil.min), 0)} min, ${fmt(h.g, 0)} g de ${h.item.name}.`).join('')}`],
    ...(r.boil.wpMin || wp.length ? [['Reposar', `${fmt(r.boil.wpMin, 0)} min a ${fmt(r.boil.wpTemp, 0)} °C${wp.length ? ` con ${list(wp)}` : ''}.`] as [string, string]] : []),
    ['Fermentar', `Enfría y añade ${fmt(r.yeast.amount)} ${r.yeast.item.unit === 'g' ? 'g' : 'sobres'} de ${r.yeast.item.name}. ${r.ferm.steps.map(x => `${fmt(x.days, 0)} días a ${fmt(r.equipment.tempControl ? x.temp : r.ferm.ambient)} °C`).join(', después ')}.${dry.length ? ` Al final, en frío: ${list(dry)}.` : ''}`],
    ['Madurar', `${fmt(r.ferm.condDays, 0)} días a ${fmt(r.ferm.condTemp, 0)} °C.`],
    ['Envasar', `Solo si la densidad no cambia en 3 días y ronda ${sg(s.fg)}. ${r.pack.method === 'botella' ? `${fmt(s.pack.primingG, 0)} g de ${r.pack.sugar === 'sacarosa' ? 'azúcar' : 'dextrosa'} para ${fmt(s.finalL)} L.` : `Barril a ${fmt(s.pack.kegBar, 2)} bar.`}`]]
  const copy = async () => { try { await navigator.clipboard.writeText([r.name, ...steps.map(([a, b]) => `${a}: ${b}`)].join('\n')); say('Hoja copiada') } catch { say('No se ha podido copiar. Selecciona el texto a mano.') } }
  const t = Object.entries({ Moler: s.times.moler, Calentar: s.times.calentar, Macerar: s.times.macerar, Filtrar: s.times.filtrar, 'Subir a hervor': s.times.llevar, Hervir: s.times.hervir, Enfriar: s.times.enfriar }), colors = ['#c98a35', '#6d8fd6', '#2450b2', '#8fb0e6', '#d9764a', '#b5532a', '#7fa3a8']
  return <section className="sheet"><div className="head"><h2>Tu día de elaboración: {dur(s.brewDay)}</h2><button type="button" className="ghost" onClick={copy}>Copiar hoja</button></div>
    <div className="day" role="img" aria-label={t.map(([n, v]) => `${n} ${dur(v)}`).join(', ')}>{t.filter(x => x[1] > 0.5).map(([n, v]) => <span key={n} style={{ flexGrow: v, background: colors[t.findIndex(q => q[0] === n)] }} />)}</div>
    <div className="legend">{t.map(([n, v], i) => <span key={n}><i style={{ background: colors[i] }} />{n}<b> {dur(v)}</b></span>)}</div>
    <ol>{steps.map(([a, b]) => <li key={a}><b>{a}</b><span>{b}</span></li>)}</ol>
    <p className="cost"><b>{fmt(s.cost, 2)} €</b> en ingredientes, <b>{fmt(s.costPerL, 2)} €</b> por litro, con el precio de tu última compra.</p>
    <div className="register"><button type="button" className="dark" onClick={() => registrar(r, s)}>Registrar como elaboración</button><p>La apunta en el cuaderno con fecha de hoy y descuenta los ingredientes del almacén.</p></div></section>
}

function Target({ s }: { s: Result }) {
  const tune = useTune(), [abv, setAbv] = useState(6), [ibu, setIbu] = useState(40)
  return <div className="target"><h3>Llegar a un objetivo</h3><div><label>Alcohol, %<Num value={abv} min={1} max={14} onChange={setAbv} /></label><label>Amargor, IBU<Num value={ibu} d={0} min={0} max={120} onChange={setIbu} /></label><button type="button" className="dark" disabled={!s.og || s.og <= 1.001} onClick={() => { edit(r => tidy(fitTargets(r, { abv, ibu }, tune))); say('Malta y lúpulo ajustados. Puedes deshacerlo.') }}>Ajustar receta</button></div></div>
}
export default function Brew() {
  const r = useStore(x => x.recipe), stage = useStore(x => x.stage), s = useResult(), f = s.sensory.flavour
  const order = { peligro: 0, aviso: 1, nota: 2 }, notes = useMemo(() => [...s.notices].sort((a, b) => order[a.level] - order[b.level]), [s])
  return <div className="brew"><main>
    <div className="scene"><Suspense fallback={<p className="no3d">Montando la cervecería…</p>}><Scene r={r} s={s} /></Suspense></div>
    <Timeline r={r} s={s} /><Figures r={r} s={s} />
    <div className="cols"><StageData r={r} s={s} /><section><h2>Cómo sabrá</h2><Bars rows={[['Amargor', f.amargor], ['Lúpulo', f.lupulo], ['Cuerpo', f.cuerpo], ['Malta', f.malta], ['Dulzor', f.dulzor], ['Tostado', f.tostado], ['Frutal', f.frutal], ['Especiado', f.especiado], ['Alcohol', f.alcohol]]} /><p className="note">Índices orientativos de 0 a 10.</p></section></div>
    <Sheet r={r} s={s} /></main>
    <aside aria-label="Ajustes"><div className="tabs" role="group" aria-label="Etapa">{STAGES.map((x, i) => <button key={x.id} type="button" aria-pressed={i === stage} onClick={() => goStage(i)}>{x.tab}{notes.some(n => n.stage === x.id && n.level !== 'nota') && <i aria-label="con avisos" />}</button>)}</div>
      <h1>{STAGES[stage].title}</h1><p className="lead">{STAGES[stage].text}</p>
      {notes.length > 0 && <div className="notices" role="status">{notes.slice(0, 4).map(n => <button type="button" key={n.text} className={n.level} onClick={() => goStage(STAGES.findIndex(x => x.id === n.stage))}><b>{n.text}</b><span>{n.fix}</span></button>)}</div>}
      <Panel r={r} s={s} /><Target s={s} /></aside></div>
}
