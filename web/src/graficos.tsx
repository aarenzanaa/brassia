import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AZUCAR, costeDe, ebcToHex, ficha, type Datos, type Elemento, type Existencia, type Ficha, type Receta } from '../../engine/src/index'
import { fmt } from './ui'
const AZUL = '#1b4fb3'
export function useAncho(min = 220) { const ref = useRef<HTMLDivElement>(null), [w, setW] = useState(420); useEffect(() => { const o = new ResizeObserver(e => setW(Math.max(min, Math.floor(e[0].contentRect.width)))); if (ref.current) o.observe(ref.current); return () => o.disconnect() }, [min]); return [ref, w] as const }
/** Marcas redondas para un eje */
export function marcas(lo: number, hi: number, n = 4) { const raw = (hi - lo || 1) / n, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(k => k * p).find(s => s >= raw)!, out: number[] = []; for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-6; v += step) out.push(Math.abs(v) < step / 1e6 ? 0 : v); return { out, step, d: Math.max(0, -Math.floor(Math.log10(step) + 1e-9)) } }

export const Cifra = ({ k, v, u, sub }: { k: string; v: ReactNode; u?: string; sub?: ReactNode }) => <div className="cifra"><span>{k}</span><b>{v}{u && <small> {u}</small>}</b>{sub && <em>{sub}</em>}</div>
export const Tarjeta = ({ t, sub, children, ancho }: { t: string; sub?: ReactNode; children: ReactNode; ancho?: boolean }) => <section className={'tarjeta' + (ancho ? ' ancha' : '')}><h2>{t}</h2>{sub && <p className="note">{sub}</p>}{children}</section>

