import { useFrame, useThree } from '@react-three/fiber'
import { memo, use, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { CAPACIDAD, servida, vasoVacio, type EstadoVaso, type Tirada, type Vaso } from '../../../engine/src/index'
import { ligero } from './calidad'
import { G, useGeo, Z } from './Equipos'
import { Copa } from './Copa'
import { CANO } from './vaso'
import { torno } from './formas'
import { foto, Fundir, Lienzo, still } from './Lienzo'
import { mats } from './materiales'
import { PASO, Taberna, type Mov } from './Taberna'
import { cargarGrifo } from './texturas'

type Estado = React.MutableRefObject<EstadoVaso>


/** Medalla esmaltada con el nombre, dibujada en alta y con el relieve de las letras */
function useMedalla(nombre: string, abv: number | null, hex: string, enCurso = false) {
  const [fuente, setFuente] = useState(false); useEffect(() => { let v = true; Promise.all(['800 90px "IBM Plex Sans Variable"', '600 50px "IBM Plex Sans Variable"'].map(f => document.fonts.load(f, nombre + '0123456789,%'))).catch(() => {}).then(() => { if (v) setFuente(true) }); return () => { v = false } }, [nombre])
  const t = useMemo(() => {
    const S = ligero ? 512 : 768, K = S / 1024, pintar = (relieve: boolean) => {
      const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d')!; x.scale(K, K); x.translate(512, 512); const aro = (r: number, w: number, col: string) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke() }
      if (relieve) { x.fillStyle = '#555'; x.fillRect(-512, -512, 1024, 1024) } else { const g = x.createRadialGradient(-120, -160, 40, 0, 0, 520); g.addColorStop(0, '#fffdf6'); g.addColorStop(1, '#efe3c8'); x.fillStyle = g; x.fillRect(-512, -512, 1024, 1024) }
      aro(462, 100, relieve ? '#777' : '#173a86'); aro(404, 12, relieve ? '#eee' : '#d8a93f'); aro(506, 14, relieve ? '#eee' : '#d8a93f')
      x.fillStyle = relieve ? '#ddd' : '#e9c870'; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832; x.beginPath(); x.arc(Math.cos(a) * 460, Math.sin(a) * 460, i % 5 ? 7 : 14, 0, 7); x.fill() }
      // gota con el color real de la cerveza
      x.fillStyle = relieve ? '#bbb' : hex; x.beginPath(); x.moveTo(0, -352); x.bezierCurveTo(52, -285, 58, -262, 58, -240); x.arc(0, -240, 58, 0, Math.PI); x.bezierCurveTo(-58, -262, -52, -285, 0, -352); x.fill()
      x.fillStyle = relieve ? '#fff' : '#14254d'; x.textAlign = 'center'; x.textBaseline = 'middle'
      const w = nombre.trim().split(/\s+/); let mejor = { s: 0, l: [nombre] }
      for (let n = 1; n <= Math.min(4, w.length); n++) { const l: string[] = Array(n).fill(''), total = w.join(' ').length / n; let i = 0; for (const p of w) { if (i < n - 1 && l[i] && l[i].length + p.length / 2 > total) i++; l[i] = (l[i] + ' ' + p).trim() } const ls = l.filter(Boolean)
        for (let s = 230; s > mejor.s; s -= 4) { x.font = `800 ${s}px "IBM Plex Sans Variable", system-ui, sans-serif`; const ok = ls.every((q, j) => { const y = 30 + (j - (ls.length - 1) / 2) * s * 0.98, far = Math.max(Math.abs(y - s * 0.38), Math.abs(y + s * 0.38)); return y - s * 0.4 > -165 && y + s * 0.4 < 232 && far < 380 && x.measureText(q).width / 2 < Math.sqrt(380 ** 2 - far ** 2) }); if (ok) { mejor = { s, l: ls }; break } } }
      const s = mejor.s || 60; x.font = `800 ${s}px "IBM Plex Sans Variable", system-ui, sans-serif`; mejor.l.forEach((q, j) => x.fillText(q, 0, 30 + (j - (mejor.l.length - 1) / 2) * s * 0.98, 700))
      x.font = '700 74px "IBM Plex Sans Variable", system-ui, sans-serif'; x.fillStyle = relieve ? '#ddd' : '#173a86'; if (enCurso) { x.font = '700 58px "IBM Plex Sans Variable", system-ui, sans-serif'; x.fillText('en preparación', 0, 298) } else if (abv !== null) x.fillText(`${abv.toLocaleString('es-ES', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} % vol.`, 0, 300)
      const r = new THREE.CanvasTexture(c); r.anisotropy = 8; if (!relieve) r.colorSpace = THREE.SRGBColorSpace; return r
    }; return [pintar(false), pintar(true)] as const
  }, [nombre, abv, hex, fuente, enCurso]); useEffect(() => () => t.forEach(x => x.dispose()), [t]); return t
}
export interface Canilla { id: number | null; nombre: string; abv: number | null; hex: string }
const CERRADO: Estado = { current: vasoVacio() }
/** Un grifo de la barra: caña de acero, tirador esmaltado, medalla con su nombre y bandeja */
const Grifo = memo(function Grifo({ c, estado, onElegir }: { c: Canilla; estado: Estado; onElegir?: () => void }) {
  const M = mats(), man = useRef<THREE.Group>(null), [cara, relieve] = useMedalla(c.nombre, c.abv, c.hex, c.id === null)
  const g = useGeo(() => ({
    vast: torno([[0.12, 0], [0.155, 0.004], [0.16, 0.03], [0.10, 0.05], [0.075, 0.07], [0.064, 0.12], [0.064, 0.32], [0.088, 0.34], [0.088, 0.44]], 48, false),
    cuerpo: torno([[0.066, 0], [0.080, 0.004], [0.084, 0.02], [0.078, 0.04], [0.070, 0.06], [0.074, 0.18], [0.088, 0.28], [0.108, 0.33], [0.112, 0.36], [0.112, 0.50], [0.104, 0.52], [0.092, 0.53], [0.092, 0.58], [0.075, 0.60], [0.05, 0.62], [0, 0.625]], 64, false), hueco: new THREE.CylinderGeometry(0.062, 0.062, 0.02, 32),
    mango: torno([[0, 0], [0.046, 0], [0.052, 0.03], [0.05, 0.08], [0.062, 0.18], [0.082, 0.34], [0.088, 0.46], [0.07, 0.58], [0.05, 0.64], [0, 0.66]], 56), virola: torno([[0.03, 0], [0.056, 0.005], [0.06, 0.03], [0.06, 0.09], [0.054, 0.11], [0.04, 0.12]], 40, false),
    caja: torno([[0, -0.055], [0.40, -0.055], [0.455, -0.04], [0.47, 0], [0.462, 0.032], [0.445, 0.044], [0.43, 0.036], [0.425, 0.022], [0, 0.022]], 96, false), lente: torno(Array.from({ length: 12 }, (_, i): [number, number] => [0.43 * Math.cos(i / 11 * Math.PI / 2), 0.024 + 0.05 * Math.sin(i / 11 * Math.PI / 2)]), 72, false), rejilla: new THREE.CylinderGeometry(0.016, 0.016, PASO, 12).rotateZ(Math.PI / 2),
    tuerca: torno([[.08, 0], [.129,.012], [.133,.025], [.133,.076], [.126,.085], [.084,.089]], ligero ? 12 : 6, false),
    collar: torno([[.092,0],[.111,.005],[.119,.012],[.119,.024],[.115,.029],[.108,.032],[.098,.034]], 56, false),
    junta: torno([[.098,0],[.114,.004],[.114,.012],[.098,.015]], 48, false),
    pivote: torno([[.05,0],[.072,.012],[.074,.028],[.067,.036],[.060,.038],[.057,.048],[.049,.053],[0,.053]], 48, false) }), [])
  const resina = useMemo(() => { const m = M.cristal.clone(); m.envMapIntensity = 0.13; m.roughness = 0.04; return m }, [M])
  useEffect(() => () => resina.dispose(), [resina])
  useFrame((_, dt) => { const m = man.current; if (m) m.rotation.x += ((estado.current.abierto ? 0.40 : -0.05) - m.rotation.x) * (still ? 1 : 1 - Math.exp(-dt * 10)) })
  return <group onClick={onElegir && (e => { e.stopPropagation(); if (e.delta < 8) onElegir() })} onPointerOver={onElegir && (() => { document.body.style.cursor = 'pointer' })} onPointerOut={onElegir && (() => { document.body.style.cursor = '' })}><Fundir k="g">
    <Z g={g.vast} m={M.pulido} rotation-x={Math.PI / 2} position={[0, 3.12, -0.66]} scale={[1, 1.5, 1]} /><Z g={g.cuerpo} m={M.pulido} position={[0, CANO - 0.01, 0]} /><mesh geometry={g.hueco} material={M.negro} position={[0, CANO - 0.003, 0]} />
    <group position-y={3.12}>
      <Z g={g.tuerca} m={M.acero} position-z={-0.26} rotation-x={Math.PI / 2} />
      <Z g={g.junta} m={M.goma} position-z={-0.174} rotation-x={Math.PI / 2} />
      <Z g={g.collar} m={M.laton} position-z={-0.16} rotation-x={Math.PI / 2} />
      <Z g={g.pivote} m={M.acero} position={[0, .066, .094]} rotation-x={Math.PI / 2} />
      <Z g={G.caja} m={M.negro} position={[0,.066,.147]} rotation-z={0.45} scale={[.073,.008,.003]} />
      <Z g={g.collar} m={M.pulido} position-y={-.064} />
      <Z g={g.junta} m={M.goma} position-y={-.032} />
      <Z g={g.collar} m={M.laton} position-y={.142} />
      <Z g={g.junta} m={M.goma} position-y={.174} scale={.91} />
      <Z g={G.aro} rotation-x={Math.PI / 2} m={M.pulido} position-y={-.37} scale={[.073,.073,.23]} />
    </group>
    <group ref={man} userData={{ mueve: true }} position={[0, CANO + 0.6, 0]}><Z g={g.virola} m={M.laton} /><Z g={g.mango} m={M.esmalte} position-y={0.1} />
      {[.11,.145,.57].map(y => <Z key={y} g={G.aro} m={M.laton} position-y={y} rotation-x={Math.PI / 2} scale={y > .5 ? [.089,.089,.26] : [.056,.056,.16]} />)}
      <group position={[0, 1.02, 0.05]} rotation-x={-0.04}><Z g={g.caja} m={M.laton} rotation-x={Math.PI / 2} /><mesh geometry={G.disco} position-z={0.024} scale={0.427} receiveShadow><meshPhysicalMaterial map={cara} bumpMap={relieve} bumpScale={0.36} roughness={0.35} clearcoat={ligero ? 0 : 0.8} clearcoatRoughness={0.08} /></mesh><mesh geometry={g.lente} material={resina} rotation-x={Math.PI / 2} /></group></group>
    <Z g={G.caja} m={M.acero} position={[0, 0.029, 0.16]} scale={[PASO, 0.058, 1.42]} /><Z g={G.caja} m={M.negro} position={[0, 0.06, 0.16]} scale={[PASO, 0.004, 1.28]} />
    {Array.from({ length: 15 }, (_, i) => <Z key={i} g={g.rejilla} m={M.acero} position={[0, 0.085, -0.42 + i * 0.083]} />)}{[-.51,.83].map(z => <Z key={z} g={G.caja} m={M.pulido} position={[0,.074,z]} scale={[PASO,.04,.036]} />)}
    {[-.84,-0.42,0,.42,.84].map(x => <Z key={x} g={G.caja} m={M.pulido} position={[x, 0.067, 0.16]} scale={[0.03, 0.02, 1.26]} />)}</Fundir></group>
})
/** Puente de latón que une todos los grifos, con sus columnas */
const Puente = memo(function Puente({ centro }: { centro: number }) {
  const M = mats(), g = useGeo(() => ({ aro: torno([[0.165, 0], [0.205, 0.01], [0.215, 0.05], [0.205, 0.09], [0.165, 0.10]], 64, false), base: torno([[0, 0], [0.25, 0], [0.26, 0.02], [0.26, 0.07], [0.24, 0.11], [0.20, 0.15], [0.185, 0.24], [0.175, 0.5], [0.17, 2.7], [0.19, 2.82], [0.23, 2.88], [0.23, 2.95], [0.2, 3.0]], 80, false), codo: new THREE.SphereGeometry(0.27, 48, 32) }), []), j0 = Math.floor((centro - 1.5) / 3), xs = [j0 - 1, j0, j0 + 1, j0 + 2].map(j => (j * 3 + 1.5) * PASO)
  return <Fundir k={'p' + centro}><Z g={G.cil} m={M.laton} rotation-z={Math.PI / 2} position={[centro * PASO, 3.12, -0.82]} scale={[0.165, 26, 0.165]} />{Array.from({ length: 9 }, (_, i) => <Z key={i} g={g.aro} m={M.laton} rotation-z={Math.PI / 2} position={[(Math.round(centro) + i - 4 + 0.5) * PASO + 0.05, 3.12, -0.82]} />)}{xs.map(x => <group key={x} position={[x, 0, -0.82]}><Z g={g.base} m={M.laton} /><Z g={g.codo} m={M.laton} position-y={3.12} />
    {[.22,.29,2.75,2.82].map(y => <Z key={y} g={G.aro} m={M.laton} position-y={y} rotation-x={Math.PI / 2} scale={[.184,.184,.48]} />)}
    <Z g={G.cil} m={M.goma} position-y={.011} scale={[.265,.022,.265]} /></group>)}</Fundir>
})
/** Encuadre: primero el grifo entero con su medalla; al llenarse, se acerca despacio al vaso */
function Camara({ orden, cerca, estado }: { orden: number; cerca: boolean; estado: Estado }) {
  const { camera, size, invalidate } = useThree()
  const blanco = useMemo(() => new THREE.Vector3(), [])
  const zoom = useRef(Number(cerca)), giro = useRef(0), cayendo = useRef(0)
  useEffect(() => { invalidate() }, [orden, cerca, size, invalidate])
  useFrame((_, dt) => {
    const paso = (rapidez: number) => still ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * rapidez)
    zoom.current += (Number(cerca) - zoom.current) * paso(2.8)
    giro.current += (estado.current.incl - giro.current) * paso(9)
    cayendo.current += (Number(estado.current.abierto) - cayendo.current) * paso(3)
    const k = zoom.current, a = giro.current, cae = cayendo.current
    const alto = 5.36 + (2.78 + cae * 0.49 - 5.36) * k
    const ancho = 3.15 + (1.93 + a * 1.17 - 3.15) * k
    // Dejar la base por encima de los mandos también en las pantallas bajas.
    const margen = THREE.MathUtils.clamp(68 / size.height - .09, 0, .22)
    const campo = Math.max(alto / (1 - margen), ancho * size.height / size.width)
    const d = campo / (2 * Math.tan(THREE.MathUtils.degToRad(17))) + 0.32
    blanco.set(0.24 * a, 2.25 + (1.06 + cae * 0.24 - 2.25) * k - margen * campo / 2, 0)
    camera.position.set(1.28 - 0.58 * k, blanco.y + 0.35 + 0.52 * k, d)
    camera.lookAt(blanco)
  })
  return null
}
/** Coloca la barra bajo la cámara: sigue al dedo y se para en el grifo elegido */
function Riel({ mov, activo, children }: { mov: React.MutableRefObject<Mov>; activo: number; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null), gl = useThree(s => s.gl), invalidate = useThree(s => s.invalidate); useEffect(() => { invalidate() }, [activo, invalidate])
  useFrame((_, dt) => { const m = mov.current, meta = activo + m.arrastre, d = meta - m.pos; m.pos = still || Math.abs(d) < 0.0004 ? meta : m.pos + d * (1 - Math.exp(-Math.min(dt, 0.05) * (m.arrastre ? 26 : 7))); if (Math.abs(d) > 0.0004) { gl.shadowMap.needsUpdate = true; if (still) invalidate() } if (g.current) g.current.position.x = -m.pos * PASO }, -1)
  return <group ref={g}>{children}</group>
}
function Escena({ q, modo, haze, estado, orden, cerca, barra, activo, mov, onElegir }: { q: Tirada; modo: Vaso; haze: number; estado: Estado; orden: number; cerca: boolean; barra: Canilla[]; activo: number; mov: React.MutableRefObject<Mov>; onElegir: (i: number) => void }) {
  use(cargarGrifo()); const R = ligero ? 1 : 2, [ventana, setVentana] = useState(activo); useEffect(() => { const t = setTimeout(() => setVentana(activo), 700); return () => clearTimeout(t) }, [activo])
  const visibles = barra.map((c, i) => ({ c, i })).filter(({ i }) => Math.abs(i - activo) <= R || Math.abs(i - ventana) <= R)
  return <><Riel mov={mov} activo={activo}><Puente centro={activo} />{visibles.map(({ c, i }) => <group key={c.id ?? 'actual'} position-x={i * PASO}><Grifo c={c} estado={i === activo ? estado : CERRADO} onElegir={i === activo ? undefined : () => onElegir(i)} /></group>)}</Riel><Taberna mov={mov} />
    <Copa q={q} modo={modo} estado={estado} haze={haze} barra={{ mov, activo }} /><Camara estado={estado} orden={orden} cerca={cerca} /></>
}
export default memo(function Tirador({ q, modo, haze, orden, cerca, barra, activo, mov, onElegir, onEstado }: { q: Tirada; modo: Vaso; haze: number; cerca: boolean; barra: Canilla[]; activo: number; mov: React.MutableRefObject<Mov>; onElegir: (i: number) => void; orden: { n: number; que: 'abrir' | 'cerrar' | 'vaciar' }; onEstado: (e: EstadoVaso) => void }) {
  const estado = useRef<EstadoVaso>(vasoVacio()), ultima = useRef(-1)
  useEffect(() => {
    if (!still && ultima.current === orden.n) return
    ultima.current = orden.n
    if (orden.que === 'vaciar') estado.current = vasoVacio()
    else if (still) estado.current = servida(q, modo, 14).e
    else if (orden.que === 'cerrar') estado.current = { ...estado.current, abierto: false }
    else {
      const e = estado.current
      estado.current = { ...(e.max >= CAPACIDAD - 1e-6 ? vasoVacio() : e), abierto: true }
    }
    onEstado(estado.current)
  }, [orden, q, modo, onEstado])
  useEffect(() => { const t = setInterval(() => onEstado(estado.current), ligero ? 250 : 120); return () => clearInterval(t) }, [onEstado])
  return <Lienzo poster={foto('grifo')}><Escena q={q} modo={modo} haze={haze} estado={estado} orden={orden.n} cerca={cerca} barra={barra} activo={activo} mov={mov} onElegir={onElegir} /></Lienzo>
})
