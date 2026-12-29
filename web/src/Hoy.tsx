import { useMemo, useState } from 'react'
import { antesDeHervir, corregir, despuesDeHervir, planDia, simulate, type Consejo, type Medida, type PasoDia } from '../../engine/src/index'
import { Cifra } from './graficos'
import { cambiar, crono, dejar, empezar, horaDe, quedan, reloj, terminar, useAhora, usePlan } from './jornada'
import { openRecipe, set, STAGES, useResult, useStock, useStore, type Jornada } from './store'
import { Back, day, dur, fmt, Num } from './ui'

/** Lista de todo lo que puede servir de receta */
export function Partir({ value = '', texto = 'Partir de otra…', onPick }: { value?: string; texto?: string; onPick: (id: string) => void }) {
  const d = useStore(s => s.datos), sims = useStore(s => s.simulaciones), xs = useMemo(() => [...d.recetas].sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? '')), [d])
  return <select aria-label="Elegir una receta" value={value} onChange={e => e.target.value && onPick(e.target.value)}><option value="">{texto}</option>{sims.length > 0 && <optgroup label="Recetas guardadas">{sims.map(x => <option key={x.id} value={x.id}>{x.data.name}</option>)}</optgroup>}<optgroup label="Cervezas que ya hiciste">{xs.map(r => <option key={r.id} value={'r' + r.id}>{r.nombre}{r.fecha ? ', ' + day(r.fecha) : ''}</option>)}</optgroup></select>
}

function Preparar() {
  const r = useStore(s => s.recipe), id = useStore(s => s.recipeId), saved = useStore(s => s.saved === s.recipe), s = useResult(), stock = useStock(), plan = useMemo(() => planDia(r, s), [r, s]), t = useAhora(30000), total = plan.reduce((a, p) => a + p.dura, 0)
  const need = [...r.grains.map(g => [g.item.id, g.item.name, g.kg, 'kg', 2] as const), ...r.hops.map(h => [h.item.id, h.item.name, h.g, 'g', 0] as const), [r.yeast.item.id, r.yeast.item.name, r.yeast.amount, r.yeast.amount === 1 ? 'sobre' : 'sobres', 0] as const], sum = new Map<string, { n: string; q: number; u: string; d: number }>()
  for (const [k, n, q, u, d] of need) if (q > 0) sum.set(k, { n, u, d, q: (sum.get(k)?.q ?? 0) + q })
  const faltan = [...sum].flatMap(([k, x]) => { const e = stock.get(Number(k.slice(1))), q = x.q - Math.max(0, e?.quedan ?? 0); return e && q > .01 ? [`${fmt(q, x.d)} ${x.u} de ${x.n}`] : [] }), vacia = !r.grains.some(g => g.kg > 0)
  return <><div className="cab"><h1>Día de elaboración</h1><div className="row"><Partir value={saved ? id : ''} texto={saved ? 'Otra receta…' : r.name + ', sin guardar'} onPick={openRecipe} /></div></div>
    <section className="tarjeta ancha salida"><h2>{r.name}</h2><p>Te guío paso a paso, con cronómetros y avisos para cada lúpulo. Apuntas las medidas aquí mismo y, si te desvías, te digo cómo corregirlo.</p>
      <div className="cifras"><Cifra k="Duración" v={dur(total)} sub="aproximada" /><Cifra k="Si empiezas ahora" v={horaDe(t + total * 6e4)} sub="acabarás hacia esta hora" /><Cifra k="Cerveza" v={fmt(r.batchL, 0)} u="L" sub={`${fmt(s.abv)} % de alcohol`} /><Cifra k="Agua" v={fmt(s.water.mash + s.water.sparge, 0)} u="L" sub="entre empaste y lavado" /></div>
      {faltan.length > 0 && <div className="notices"><div className="aviso"><b>Te falta algo en el almacén</b><span>{faltan.join(', ')}.</span></div></div>}
      <div className="row"><button type="button" className="blue grande" disabled={vacia} onClick={() => empezar(r)}>Empezar ahora</button><button type="button" className="ghost" onClick={() => set({ view: 'hacer' })}>Revisar la receta</button></div>{vacia && <p className="note">Esta receta no lleva malta todavía. Añádela o elige otra.</p>}</section>
    <ol className="ruta">{plan.map((p, i) => <li key={p.id} data-paso={STAGES.findIndex(x => x.id === p.stage)}><b>{i + 1}</b><span>{p.t}</span><em>{dur(p.dura)}</em></li>)}</ol></>
}