/** Un vaso con el color real de la cerveza */
export const Vaso = ({ hex }: { hex: string }) => <svg viewBox="0 0 44 64" aria-hidden="true"><path d="M5 12h34l-4 46a4 4 0 0 1-4 3.6H13A4 4 0 0 1 9 58Z" fill={hex} /><path d="M9 16h5l3 40h-4.5Z" fill="#fff" opacity=".28" /><path d="M3 14c-2-6 4-10 8-8 2-5 11-5 13-1 5-3 11-1 11 3 5 0 7 4 5 7-1 2-4 2-5 1-3 3-8 2-9 0-3 3-8 2-10 0-4 3-11 3-13-2Z" fill="#fff" stroke="#d5dbe5" strokeWidth="1.5" /></svg>
/** Columnas con el valor encima */
export function Columnas({ data, d = 0, u, label, h = 190 }: { data: { k: string; v: number | null; tip?: string }[]; d?: number; u: string; label: string; h?: number }) {
  const [ref, w] = useAncho(), [on, setOn] = useState<number | null>(null), max = Math.max(0.0001, ...data.map(x => x.v ?? 0)), slot = w / data.length, bw = Math.min(46, slot * 0.7), B = h - 26, Y = (v: number) => B - v / max * (B - 26)
  return <div className="graf" ref={ref}><svg width={w} height={h} role="img" aria-label={`${label}: ${data.map(x => `${x.k}, ${x.v === null ? 'sin datos' : fmt(x.v, d) + ' ' + u}`).join('; ')}`} onPointerLeave={() => setOn(null)}>
    <line x1={0} x2={w} y1={B} y2={B} className="eje" />
    {data.map((x, i) => { const cx = slot * (i + 0.5), v = x.v ?? 0, y = Y(v), r = Math.min(4, B - y); return <g key={x.k} onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)}><rect x={slot * i} y={0} width={slot} height={h} fill="transparent" />{v > 0 && <path d={`M${cx - bw / 2} ${B}V${y + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${B}Z`} fill={AZUL} opacity={on === null || on === i ? 1 : 0.45} />}{(slot > 30 || on === i || (on === null && v === max)) && <text x={cx} y={y - 7} textAnchor="middle" className="val">{x.v === null ? '–' : fmt(v, d)}</text>}<text x={cx} y={h - 7} textAnchor="middle">{slot > 40 ? x.k : x.k.slice(-2)}</text></g> })}
  </svg>{on !== null && data[on]?.tip && <div className="globo" style={{ left: Math.min(w - 190, Math.max(0, slot * (on + 0.5) - 95)), top: 0 }}><b>{data[on].k}</b><span>{data[on].tip}</span></div>}</div>
}
/** Ranking horizontal */
export const Ranking = ({ rows, d = 0, u = '' }: { rows: { k: string; v: number; on?: () => void }[]; d?: number; u?: string }) => { const max = Math.max(0.0001, ...rows.map(r => r.v)); return <ul className="ranking">{rows.map(r => { const in_ = <><span>{r.k}</span><i><i style={{ width: `${Math.max(1, r.v / max * 100)}%` }} /></i><b>{fmt(r.v, d)}{u && ' ' + u}</b></>; return <li key={r.k}>{r.on ? <button type="button" onClick={r.on}>{in_}</button> : <div>{in_}</div>}</li> })}</ul> }
export interface Punto { id: number; x: number; y: number; hex: string; t: string; s: string }
/** Nube de puntos: cada punto lleva el color real de la cerveza */
export function Nube({ pts, x, y, onPick, h = 280 }: { pts: Punto[]; x: string; y: string; onPick: (id: number) => void; h?: number }) {
  const [ref, w] = useAncho(), [on, setOn] = useState<number | null>(null), X = pts.map(p => p.x), Yy = pts.map(p => p.y), mx = marcas(0, Math.max(...X) * 1.05), my = marcas(Math.max(0, Math.min(...Yy) - 0.6), Math.max(...Yy) + 0.4), x1 = Math.max(mx.out.at(-1)!, Math.max(...X) * 1.04), y0 = Math.min(my.out[0], Math.min(...Yy)) - 0.2, y1 = Math.max(...Yy) + 0.5, L = 36, B = h - 42, px = (v: number) => L + v / x1 * (w - L - 12), py = (v: number) => B - (v - y0) / (y1 - y0) * (B - 14), p = on === null ? null : pts[on]
  const move = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(), a = e.clientX - r.left, b = e.clientY - r.top; let best = -1, q = 900; pts.forEach((z, i) => { const k = (px(z.x) - a) ** 2 + (py(z.y) - b) ** 2; if (k < q) { q = k; best = i } }); setOn(best < 0 ? null : best) }
  return <div className="graf" ref={ref}><svg width={w} height={h} role="img" aria-label={`${y} frente a ${x} de ${pts.length} elaboraciones`} style={{ cursor: p ? 'pointer' : 'default' }} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setOn(null)} onClick={() => p && onPick(p.id)}>
    {my.out.map(v => <g key={v}><line x1={L} x2={w - 12} y1={py(v)} y2={py(v)} className="grid" /><text x={L - 8} y={py(v) + 5} textAnchor="end">{fmt(v, my.d)}</text></g>)}{mx.out.map(v => <text key={v} x={px(v)} y={B + 18} textAnchor="middle">{fmt(v, 0)}</text>)}<text x={w - 12} y={h - 4} textAnchor="end">{x}</text><text x={0} y={11}>{y}</text>
    {pts.map((z, i) => <circle key={z.id} cx={px(z.x)} cy={py(z.y)} r={on === i ? 10 : 7} fill={z.hex} stroke={on === i ? '#101c33' : '#fff'} strokeWidth="2" />)}
  </svg>{p && <div className="globo" style={{ left: Math.min(w - 200, Math.max(0, px(p.x) - 100)), top: Math.max(0, py(p.y) - 78) }}><b>{p.t}</b><span>{p.s}</span></div>}</div>
}
/** Dónde cae un valor dentro del margen de un estilo */
export function Margen({ k, v, r, d, u = '' }: { k: string; v: number; r: [number, number]; d: number; u?: string }) {
  const pad = Math.max((r[1] - r[0]) * 0.6, r[1] * 0.004), lo = Math.min(r[0] - pad, v - pad * 0.3), hi = Math.max(r[1] + pad, v + pad * 0.3), P = (x: number) => (x - lo) / (hi - lo) * 100, ok = v >= r[0] && v <= r[1]
  return <div className="margen"><span>{k}</span><b>{fmt(v, d)}{u}</b><div role="img" aria-label={`${k} ${fmt(v, d)}, margen de ${fmt(r[0], d)} a ${fmt(r[1], d)}`}><i style={{ left: P(r[0]) + '%', width: P(r[1]) - P(r[0]) + '%' }} /><u className={ok ? '' : 'mal'} style={{ left: P(v) + '%' }} /></div><small>{ok ? 'Dentro' : v < r[0] ? 'Por debajo' : 'Por encima'}: de {fmt(r[0], d)} a {fmt(r[1], d)}{u}</small></div>
}

