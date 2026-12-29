import { useEffect, useMemo, useState } from 'react'
import { corregir, planDia, simulate, type PasoDia, type Recipe } from '../../engine/src/index'
import { registrar } from './registrar'
import { api, get, intentar, say, set, useStore, useTune, type Jornada } from './store'
import { fmt } from './ui'

/* El día en marcha vive en el servidor y, por si falla la wifi, también en este aparato */
const KEY = 'jornada'
let espera = 0, pendiente = false
const local = (j: Jornada | null, falta = false) => { try { if (j) localStorage.setItem(KEY, JSON.stringify(j)); else localStorage.removeItem(KEY); if (j && falta) localStorage.setItem(KEY + '-pendiente', '1'); else localStorage.removeItem(KEY + '-pendiente') } catch { /* sin almacén local */ } }
async function subir() { const j = get().jornada; if (!j) return; try { const r = await api<{ jornada: Jornada | null }>('jornada', 'PUT', j); const k = get().jornada; if (k && k.mod > j.mod) return; pendiente = false; const v = r.jornada && k && r.jornada.mod > k.mod ? r.jornada : k; if (v !== k) set({ jornada: v }); local(v) } catch { pendiente = true } }
export function cambiar(fn: (j: Jornada) => Jornada) { const j = get().jornada; if (!j) return; const k = { ...fn(j), mod: Math.max(Date.now(), j.mod + 1) }; set({ jornada: k }); local(k, true); pendiente = true; clearTimeout(espera); espera = window.setTimeout(() => void subir(), 350) }
export function empezar(r: Recipe) { prepararSonido(); const t = Date.now(), j: Jornada = { receta: r, inicio: t, mod: t, paso: 0, hechos: [], medidas: {}, avisados: [], crono: null, hervido: null, minHervido: null }; pendiente = true; set({ jornada: j, view: 'hoy' }); local(j, true); scrollTo(0, 0); void subir() }
export async function dejar() { clearTimeout(espera); pendiente = false; local(null); set({ jornada: null }); await intentar(() => api('jornada', 'DELETE')) }
async function bajar() { if (pendiente) return subir(); try { const { jornada: s } = await api<{ jornada: Jornada | null }>('jornada'), j = get().jornada; if (pendiente) return; if (!s) { if (j) { set({ jornada: null }); local(null) } } else if (!j || s.mod > j.mod) { set({ jornada: s }); local(s) } } catch { /* se reintenta */ } }

