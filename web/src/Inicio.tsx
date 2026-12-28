import { ebcToHex, ficha } from '../../engine/src/index'
import { get, nueva, openRecipe, set, useStock, useStore } from './store'
import { day, fmt } from './ui'
export default function Inicio() {
  const d = useStore(s => s.datos), sims = useStore(s => s.simulaciones), stock = useStock(), rs = [...d.recetas].sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? '')), last = rs[0]
  const falta = rs.slice(0, 3).filter(r => { const f = ficha(d, r); return !f.di || !f.df || !f.embotellado }), litros = rs.reduce((s, r) => s + ficha(d, r).embotellado, 0)
  const malta = d.elementos.filter(e => e.tipo === 0 && e.id !== 28).reduce((s, e) => s + Math.max(0, stock.get(e.id)?.quedan ?? 0), 0), lup = d.elementos.filter(e => e.tipo === 1).reduce((s, e) => s + Math.max(0, stock.get(e.id)?.quedan ?? 0), 0), lev = d.elementos.filter(e => e.tipo === 2).reduce((s, e) => s + Math.max(0, stock.get(e.id)?.quedan ?? 0), 0)
  const abrir = (id: string) => { openRecipe(id); set({ view: 'hacer' }) }
  return <main className="home"><h1>¿Qué quieres hacer?</h1>
    {falta.length > 0 && <div className="todo">{falta.map(r => <button type="button" key={r.id} onClick={() => set({ brew: r.id, view: 'cervezas' })}><b>Termina de apuntar «{r.nombre}»</b><span>Faltan medidas o botellas de la elaboración del {r.fecha ? day(r.fecha) : 'último día'}.</span></button>)}</div>}
    <div className="big3"><section className="go"><h2>Hacer cerveza</h2><p>Prepara la receta paso a paso y mira cómo va a salir antes de gastar un grano.</p>
        {last && <button type="button" className="gold" onClick={() => abrir('r' + last.id)}>Partir de la última: {last.nombre}</button>}<button type="button" className="line" onClick={() => { nueva(); set({ view: 'hacer' }) }}>Empezar una nueva</button>
        <label>O partir de otra<select value="" onChange={e => e.target.value && abrir(e.target.value)}><option value="">Elige una cerveza</option>{sims.length > 0 && <optgroup label="Recetas guardadas">{sims.map(x => <option key={x.id} value={x.id}>{x.data.name}</option>)}</optgroup>}<optgroup label="Cervezas que ya hiciste">{rs.map(r => <option key={r.id} value={'r' + r.id}>{r.nombre}{r.fecha ? ', ' + day(r.fecha) : ''}</option>)}</optgroup></select></label></section>
      <section><h2>Mis cervezas</h2><p>{rs.length} elaboraciones y {fmt(litros, 0)} litros embotellados.</p><ul>{rs.slice(0, 4).map(r => { const f = ficha(d, r); return <li key={r.id}><button type="button" onClick={() => set({ brew: r.id, view: 'cervezas' })}><i style={{ background: ebcToHex(f.ebc ?? 10) }} /><b>{r.nombre}</b><span>{r.fecha ? day(r.fecha) : ''}</span></button></li> })}</ul><a className="link" href="#cervezas" onClick={() => set({ brew: null })}>Ver todas</a></section>
      <section><h2>Almacén</h2><p>Lo que te queda ahora mismo.</p><dl><div><dd>{fmt(malta, 1)} kg</dd><dt>de malta</dt></div><div><dd>{fmt(lup, 0)} g</dd><dt>de lúpulo</dt></div><div><dd>{fmt(lev, 0)}</dd><dt>{Math.round(lev) === 1 ? 'sobre de levadura' : 'sobres de levadura'}</dt></div></dl><a className="link" href="#almacen">Ver el almacén</a></section></div>
    {get().datos.recetas.length === 0 && <p>Aún no hay datos. <a href="#copias">Importa tu base de Brau meister</a>.</p>}</main>
}