function Reloj({ j, p }: { j: Jornada; p: PasoDia }) {
  const t = useAhora(250), mio = j.crono?.paso === p.id, q = mio ? quedan(j, t) : p.min! * 6e4, total = mio ? j.crono!.total : p.min! * 6e4, corre = mio && j.crono!.fin !== null && q > 0, fin = mio && q <= 0, otro = j.crono && !mio && quedan(j, t) > 0
  const prox = (p.avisos ?? []).filter(a => a.falta < q / 6e4).sort((a, b) => b.falta - a.falta)[0]
  return <div className={'reloj' + (fin ? ' fin' : '')}><div className="cuenta" role="timer" aria-label={`Quedan ${reloj(q)}`}><b>{reloj(q)}</b><i><i style={{ width: `${100 - q / total * 100}%` }} /></i><span>{fin ? 'Tiempo cumplido' : prox ? <>En <strong>{reloj(q - prox.falta * 6e4)}</strong>: {prox.t.toLowerCase().startsWith('echa') ? prox.t[0].toLowerCase() + prox.t.slice(1) : prox.t}</> : corre ? `Acaba a las ${horaDe(t + q)}` : mio ? 'En pausa' : 'Ponlo en marcha cuando toque'}</span></div>
    <div className="row">{!mio || fin ? <button type="button" className={fin ? 'ghost' : 'blue'} disabled={Boolean(otro)} onClick={() => crono.empezar(p)}>{fin ? 'Repetir' : 'Empezar la cuenta'}</button> : corre ? <button type="button" className="ghost" onClick={crono.pausar}>Pausar</button> : <button type="button" className="blue" onClick={crono.seguir}>Seguir</button>}{mio && <><button type="button" className="ghost" onClick={() => crono.mas(5)}>+5 min</button>{!fin && <button type="button" className="ghost" onClick={() => crono.mas(-5)}>−5 min</button>}</>}</div>
    {otro && <p className="note">Hay otro cronómetro en marcha.</p>}
    {p.avisos && p.avisos.length > 0 && <ul className="toques">{p.avisos.map((a, i) => { const k = `${p.id}:${i}`, hecho = j.hechos.includes(k), toca = !hecho && mio && q / 6e4 <= a.falta; return <li key={i} className={hecho ? 'ya' : toca ? 'toca' : ''}><button type="button" aria-pressed={hecho} onClick={() => cambiar(x => ({ ...x, hechos: hecho ? x.hechos.filter(y => y !== k) : [...x.hechos, k] }))}><span aria-hidden="true">{hecho ? '✓' : ''}</span><b>{a.t}</b><em>{toca ? 'ahora' : a.falta === 0 ? 'al final' : a.falta >= p.min! ? 'al empezar' : `faltando ${a.falta} min`}</em></button></li> })}</ul>}</div>
}
function Medidas({ j, ms }: { j: Jornada; ms: Medida[] }) {
  const put = (k: Medida['k'], v: number | null) => cambiar(q => { const m = { ...q.medidas }; if (v === null) delete m[k]; else m[k] = v; return { ...q, medidas: m } })
  return <div className="medir"><h3>Mide y apunta</h3><div className="grid">{ms.map(m => <label key={m.k}>{m.label}{m.unit && `, ${m.unit}`}<Num value={j.medidas[m.k] ?? null} d={m.d} onChange={v => put(m.k, v)} onClear={() => put(m.k, null)} />{m.prev !== undefined && <small>previsto, {fmt(m.prev, m.d)}</small>}</label>)}</div></div>
}
const Aviso = ({ c, onMas }: { c: Consejo; onMas?: () => void }) => <div className={'consejo ' + c.nivel} role="status"><b>{c.t}</b>{c.opciones.length > 0 && <ul>{c.opciones.map(o => <li key={o}>{o}</li>)}</ul>}{c.masMin && onMas && <button type="button" className="ghost" onClick={onMas}>Sumar {c.masMin} minutos al hervido</button>}</div>

