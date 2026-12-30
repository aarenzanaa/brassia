import { lazy, Suspense, useDeferredValue, useMemo, useRef, useState } from 'react'
import { ajustePara, disenar, ebcToHex, gastosFijos, toRecipe, type Datos, type Propuesta } from '../../engine/src/index'
import { enfocar, EscenaAmpliable, Icono, Modos, Prevision, useCambioReceta } from './Elaborar'
import { fichas, tinte } from './graficos'
import { abrirSuelta, get, say, set, useAprendido, useCatalog, useStock, useStore, useStyles } from './store'
import { Back, day, fmt, Mas, Pick, Slider } from './ui'
const Copa = lazy(() => import('./Scene').then(m => ({ default: m.VasoPropuesto })))
const medio = (r: [number, number], d = 0) => Number(((r[0] + r[1]) / 2).toFixed(d))
const FUERZA = [['Suave', 3.5], ['Normal', 5], ['Fuerte', 6.5], ['Muy fuerte', 8.5]] as const, AMARGOR = [['Poco', 15], ['Medio', 30], ['Bastante', 50], ['Mucho', 75]] as const, COLOR = [['Clara', 7], ['Dorada', 14], ['Tostada', 32], ['Negra', 80]] as const
/** Se marca la palabra más cercana al valor, que puede ser intermedio */
function Nivel({ t, v, ops, on, color }: { t: string; v: number; ops: readonly (readonly [string, number])[]; on: (v: number) => void; color?: boolean }) {
  const cerca = [...ops].sort((a, b) => Math.abs(Math.log(a[1] / v)) - Math.abs(Math.log(b[1] / v)))[0][0]
  return <fieldset className="seg"><legend>{t}</legend>{ops.map(([n, x]) => <button type="button" key={n} aria-pressed={n === cerca} onClick={() => on(x)}>{color && <i aria-hidden="true" style={{ background: ebcToHex(x) }} />}{n}</button>)}</fieldset>
}
function Opcion({ o, i, estilo, total, usar, otra, calculando }: {
  o: Propuesta; i: number; estilo: string; total: number; calculando: boolean; usar: () => void; otra: () => void
}) {
  const { recipe: r, result: s } = o
  const filas = [
    ...r.grains.map(g => [g.item.name, `${fmt(g.kg, 2)} kg`]),
    ...r.hops.map(h => [h.item.name, `${fmt(h.g, 0)} g · ${h.min ? h.min + ' min' : 'al final'}`]),
    [r.yeast.item.name, `${r.yeast.amount} ${r.yeast.amount === 1 ? 'sobre' : 'sobres'}`]
  ]
  return <section className="opcion">
    <div className="visual-receta">
      <Prevision r={r} s={s} estilo={estilo} etiqueta={`Propuesta ${i + 1} de ${total}`} />
      <EscenaAmpliable><Suspense fallback={<p className="no3d">Preparando el vaso…</p>}><Copa r={r} s={s} /></Suspense></EscenaAmpliable>
    </div>
    <div className="detalle-opcion">
      {o.faltan.length ? <div className="compra">
        <b>Para comprar</b>
        {o.faltan.map(f => <div key={f.nombre}>{f.nombre} · {fmt(f.cuanto, f.unidad === 'kg' ? 2 : 0)} {f.unidad === 'sobres' && Math.round(f.cuanto) === 1 ? 'sobre' : f.unidad}</div>)}
      </div> : <div className="compra listo">Tienes todos los ingredientes</div>}
      {o.pegas.length > 0 && <div className="notices">{o.pegas.map(p => <div key={p} className="aviso">{p}</div>)}</div>}
      <button type="button" className="gold" disabled={calculando} onClick={usar}>Usar esta receta <Icono nombre="siguiente" /></button>
      {total > 1 && <button type="button" className="enlace" disabled={calculando} onClick={otra}>Ver otra combinación</button>}
      <Mas title="Ver ingredientes"><ul className="receta">{filas.map(([n, c], k) => <li key={k}><span>{n}</span><b>{c}</b></li>)}</ul></Mas>
    </div>
  </section>
}
export default function Disenar() {
  const d = useStore(s => s.datos), equipo = useStore(s => s.equipo), STY = useStyles(), cat = useCatalog(), stock = useStock(), a = useAprendido(), inicial = STY.find(x => x.id === get().recipe.styleId) ?? STY.find(x => /pale ale/i.test(x.name)) ?? STY[0]
  const [p, setP] = useState(() => ({ id: inicial?.id ?? '', abv: medio(inicial?.abv ?? [5, 5], 1), ibu: medio(inicial?.ibu ?? [30, 30]), ebc: medio(inicial?.ebc ?? [12, 12]), litros: Math.round(get().recipe.batchL) || 20, solo: false })), slow = useDeferredValue(p), put = (x: Partial<typeof p>) => { elegir(0); setP(q => ({ ...q, ...x })) }, style = STY.find(x => x.id === p.id), base = useMemo(() => toRecipe(d, { id: -1, nombre: '', litros_despues: 20 } as Datos['recetas'][number], equipo), [d, equipo])
  const [indice, elegir] = useState(0), { cambiar, aviso } = useCambioReceta()
  const resultados = useRef<HTMLDivElement>(null), pedido = useRef<HTMLElement>(null)
  const { ops, forzado } = useMemo(() => { const st = STY.find(x => x.id === slow.id); if (!st) return { ops: [], forzado: false }; const hay = (id: string) => Math.max(0, stock.get(Number(id.slice(1)))?.quedan ?? 0), fijos = gastosFijos(d), ver = (soloTengo: boolean) => disenar({ style: st, abv: slow.abv, ibu: slow.ibu, ebc: slow.ebc, litros: slow.litros, soloTengo }, { ...cat, hay }, base, y => ({ ...ajustePara(a, y), fijos })), o = ver(slow.solo); return slow.solo && !o.length ? { ops: ver(false), forzado: true } : { ops: o, forzado: false } }, [slow, STY, cat, stock, base, a, d])
  const parecida = useMemo(() => fichas(d).filter(x => x.f.grado && x.f.ebc).map(x => ({ ...x, q: Math.abs(x.f.grado! - slow.abv) / 1.2 + Math.abs((x.r.ibus || x.f.ibu) - slow.ibu) / 12 + Math.abs(Math.log(x.f.ebc! / Math.max(2, slow.ebc))) * 1.5 })).sort((x, y) => x.q - y.q)[0], [d, slow])
  if (!STY.length || !style) return <main className="page"><h1>¿Cómo la quieres?</h1><p>Hacen falta estilos e ingredientes en la base. <a href="#inicio">Empieza por aquí</a>.</p></main>
  const i = Math.min(indice, ops.length - 1), opcion = ops[i]
  const usar = () => cambiar(() => {
    abrirSuelta(opcion.recipe)
    set({ view: 'hacer' })
    say('Receta lista. Cámbiala a tu gusto.')
  })
  return <main className="page ancho sugerencias">
    {aviso}
    <div className="cabecera-receta"><Back to="elegir">Elaborar</Back><Modos aMedida /></div>
    <div className="amedida">
      <section className="pedido" ref={pedido} tabIndex={-1}>
        <h1>¿Cómo la quieres?</h1>
        <Pick label="Estilo" value={p.id} options={[...STY].sort((x, y) => x.name.localeCompare(y.name)).map(x => [x.id, x.name] as const)} onChange={id => { const s = STY.find(x => x.id === id)!; put({ id, abv: medio(s.abv, 1), ibu: medio(s.ibu), ebc: Math.max(4, medio(s.ebc)) }) }} />
        <Nivel t="Fuerza" v={p.abv} ops={FUERZA} on={abv => put({ abv })} /><Nivel t="Amargor" v={p.ibu} ops={AMARGOR} on={ibu => put({ ibu })} /><Nivel t="Color" v={p.ebc} ops={COLOR} color on={ebc => put({ ebc })} /><Slider botones label="Litros" value={p.litros} min={5} max={Math.max(28, Math.round(equipo.fermenterL * 0.9))} unit="L" onChange={litros => put({ litros })} />
        <label className="check"><input type="checkbox" checked={p.solo} onChange={e => put({ solo: e.target.checked })} />Solo con lo que tengo en el almacén</label><Mas title="Afinar con números"><Slider botones label="Alcohol" value={p.abv} min={2} max={12} step={0.1} d={1} unit="%" onChange={abv => put({ abv })} /><Slider botones label="Amargor" value={p.ibu} min={5} max={100} unit="IBU" onChange={ibu => put({ ibu })} /><Slider botones label="Color" value={p.ebc} min={4} max={120} unit="EBC" onChange={ebc => put({ ebc })} /></Mas>
        <div className="ir-propuesta">
          <b aria-live="polite">{!opcion ? 'Sin resultados' : forzado ? 'Faltan ingredientes' : `${fmt(opcion.result.abv)} % · ${fmt(opcion.result.ibu, 0)} IBU`}</b>
          <button type="button" className="gold" onClick={() => enfocar(resultados.current)}>{opcion ? 'Ver propuesta' : 'Ver detalles'} <Icono nombre="siguiente" /></button>
        </div>
      </section>
      <div className="opciones" ref={resultados} tabIndex={-1} aria-busy={p !== slow}>
        {forzado && <div className="notices"><div className="aviso"><b>Con lo que tienes no llega</b><span>Estas opciones necesitan alguna compra.</span></div></div>}
        {opcion ? <Opcion calculando={p !== slow} o={opcion} i={i} estilo={STY.find(x => x.id === slow.id)?.name ?? style.name} total={ops.length} usar={usar} otra={() => elegir((i + 1) % ops.length)} /> :
          <p className="tip">No encuentro ninguna combinación. Prueba con otro estilo o añade ingredientes al almacén.</p>}
        <button type="button" className="enlace ver-prevision" onClick={() => enfocar(pedido.current)}>Volver a los ajustes</button>
        {parecida && parecida.q < 2 && <section className="tarjeta"><h2>Ya hiciste algo parecido</h2><ul className="filas"><li><button type="button" onClick={() => set({ brew: parecida.r.id, view: 'cervezas' })}><i style={{ background: tinte(parecida.f) }} /><b>{parecida.r.nombre}</b><span>{fmt(parecida.f.grado!)} % y {fmt(parecida.r.ibus || parecida.f.ibu, 0)} IBU{parecida.r.fecha ? `, ${day(parecida.r.fecha)}` : ''}</span></button></li></ul></section>}</div></div></main>
}