export const minuto = (ms: number) => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes() }
export const horaDe = (ms: number) => new Date(ms).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
export const reloj = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${h ? h + ':' + String(m).padStart(2, '0') : m}:${String(s % 60).padStart(2, '0')}` }
export const quedan = (j: Jornada, ahora: number) => j.crono ? j.crono.fin === null ? j.crono.queda : Math.max(0, j.crono.fin - ahora) : 0
export function useAhora(ms = 1000) { const [t, setT] = useState(Date.now); useEffect(() => { const i = setInterval(() => setT(Date.now()), ms), v = () => setT(Date.now()); document.addEventListener('visibilitychange', v); return () => { clearInterval(i); document.removeEventListener('visibilitychange', v) } }, [ms]); return t }
export function usePlan(j: Jornada) { const tune = useTune(j.receta), s = useMemo(() => simulate(j.receta, tune), [j.receta, tune]), plan = useMemo(() => planDia(j.receta, s).map(p => p.id === 'hervir' && j.minHervido ? { ...p, min: j.minHervido, t: `Hierve ${fmt(j.minHervido, 0)} minutos`, dura: j.minHervido } : p), [j.receta, j.minHervido, s]); return { s, plan } }

/* ---- Cronómetro ---- */
export const crono = {
  empezar: (p: PasoDia) => { prepararSonido(); cambiar(j => ({ ...j, crono: { paso: p.id, fin: Date.now() + p.min! * 6e4, queda: p.min! * 6e4, total: p.min! * 6e4 }, avisados: j.avisados.filter(a => !a.startsWith(p.id + ':')), hechos: j.hechos.filter(a => !a.startsWith(p.id + ':')), ...(p.id === 'hervir' ? { hervido: Date.now(), minHervido: p.min! } : {}) })) },
  pausar: () => cambiar(j => j.crono?.fin ? { ...j, crono: { ...j.crono, queda: Math.max(0, j.crono.fin - Date.now()), fin: null } } : j),
  seguir: () => { prepararSonido(); cambiar(j => j.crono ? { ...j, crono: { ...j.crono, fin: Date.now() + j.crono.queda } } : j) },
  mas: (min: number) => cambiar(j => { const c = j.crono; if (!c) return j; const d = min * 6e4; return { ...j, crono: { ...c, total: Math.max(6e4, c.total + d), queda: Math.max(0, c.queda + d), fin: c.fin === null ? null : Math.max(Date.now(), Math.max(c.fin, d > 0 ? Date.now() : 0) + d) }, ...(c.paso === 'hervir' && j.minHervido ? { minHervido: Math.max(1, j.minHervido + min) } : {}), avisados: d > 0 ? j.avisados.filter(a => a !== c.paso + ':fin') : j.avisados } })
}

/* ---- Avisos: sonido, vibración y pantalla encendida ---- */
let audio: AudioContext | null = null
export function prepararSonido() { try { audio ??= new AudioContext(); void audio.resume(); if ('Notification' in window && Notification.permission === 'default' && isSecureContext) void Notification.requestPermission() } catch { /* sin sonido */ } }
function pitar(veces: number) { try { if (audio) for (let i = 0; i < veces; i++) for (const [f, k] of [[880, 0], [1175, .16]] as const) { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .6 + k; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .32); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .35) } navigator.vibrate?.(Array.from({ length: veces }, () => [250, 150]).flat()) } catch { /* sin sonido */ } }
function avisar(t: string, nombre: string, veces: number) { pitar(veces); say(t, true); try { if (document.hidden && 'Notification' in window && Notification.permission === 'granted') new Notification(nombre, { body: t, tag: 'jornada' }) } catch { /* sin notificación */ } }
/** Vigila el cronómetro desde cualquier pantalla */
export function useVigia() {
  const j = useStore(s => s.jornada)
  useEffect(() => { let g: Jornada | null = null; try { g = JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { /* nada */ } const s = get().jornada, falta = localStorage.getItem(KEY + '-pendiente') === '1'; if (g && falta && (!s || g.mod > s.mod)) { pendiente = true; set({ jornada: g }); void subir() } else local(s); const i = setInterval(() => { if (!document.hidden && (get().jornada || get().view === 'hoy')) void bajar() }, 5000); return () => clearInterval(i) }, [])
  const hay = Boolean(j)
  useEffect(() => { if (!hay) return; let lock: { release(): Promise<void> } | null = null, fuera = false; const pide = async () => { try { if (!document.hidden) { const l = await (navigator as unknown as { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen'); if (fuera) void l?.release(); else lock = l ?? null } } catch { /* el navegador no deja */ } }; void pide(); document.addEventListener('visibilitychange', pide); return () => { fuera = true; document.removeEventListener('visibilitychange', pide); void lock?.release() } }, [hay])
}
export function Vigia({ j }: { j: Jornada }) {
  const { plan } = usePlan(j), t = useAhora(500), p = plan.find(x => x.id === j.crono?.paso)
  useEffect(() => {
    if (!p || !j.crono?.fin) return
    const min = quedan(j, t) / 6e4, toca = (p.avisos ?? []).map((a, i) => ({ ...a, k: `${p.id}:${i}` })).filter(a => min <= a.falta && !j.avisados.includes(a.k)), fin = min <= 0 && !j.avisados.includes(p.id + ':fin')
    if (!toca.length && !fin) return
    cambiar(q => ({ ...q, avisados: [...new Set([...q.avisados, ...toca.map(a => a.k), ...(fin ? [p.id + ':fin'] : [])])] }))
    // si se abre tarde, solo se avisa de lo último y del final
    if (fin) avisar(`${p.t}: tiempo cumplido`, j.receta.name, 4); else avisar(toca.at(-1)!.t, j.receta.name, 3)
  }, [t, p, j])
  return null
}

/** Pasa el día terminado al cuaderno, con lo que se midió y las horas de verdad */
export async function terminar(j: Jornada, s: ReturnType<typeof simulate>) {
  const m = j.medidas, d = get().datos, dia = new Date(j.inicio), fecha = [dia.getFullYear(), String(dia.getMonth() + 1).padStart(2, '0'), String(dia.getDate()).padStart(2, '0')].join('-')
  const antes = m.densidad_antes ? corregir(d, m.densidad_antes, m.temp_antes ?? null) : null
  const o = await registrar(j.receta, s, { fecha, hervido: j.hervido ? minuto(j.hervido) : undefined, minHervido: j.minHervido ?? undefined, receta: { ...(m.litros_antes ? { litros_antes: m.litros_antes } : {}), ...(antes ? { densidad_antes: Math.round(antes) } : {}), ...(m.litros_despues ? { litros_despues: m.litros_despues } : {}), ...(m.densidad_caliente ? { densidad_caliente: m.densidad_caliente, temperatura: m.temperatura ?? 20 } : {}) } })
  if (o) { await dejar(); say('Apuntada. Ahora toca seguir la fermentación.') }
}
