import { useDeferredValue, useMemo, useState } from 'react'
import { OUTPUTS, scaleRecipe, EQUIPMENT, simulate, styleMatch, SWEEPS, sweep, type OutputKey, type SweepKey } from '../../engine/src/index'
import { edit, say, set, useResult, useStore, useStyles, useTune } from './store'
import { Bars, Chart, fmt, Pick, Slider } from './ui'
const DEFAULT_Y: Record<SweepKey, OutputKey> = { tolva: 'moler', rodillos: 'abv', lote: 'abv', macerado: 'abv', reposo: 'eff', empaste: 'eff', hervido: 'ibu', fermentacion: 'frutal', dias: 'fg', altitud: 'ibu' }
const decimals = (k: SweepKey) => k === 'rodillos' ? 2 : k === 'macerado' || k === 'empaste' || k === 'fermentacion' ? 1 : 0
export default function Predict() {
  const r = useStore(s => s.recipe), slow = useDeferredValue(r), tune = useTune(), s = useResult(), mine = useStore(x => x.equipo), cat = { equipment: [mine, ...EQUIPMENT] }, STYLES = useStyles()
  const [key, setKey] = useState<SweepKey>('tolva'), [out, setOut] = useState<OutputKey>('moler'), [picked, setPicked] = useState<number | null>(null)
  const sw = SWEEPS[key], o = OUTPUTS[out], d = decimals(key), data = useMemo(() => sweep(slow, key, tune, 120), [slow, key, tune])
  const snap = (x: number) => Number(x.toFixed(d)), now = sw.get(r), x = picked ?? now, there = useMemo(() => simulate(sw.set(r, x), tune), [r, x, tune, sw])
  const choose = (k: SweepKey) => { setKey(k); setOut(DEFAULT_Y[k]); setPicked(null) }
  const [eqId, setEq] = useState('piloto200'), target = cat.equipment.find(e => e.id === eqId) ?? cat.equipment[0], [L, setL] = useState(180)
  const litres = Math.min(L, target.fermenterL), scaled = useMemo(() => scaleRecipe(slow, litres, target), [slow, litres, target]), sr = useMemo(() => simulate(scaled), [scaled])
  const styles = STYLES.map(t => [t.name, styleMatch(s, t).score * 100] as [string, number]).sort((a, b) => b[1] - a[1]).slice(0, 6)
  const sizes = [3, 5, 7, 10, 15, 25, 60].map(h => [h, simulate(SWEEPS.tolva.set(r, h), tune).mill] as const), worst = Math.max(...sizes.map(q => q[1].total), 0.1), one = Math.ceil(s.mill.volume / 0.95)
  const warn = there.notices.find(n => n.level === 'peligro' && !s.notices.some(q => q.text === n.text)) ?? there.notices.find(n => n.level === 'aviso' && !s.notices.some(q => q.text === n.text))
  return <main className="predict"><section className="what"><h1>¿Y si cambias esto?</h1>
    <div><div className="choices" role="group" aria-label="Qué cambias">{(Object.keys(SWEEPS) as SweepKey[]).map(k => <button type="button" key={k} aria-pressed={k === key} onClick={() => choose(k)}>{SWEEPS[k].label.replace(', mismos ingredientes', '')}</button>)}</div>
      <div className="plot"><div className="head"><Pick label="Qué miras" value={out} options={(Object.keys(OUTPUTS) as OutputKey[]).map(k => [k, OUTPUTS[k].label] as const)} onChange={setOut} /><p className="reading"><b>{fmt(o.get(there), o.d)} {o.unit}</b><span>con {fmt(x, d)} {sw.unit}. Ahora tienes {fmt(o.get(s), o.d)} {o.unit}</span></p></div>
        <Chart dark h={300} label={`${o.label} según ${sw.label}`} x={sw.unit} xd={d} y={v => fmt(v, o.d)} mark={x} onPick={v => setPicked(snap(v))} series={[{ name: o.label, color: '#ffffff', fill: true, pts: data.map(p => [p.x, o.get(p.s)]) }]} />
        <Slider label={sw.label} value={x} min={data[0].x} max={data.at(-1)!.x} step={10 ** -d} d={d} unit={sw.unit} onChange={v => setPicked(snap(v))} />
        <div className="apply"><button type="button" className="gold" disabled={x === now} onClick={() => { edit(q => sw.set(q, x)); setPicked(null); say(`${sw.label.replace(', mismos ingredientes', '')}: ${fmt(x, d)} ${sw.unit}. Puedes deshacerlo.`) }}>{x === now ? 'Es tu valor actual' : `Usar ${fmt(x, d)} ${sw.unit} en la receta`}</button><p>{warn ? `${warn.text} ${warn.fix}` : 'Arrastra sobre la curva para probar valores.'}</p></div></div></div></section>
    <div className="cols three"><section><h2>Llevarla a otro equipo</h2><Pick label="Equipo de destino" value={eqId} options={cat.equipment.map(e => [e.id, e.name] as const)} onChange={id => { setEq(id); const e = cat.equipment.find(q => q.id === id)!; setL(Math.round(e.fermenterL * 0.75)) }} />
        <Slider label="Litros de cerveza" value={litres} min={Math.round(target.fermenterL * 0.2)} max={target.fermenterL} unit="L" onChange={setL} />
        <table><thead><tr><th>Ingrediente</th><th>{fmt(r.batchL, 0)} L</th><th>{fmt(litres, 0)} L</th></tr></thead><tbody>{r.grains.map((g, i) => <tr key={'g' + i}><td>{g.item.name}</td><td>{fmt(g.kg, 2)} kg</td><td>{fmt(scaled.grains[i].kg, 2)} kg</td></tr>)}{r.hops.map((h, i) => <tr key={'h' + i}><td>{h.item.name}</td><td>{fmt(h.g, 0)} g</td><td>{fmt(scaled.hops[i].g, 0)} g</td></tr>)}<tr><td>{r.yeast.item.name}</td><td>{fmt(r.yeast.amount)} {r.yeast.item.unit}</td><td>{fmt(scaled.yeast.amount)} {r.yeast.item.unit}</td></tr></tbody></table>
        <p>Saldría con {fmt(sr.abv)} % y {fmt(sr.ibu, 0)} IBU. Necesitarás {sr.mill.loads} {sr.mill.loads === 1 ? 'carga' : 'cargas'} de su tolva de {fmt(target.hopperL, 0)} L.</p><button type="button" className="dark" onClick={() => { edit(() => scaled); set({ view: 'elaborar', cam: null }); say(`Receta escalada a ${fmt(litres, 0)} L. Puedes deshacerlo.`) }}>Usar receta escalada</button></section>
      <section><h2>A qué estilo se parece</h2><Bars rows={styles} max={100} d={0} /><p className="note">Porcentaje según densidades, alcohol, amargor y color.</p></section>
      <section><h2>Qué tolva te conviene</h2><div className="bars loads">{sizes.map(([h, m]) => <div key={h}><span>{h} L</span><span className="track"><span style={{ width: m.total / worst * 100 + '%' }} /></span><b>{fmt(m.total)} min</b></div>)}</div><p>{s.mill.loads ? <>Con <b>{one} L</b> entran tus {fmt(s.mill.kg, 2)} kg de una vez. Más grande ya no ahorra tiempo en este lote.</> : 'Añade malta para comparar tolvas.'}</p></section></div></main>
}