function EnMarcha({ j }: { j: Jornada }) {
  const { s, plan } = usePlan(j), d = useStore(x => x.datos), t = useAhora(15000), [salir, setSalir] = useState(false), [enviando, setEnviando] = useState(false), i = Math.min(j.paso, plan.length - 1), p = plan[i], ultimo = i === plan.length - 1, m = j.medidas
  const resto = plan.slice(i).reduce((a, x, k) => a + (k === 0 && j.crono?.paso === x.id ? quedan(j, t) / 6e4 : x.dura), 0), ir = (n: number, hecho = false) => { cambiar(q => ({ ...q, paso: n, hechos: hecho ? [...new Set([...q.hechos, p.id])] : q.hechos })); scrollTo({ top: 0 }) }
  let consejo: Consejo | null = null
  const densidad = (v?: number, temp?: number) => v && v > 1005 && v < 1200 ? corregir(d, v, temp ?? null) : null
  if (p.id === 'filtrar') { const x = densidad(m.densidad_antes, m.temp_antes); if (x && m.litros_antes) consejo = antesDeHervir(j.receta, s, m.litros_antes, x) }
  if (p.id === 'enfriar') { const x = densidad(m.densidad_caliente, m.temperatura); if (x) consejo = despuesDeHervir(s, m.litros_despues ?? j.receta.batchL, x) }
  const dif = p.id.startsWith('macerar0') && m.temp_macerado ? m.temp_macerado - j.receta.mash.steps[0].temp : 0
  if (Math.abs(dif) >= 1.5) consejo = { nivel: 'aviso', t: dif > 0 ? `Está ${fmt(dif, 0)} °C por encima.` : `Está ${fmt(-dif, 0)} °C por debajo.`, opciones: [dif > 0 ? 'Remueve destapado o añade un chorro de agua fría.' : 'Da un poco de calor sin dejar de remover, o añade agua hirviendo.'], og: 0, litros: 0 }
  else if (p.id === 'macerar0' && m.temp_macerado) consejo = { nivel: 'bien', t: 'Temperatura perfecta. Tapa y pon el cronómetro.', opciones: [], og: 0, litros: 0 }
  const temp = p.medidas?.some(x => /densidad/.test(x.k)) ? m[p.id === 'filtrar' ? 'temp_antes' : 'temperatura'] : undefined, cruda = p.id === 'filtrar' ? m.densidad_antes : m.densidad_caliente, real = p.medidas && densidad(cruda, temp)
  return <><div className="cab"><div><h1>{j.receta.name}</h1><p className="note">Empezaste a las {horaDe(j.inicio)}. Acabarás hacia las {horaDe(t + resto * 6e4)}.</p></div><div className="row">{salir ? <><span className="pregunta">¿Dejarlo sin apuntar nada?</span><button type="button" className="red" onClick={() => void dejar()}>Sí, dejarlo</button><button type="button" className="ghost" onClick={() => setSalir(false)}>No</button></> : <button type="button" className="ghost" onClick={() => setSalir(true)}>Dejarlo</button>}</div></div>
    <div className="dia"><section className="ahora" data-paso={STAGES.findIndex(x => x.id === p.stage)} key={p.id}><small>Paso {i + 1} de {plan.length}</small><h2>{p.t}</h2><p>{p.texto}</p>{p.lista && p.lista.length > 0 && <ul className="lleva">{p.lista.map(x => <li key={x}>{x}</li>)}</ul>}
      {p.min ? <Reloj j={j} p={p} /> : null}
      {p.medidas && <Medidas j={j} ms={p.medidas} />}{real && temp !== undefined && cruda && Math.abs(real - cruda) >= 1 && <p className="note">Corregida por temperatura: {fmt(real, 0)}.</p>}
      {consejo && <Aviso c={consejo} onMas={j.minHervido ? undefined : () => cambiar(q => ({ ...q, minHervido: j.receta.boil.min + consejo!.masMin! }))} />}
      <div className="nextprev"><button type="button" className="ghost" disabled={i === 0} onClick={() => ir(i - 1)}>Atrás</button>{ultimo ? <button type="button" className="blue" disabled={enviando} onClick={() => { setEnviando(true); void terminar(j, s).finally(() => setEnviando(false)) }}>Terminar y apuntarla</button> : <button type="button" className="blue" onClick={() => ir(i + 1, true)}>Hecho. Siguiente: {plan[i + 1].t.replace(/^./, c => c.toLowerCase())}</button>}</div></section>
      <ol className="ruta" aria-label="Todos los pasos">{plan.map((x, k) => { const antes = plan.slice(i, k).reduce((a, y, n) => a + (n === 0 && j.crono?.paso === y.id ? quedan(j, t) / 6e4 : y.dura), 0); return <li key={x.id} data-paso={STAGES.findIndex(q => q.id === x.stage)}><button type="button" aria-current={k === i ? 'step' : undefined} className={j.hechos.includes(x.id) ? 'hecho' : ''} onClick={() => ir(k)}><b>{j.hechos.includes(x.id) ? '✓' : k + 1}</b><span>{x.t}</span><em>{k > i ? horaDe(t + antes * 6e4) : k === i ? 'ahora' : ''}</em></button></li> })}</ol></div></>
}
export default function Hoy() { const j = useStore(s => s.jornada); return <main className="page ancho hoy"><Back to="hacer">Volver a la receta</Back>{j ? <EnMarcha j={j} /> : <Preparar />}</main> }

/** Recordatorio del día en marcha, visible desde cualquier pantalla */
export function Pastilla({ j }: { j: Jornada }) {
  const { plan } = usePlan(j), t = useAhora(), p = plan.find(x => x.id === j.crono?.paso), q = quedan(j, t), toca = p?.avisos?.find((x, i) => q / 6e4 <= x.falta && !j.hechos.includes(`${p.id}:${i}`)), a = plan[Math.min(j.paso, plan.length - 1)]
  return <a className={'pastilla' + (p && (q <= 0 || toca) ? ' fin' : '')} href="#hoy"><span>Elaborando {j.receta.name}</span><b>{p ? (q > 0 ? reloj(q) : 'Tiempo cumplido') : a.t}</b>{toca && <em>{toca.t}</em>}</a>
}