/* ---- Datos para los paneles ---- */
let memo: { d: Datos; v: { r: Receta; f: Ficha }[] } | undefined
export const fichas = (d: Datos) => { if (memo?.d !== d) memo = { d, v: d.recetas.map(r => ({ r, f: ficha(d, r) })).sort((a, b) => (b.r.fecha ?? '').localeCompare(a.r.fecha ?? '') || b.r.id - a.r.id) }; return memo.v }
export const media = (xs: (number | null | undefined)[]) => { const v = xs.filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null }
/** Agrupa por año, también los años sin elaboraciones */
export function porAnyo<T>(xs: T[], fecha: (x: T) => string | null | undefined) { const m = new Map<number, T[]>(); for (const x of xs) { const y = Number(fecha(x)?.slice(0, 4)); if (y > 1990) m.set(y, [...(m.get(y) ?? []), x]) } if (!m.size) return []; const a = Math.min(...m.keys()), b = Math.max(...m.keys()); return Array.from({ length: b - a + 1 }, (_, i) => ({ y: a + i, xs: m.get(a + i) ?? [] })) }
export interface Falta { e: Elemento; q: number; have: number; falta: number; coste: number }
export function necesita(d: Datos, stock: Map<number, Existencia>, id: number): Falta[] { const need = new Map<number, number>(); for (const i of d.ingredientes) if (i.receta === id && i.ingrediente && i.ingrediente !== AZUCAR) need.set(i.ingrediente, (need.get(i.ingrediente) ?? 0) + (i.cantidad ?? 0)); return [...need].flatMap(([k, q]) => { const e = d.elementos.find(x => x.id === k), x = stock.get(k); if (!e || !x || !e.nombre?.trim()) return []; const have = Math.max(0, x.quedan * (e.tipo === 0 ? 1000 : 1)), falta = Math.max(0, q - have); return [{ e, q, have, falta, coste: costeDe(e, x, falta) }] }) }
/** La última versión de cada cerveza y lo que faltaría para repetirla */
export function useRepetibles(d: Datos, stock: Map<number, Existencia>) { return useMemo(() => { const seen = new Set<string>(); return fichas(d).filter(({ r, f }) => { const n = r.nombre?.trim().toLowerCase() ?? ''; if (!n || seen.has(n) || !f.kg) return false; seen.add(n); return true }).map(({ r, f }) => { const xs = necesita(d, stock, r.id), m = xs.filter(x => x.falta > 0); return { r, f, faltan: m, coste: m.reduce((s, x) => s + x.coste, 0) } }).sort((a, b) => a.faltan.length - b.faltan.length || a.coste - b.coste) }, [d, stock]) }
export const tinte = (f: Ficha) => ebcToHex(f.ebc ?? 10)
export const nubeDe = (xs: { r: Receta; f: Ficha }[]): Punto[] => xs.filter(({ r, f }) => f.grado && (r.ibus || f.ibu)).map(({ r, f }) => ({ id: r.id, x: r.ibus || f.ibu, y: f.grado!, hex: tinte(f), t: r.nombre ?? '', s: `${fmt(f.grado!)} % y ${fmt(r.ibus || f.ibu, 0)} IBU, ${r.fecha?.slice(0, 4) ?? ''}` }))
