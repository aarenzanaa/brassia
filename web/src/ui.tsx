import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { marcas } from './graficos'
export const fmt = (x: number, d = 1) => Number.isFinite(x) ? x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: Math.abs(x) >= 10000 }).replace('-', '−') : '–'
export const sg = (x: number) => fmt(x, 3)
export const dur = (min: number) => min < 60 ? `${Math.round(min)} min` : `${Math.floor(Math.round(min) / 60)} h${Math.round(min) % 60 ? ` ${Math.round(min) % 60} min` : ''}`
export const day = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) }

/** Campo numérico que admite coma decimal y solo aplica valores válidos. */
export function Num({ value, d = 1, min = 0, max = 1e6, onChange, onClear, label, id }: { value: number | null | undefined; d?: number; min?: number; max?: number; onChange: (v: number) => void; onClear?: () => void; label?: string; id?: string }) {
  const show = value === null || value === undefined ? '' : fmt(value, d), [text, setText] = useState(show), busy = useRef(false)
  useEffect(() => { if (!busy.current) setText(show) }, [show])
  const read = (t: string) => { const v = Number(t.trim().replace('−', '-').replace(',', '.')); return t.trim() && Number.isFinite(v) && v >= min && v <= max ? v : null }
  return <input id={id} className="num" type="text" inputMode="decimal" aria-label={label} aria-invalid={busy.current && text !== '' && read(text) === null} value={text}
    onFocus={e => { busy.current = true; e.target.select() }} onBlur={() => { busy.current = false; setText(show) }}
    onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }}
    onChange={e => { setText(e.target.value); const v = read(e.target.value); if (v !== null) onChange(v); else if (onClear && !e.target.value.trim()) onClear() }} />
}
export function Slider({ label, value, min, max, step = 1, unit = '', d = 0, onChange, hint, botones = false }: { botones?: boolean; label: string; value: number; min: number; max: number; step?: number; unit?: string; d?: number; onChange: (v: number) => void; hint?: string }) {
  const id = useId(), top = Math.max(max, value), low = Math.min(min, value)
  const [aviso, avisar] = useState('')
  useEffect(() => avisar(''), [value, label])
  const variar = (signo: number) => onChange(Math.min(top, Math.max(low, Number((value + signo * step).toFixed(d)))))
  return <div className="slider"><div>
    <label htmlFor={id}>{label}</label>
    <span className="val" onBlur={e => {
      if (botones && e.target instanceof HTMLInputElement) {
        const t = e.target.value.trim().replace(',', '.'), n = Number(t)
        avisar(!t || !Number.isFinite(n) || n < min || n > top
          ? `Escribe un valor entre ${fmt(min, d)} y ${fmt(top, d)} ${unit}. Se mantiene ${fmt(value, d)} ${unit}.`
          : '')
      }
    }}>
      {botones && <button type="button" className="ghost" aria-label={'Reducir ' + label} disabled={value <= low} onClick={() => variar(-1)}>−</button>}
      <Num value={value} d={d} min={min} max={botones ? top : max * 20} onChange={onChange} label={label + ', valor exacto'} />
      {unit && <i>{unit}</i>}
      {botones && <button type="button" className="ghost" aria-label={'Aumentar ' + label} disabled={value >= top} onClick={() => variar(1)}>+</button>}
    </span>
  </div>
    <input id={id} type="range" min={low} max={top} step={step} value={value} style={{ '--k': `${(value - low) / (top - low || 1) * 100}%` } as React.CSSProperties} onChange={e => onChange(Number(e.target.value))} />{aviso && <small role="alert" className="lack">{aviso}</small>}{hint && <small>{hint}</small>}</div>
}
export function Pick<T extends string>({ label, value, options, onChange, bare }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; bare?: boolean }) {
  const id = useId()
  return <div className="pick">{!bare && <label htmlFor={id}>{label}</label>}<select id={id} aria-label={bare ? label : undefined} value={value} onChange={e => onChange(e.target.value as T)}>{options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></div>
}
export const Bars = ({ rows, max = 10, d = 1, color }: { rows: [string, number][]; max?: number; d?: number; color?: string }) =>
  <div className="bars">{rows.map(([n, v]) => <div key={n}><span>{n}</span><span className="track"><span style={{ width: `${Math.min(100, v / max * 100)}%`, background: color }} /></span><b>{fmt(v, d)}</b></div>)}</div>

export interface Series { name: string; color: string; pts: [number, number][]; fill?: boolean; /** puntos sueltos en vez de línea */ dots?: boolean; dash?: boolean }
export function Chart({ series, x, y, yd = 0, xd = 0, cursor, mark, onPick, h = 210, y0, y1, dark, label }: { series: Series[]; x: string; y: (v: number) => string; yd?: number; xd?: number; cursor?: number | null; mark?: number; onPick?: (x: number) => void; h?: number; y0?: number; y1?: number; dark?: boolean; label: string }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(560), [hover, setHover] = useState<number | null>(null)
  useEffect(() => { const o = new ResizeObserver(es => setW(Math.max(240, es[0].contentRect.width))); if (box.current) o.observe(box.current); return () => o.disconnect() }, [])
  const all = series.flatMap(s => s.pts), xs = all.map(p => p[0]), ys = all.map(p => p[1])
  const x0 = Math.min(...xs), x1 = Math.max(...xs), spread = Math.max(...ys) - Math.min(...ys) || Math.abs(ys[0]) || 1
  const lo = y0 ?? Math.min(...ys) - spread * 0.1, hi = Math.max(y1 ?? -Infinity, Math.max(...ys) + (y1 === undefined ? spread * 0.12 : 0))
  const L = 54, B = h - 28, X = (v: number) => L + (v - x0) / (x1 - x0 || 1) * (w - L - 12), Y = (v: number) => B - (v - lo) / (hi - lo || 1) * (B - 14)
  const near = (s: Series, v: number) => s.pts.reduce((a, b) => Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a)
  const at = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); return Math.min(x1, Math.max(x0, x0 + (e.clientX - r.left - L) / (w - L - 12) * (x1 - x0))) }
  const line = (s: Series) => 'M' + s.pts.map(p => `${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('L')
  const c = hover ?? mark ?? cursor ?? null
  return <div ref={box} className={'chart' + (dark ? ' dark' : '')}>
    <svg width={w} height={h} role="img" aria-label={label} style={{ touchAction: onPick ? 'none' : 'pan-y', cursor: onPick ? 'ew-resize' : 'crosshair' }}
      onPointerDown={e => { if (onPick) { e.currentTarget.setPointerCapture(e.pointerId); onPick(at(e)) } }} onPointerMove={e => { const v = at(e); setHover(v); if (onPick && e.buttons) onPick(v) }} onPointerLeave={() => setHover(null)}>
      {marcas(lo, hi, h < 170 ? 2 : 3).out.map((v, i) => <g key={i}><line x1={L} x2={w - 12} y1={Y(v)} y2={Y(v)} className="grid" /><text x={L - 8} y={Y(v) + 5} textAnchor="end">{y(v)}</text></g>)}
      {series.map(s => <g key={s.name}>{s.fill && <path d={`${line(s)}L${X(x1)} ${B}L${X(x0)} ${B}Z`} fill={s.color} opacity=".2" />}{s.dots ? s.pts.map((p, i) => <circle key={i} cx={X(p[0])} cy={Y(p[1])} r="6" fill={s.color} stroke="#0e2148" strokeWidth="2" />) : <path d={line(s)} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" strokeDasharray={s.dash ? '6 6' : undefined} />}</g>)}
      <text x={L} y={h - 6}>{fmt(x0, xd)}</text><text x={w - 12} y={h - 6} textAnchor="end">{fmt(x1, xd)} {x}</text>
      {c !== null && <g><line x1={X(c)} x2={X(c)} y1="10" y2={B} className="cursor" />{series.map(s => { const p = near(s, c); return <circle key={s.name} cx={X(p[0])} cy={Y(p[1])} r="6" fill={s.color} className="dot" /> })}</g>}
    </svg>
    <div className="legend">{series.map(s => <span key={s.name}><i style={{ background: s.color }} />{s.name}{c !== null && <b> {y(near(s, c)[1])}</b>}</span>)}{c !== null && <span>en {fmt(c, xd)} {x}</span>}</div>
  </div>
}
export const Fact = ({ k, v }: { k: string; v: ReactNode }) => <div className="fact"><dt>{k}</dt><dd>{v}</dd></div>

/** Lo menos habitual queda plegado */
export const Mas = ({ title = 'Más ajustes', children, open }: { title?: string; children: ReactNode; open?: boolean }) => <details className="mas" open={open}><summary>{title}</summary><div>{children}</div></details>
export const Back = ({ to, children }: { to: string; children: ReactNode }) => <a className="back" href={'#' + to}><span aria-hidden="true">‹</span> {children}</a>
export const palabraAlcohol = (x: number) => x < 1 ? 'casi sin alcohol' : x < 4 ? 'ligera' : x < 5.5 ? 'normal' : x < 7 ? 'fuerte' : 'muy fuerte'
export const palabraAmargor = (x: number) => x < 15 ? 'nada amarga' : x < 30 ? 'poco amarga' : x < 50 ? 'amarga' : x < 80 ? 'muy amarga' : 'amarguísima'
export const palabraColor = (e: number) => e < 6 ? 'pajiza' : e < 10 ? 'dorada clara' : e < 16 ? 'dorada' : e < 26 ? 'ámbar' : e < 40 ? 'cobriza' : e < 60 ? 'marrón' : 'negra'
