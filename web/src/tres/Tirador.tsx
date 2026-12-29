import { useFrame, useThree } from '@react-three/fiber'
import { memo, use, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { avanzar, CAPACIDAD, servida, vasoVacio, type EstadoVaso, type Tirada, type Vaso } from '../../../engine/src/index'
import { ligero } from './calidad'
import { burbuja, clamp, G, GH, gr, Particles, useGeo, vidrio, Z } from './Equipos'
import { crearU, matCanto, matCerveza, matChorro, matEncaje, matEspuma, matLamina, matTecho, matVaso, type U } from './fluidos'
import { rnd, torno } from './formas'
import { foto, Fundir, Lienzo, still } from './Lienzo'
import { liquido, mats } from './materiales'
import { PASO, Taberna, type Mov } from './Taberna'
import { cargarGrifo } from './texturas'

const FONDO = 0.2, BORDE = GH + 0.1, CANO = 2.75, GRAV = 127 // 1 unidad son unos 7,7 cm: la gravedad va a escala
const N = 80, VOL = (() => { const v = [0]; for (let i = 1; i <= N; i++) { const y = FONDO + (BORDE - FONDO) * i / N; v.push(v[i - 1] + gr(y) ** 2) } return v.map(x => x / v[N]) })()
const altura = (ml: number) => { const q = clamp(ml / CAPACIDAD, 0, 1.12); if (q >= 1) return BORDE + (q - 1) * 1.6; let i = 1; while (i < N && VOL[i] < q) i++; const k = (q - VOL[i - 1]) / (VOL[i] - VOL[i - 1] || 1); return FONDO + (BORDE - FONDO) * (i - 1 + k) / N }
type Estado = React.MutableRefObject<EstadoVaso>
const BLANCO = new THREE.Color('#fff3d6')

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
    caja: torno([[0, -0.055], [0.40, -0.055], [0.455, -0.04], [0.47, 0], [0.462, 0.032], [0.445, 0.044], [0.43, 0.036], [0.425, 0.022], [0, 0.022]], 96, false), lente: torno(Array.from({ length: 12 }, (_, i): [number, number] => [0.43 * Math.cos(i / 11 * Math.PI / 2), 0.024 + 0.05 * Math.sin(i / 11 * Math.PI / 2)]), 72, false), rejilla: new THREE.BoxGeometry(PASO, 0.025, 0.035) }), [])
  const resina = useMemo(() => { const m = M.cristal.clone(); m.envMapIntensity = 0.22; m.roughness = 0.04; return m }, [M])
  useFrame((_, dt) => { const m = man.current; if (m) m.rotation.x += ((estado.current.abierto ? 0.40 : -0.05) - m.rotation.x) * (still ? 1 : 1 - Math.exp(-dt * 10)) })
  return <group onClick={onElegir && (e => { e.stopPropagation(); if (e.delta < 8) onElegir() })} onPointerOver={onElegir && (() => { document.body.style.cursor = 'pointer' })} onPointerOut={onElegir && (() => { document.body.style.cursor = '' })}><Fundir k="g">
    <Z g={g.vast} m={M.pulido} rotation-x={Math.PI / 2} position={[0, 3.12, -0.66]} scale={[1, 1.5, 1]} /><Z g={g.cuerpo} m={M.pulido} position={[0, CANO - 0.01, 0]} /><mesh geometry={g.hueco} material={M.negro} position={[0, CANO - 0.003, 0]} />
    <group ref={man} userData={{ mueve: true }} position={[0, CANO + 0.6, 0]}><Z g={g.virola} m={M.laton} /><Z g={g.mango} m={M.esmalte} position-y={0.1} />
      <group position={[0, 1.02, 0.05]} rotation-x={-0.04}><Z g={g.caja} m={M.laton} rotation-x={Math.PI / 2} /><mesh geometry={G.disco} position-z={0.024} scale={0.427} receiveShadow><meshPhysicalMaterial map={cara} bumpMap={relieve} bumpScale={ligero ? 1.5 : 3} roughness={0.35} clearcoat={ligero ? 0 : 0.8} clearcoatRoughness={0.08} /></mesh><mesh geometry={g.lente} material={resina} rotation-x={Math.PI / 2} /></group></group>
    <Z g={G.caja} m={M.acero} position={[0, 0.035, 0.16]} scale={[PASO, 0.07, 1.42]} /><Z g={G.caja} m={M.negro} position={[0, 0.072, 0.16]} scale={[PASO, 0.004, 1.28]} />
    {Array.from({ length: 15 }, (_, i) => <Z key={i} g={g.rejilla} m={M.pulido} position={[0, 0.088, -0.42 + i * 0.083]} />)}{[-0.6, 0, 0.6].map(x => <Z key={x} g={G.caja} m={M.pulido} position={[x, 0.08, 0.16]} scale={[0.03, 0.02, 1.26]} />)}</Fundir></group>
})
/** Puente de latón que une todos los grifos, con sus columnas */
const Puente = memo(function Puente({ centro }: { centro: number }) {
  const M = mats(), g = useGeo(() => ({ aro: torno([[0.165, 0], [0.205, 0.01], [0.215, 0.05], [0.205, 0.09], [0.165, 0.10]], 64, false), base: torno([[0, 0], [0.25, 0], [0.26, 0.02], [0.26, 0.07], [0.24, 0.11], [0.20, 0.15], [0.185, 0.24], [0.175, 0.5], [0.17, 2.7], [0.19, 2.82], [0.23, 2.88], [0.23, 2.95], [0.2, 3.0]], 80, false), codo: new THREE.SphereGeometry(0.27, 48, 32) }), []), j0 = Math.floor((centro - 1.5) / 3), xs = [j0 - 1, j0, j0 + 1, j0 + 2].map(j => (j * 3 + 1.5) * PASO)
  return <Fundir k={'p' + centro}><Z g={G.cil} m={M.laton} rotation-z={Math.PI / 2} position={[centro * PASO, 3.12, -0.82]} scale={[0.165, 26, 0.165]} />{Array.from({ length: 9 }, (_, i) => <Z key={i} g={g.aro} m={M.laton} rotation-z={Math.PI / 2} position={[(Math.round(centro) + i - 4 + 0.5) * PASO + 0.05, 3.12, -0.82]} />)}{xs.map(x => <group key={x} position={[x, 0, -0.82]}><Z g={g.base} m={M.laton} /><Z g={g.codo} m={M.laton} position-y={3.12} /></group>)}</Fundir>
})
/** Disco con anillos suficientes para deformar la superficie de la espuma */
function disco() { const A = ligero ? 40 : 88, B = ligero ? 56 : 128, p = [0, 0, 0], ix: number[] = []; for (let i = 1; i <= A; i++) for (let j = 0; j < B; j++) { const r = (i / A) ** 0.85, a = j / B * 6.28318; p.push(Math.sin(a) * r, 0, Math.cos(a) * r) } for (let j = 0; j < B; j++) ix.push(0, 1 + j, 1 + (j + 1) % B); for (let i = 0; i < A - 1; i++) for (let j = 0; j < B; j++) { const a = 1 + i * B + j, b = 1 + i * B + (j + 1) % B; ix.push(a, a + B, b, b, a + B, b + B) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix); return g }

function Copa({ q, modo, estado, haze, mov, activo }: { q: Tirada; modo: Vaso; estado: Estado; haze: number; mov: React.MutableRefObject<Mov>; activo: number }) {
  const M = mats(), hex = q.hex, u = useMemo<U>(crearU, []), gl = useThree(s => s.gl)
  const m = useMemo(() => { const gota = liquido(hex, 0.08, haze); gota.attenuationDistance = 0.4; gota.emissiveIntensity = 0.4; gota.envMapIntensity = 1.4; const pompa = M.espuma.clone(); pompa.color.set('#fbf1dc'); pompa.roughness = 0.3; pompa.envMapIntensity = 0.7; return { pompa, cerveza: matCerveza(hex, haze, u), espuma: matEspuma(u), techo: matTecho(u), chorro: matChorro(hex, haze, u), lamina: matLamina(hex, haze, u), encaje: matEncaje(u), vaso: matVaso(u), canto: matCanto(u), fondo: vidrio(), gota, sup: new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.08 }) } }, [hex, haze, u, M])
  useEffect(() => () => Object.values(m).forEach(x => x.dispose()), [m])
  useMemo(() => { const c = new THREE.Color(hex), l = c.getHSL({ h: 0, s: 0, l: 0 }).l; u.uCol.value.copy(c); u.uCre.value.set('#fbf1dc').lerp(new THREE.Color('#c79a63'), clamp((0.30 - l) * 4.2, 0, 1)); u.uHaze.value = haze }, [hex, haze, u])
  u.uGas.value = q.burbujas; m.pompa.color.copy(u.uCre.value); u.uEnc.value = q.encaje; u.uFrio.value = q.condensa
  const perfil = (f: number, a: number, b: number): [number, number][] => Array.from({ length: 34 }, (_, i) => { const y = a + (b - a) * i / 33; return [gr(y) * f, y] })
  const g = useGeo(() => ({ fuera: torno([[gr(0) * 0.96, 0.0], [gr(0) * 1.06, 0.03], ...perfil(1.075, 0.07, GH + 0.12), [gr(GH) * 1.068, GH + 0.137], [gr(GH) * 1.045, GH + 0.142], [gr(GH) * 1.022, GH + 0.137]], 96, false), dentro: torno([[0, FONDO - 0.03], [gr(FONDO) * 0.8, FONDO - 0.025], ...perfil(0.995, FONDO + 0.01, GH + 0.12)], 96, false), fondo: torno([[0, 0.02], [gr(0) * 0.95, 0.015], [gr(0) * 1.04, 0.04], [gr(0.12) * 1.06, 0.12], [gr(0.17) * 0.96, 0.17], [0, 0.165]], 72, false), chorro: new THREE.CylinderGeometry(1, 1, 1, ligero ? 14 : 24, ligero ? 48 : 110, true), techo: disco() }), [])
  const todo = useRef<THREE.Group>(null), r = { vaso: useRef<THREE.Group>(null), body: useRef<THREE.Mesh>(null), esp: useRef<THREE.Mesh>(null), techo: useRef<THREE.Mesh>(null), sup: useRef<THREE.Mesh>(null), ch: useRef<THREE.Mesh>(null), lam: useRef<THREE.Mesh>(null), enc: useRef<THREE.Mesh>(null) }
  const L = useRef({ y: 0, yf: 0, golpe: 0, a: 0, va: 0, ab: 0, fr: CANO, vf: 10, cola: CANO, vc: 10, tc: 99, toca: 0, sx: 0, vx: 0, sz: 0, vz: 0, lleno: 0, dx: 0, xg: 0, acl: 0, tb: 0, edad: 0, antes: false, hb: FONDO, n: 0, ta: 99, mx: 0 })
  useFrame(({ clock }, dt0) => {
    const dt = Math.min(dt0, 0.05), l = L.current, v = r.vaso.current; if (!v) return; if (!still) estado.current = avanzar(estado.current, q, modo, dt)
    l.n++; const e = estado.current, a = e.incl * 0.72, sin = Math.sin(a), cos = Math.cos(a), t = clock.elapsedTime
    v.rotation.z = a; v.position.set(sin * 1.72, 0.1 + sin * 0.5, 0); v.updateMatrix(); u.uInv.value.copy(v.matrix).invert(); const X = (activo - mov.current.pos) * PASO; if (todo.current) todo.current.position.x = X; u.uX.value = X
    const va = (a - l.a) / Math.max(dt, 0.001), acc = (va - l.va) / Math.max(dt, 0.001); if (Math.abs(a - l.a) > 0.002) gl.shadowMap.needsUpdate = true; l.va = va; l.a = a
    if (e.beer < 1 && !e.abierto) { l.acl = 0; l.tb = 0; l.edad = 0; l.sx = l.vx = 0 }
    // balanceo del líquido: un muelle amortiguado que empujan el giro del vaso y el chorro
    const paso = dt / 2; for (let i = 0; i < 2; i++) { l.vx += (-95 * l.sx - 2.6 * l.vx - clamp(acc, -40, 40) * 0.05 + (l.toca ? Math.sin(t * 13) * 1.1 : 0)) * paso; l.sx = clamp(l.sx + l.vx * paso, -0.2, 0.2); l.vz += (-110 * l.sz - 2.8 * l.vz + (l.toca ? Math.sin(t * 17.3) * 0.9 : 0)) * paso; l.sz = clamp(l.sz + l.vz * paso, -0.15, 0.15) }
    const medio = (h: number) => v.position.y + h * cos - (a > 0.02 ? sin * 0.12 : 0), hb = altura(e.beer), hf = altura(e.beer + e.foam), rincon = sin * 0.40 * clamp(1 - e.beer / 45, 0, 1), y = medio(hb) - rincon, yf = medio(hf) - rincon, xc = v.position.x - sin * hf; l.y = y; l.yf = yf; l.hb = hb; l.lleno = e.beer / CAPACIDAD; l.dx = v.position.x
    // dónde toca el chorro: la pared baja del vaso inclinado o la superficie
    let pared = -9, hp = FONDO; l.xg = 0; if (a > 0.05) for (let h = GH; h > FONDO; h -= 0.02) { const px = v.position.x - sin * h - cos * gr(h) * 0.96, py = v.position.y + h * cos - sin * gr(h) * 0.96; if (px < 0) { pared = py; hp = h } if (py > y) l.xg = px } if (y >= pared) l.xg = 0
    const hay = e.foam > 1, sup = Math.max(y, v.position.y + FONDO * cos); l.golpe = Math.max(hay ? yf - 0.05 : sup, pared)
    // el frente del chorro cae al abrir; al cerrar se afina, se corta y cae la cola
    if (e.abierto) { if (!l.antes) { l.fr = CANO; l.vf = 10; l.cola = CANO; l.vc = 10; l.ab = 0.42; l.tc = 0; l.ta = 0 } l.ta += dt; l.ab += (1 - l.ab) * (1 - Math.exp(-dt * 4.5)); l.fr = Math.max(l.golpe, l.fr - l.vf * dt); l.vf += GRAV * dt; l.tc = 0 } else { l.tc += dt; if (l.tc > 0.10) { l.cola -= l.vc * dt; l.vc += GRAV * dt } l.ab = Math.max(0.28, l.ab - dt * 5.5); l.fr = Math.max(l.golpe, Math.min(l.fr, l.cola)) } l.antes = e.abierto
    const cae = !still && l.cola > l.golpe + 0.02 && l.cola > l.fr + 0.01; l.toca = cae && l.fr <= l.golpe + 0.01 ? 1 : 0
    if (r.ch.current) r.ch.current.visible = cae; u.uCh.value.set(l.cola, l.fr, l.ab, l.toca ? 0 : 1)
    const fz = u.uGol.value; fz.x = l.xg; fz.y = 0; fz.z += ((l.toca ? l.ab : 0) - fz.z) * (1 - Math.exp(-dt * (l.toca ? 12 : 3.2))); fz.w += ((l.toca ? Math.min(1.15, 0.3 + (hb - FONDO) * 0.62) * (1 - 0.45 * e.incl) : 0.12) - fz.w) * (1 - Math.exp(-dt * 2.5)); u.uPend.value = Math.tan(a) * 0.9
    // el fondo se va limpiando ya mientras cae; al cerrar sigue al mismo ritmo, sin saltos
    const meta = (0.16 + 0.42 * q.burbujas) * (1 - 0.35 * e.incl); if (e.abierto) { l.tb += (meta - l.tb) * (1 - Math.exp(-dt * 1.3)); l.acl += (0.62 - l.acl) * (1 - Math.exp(-dt / (1.5 + q.aclara * 0.5))); l.edad = Math.max(0, l.edad - dt) } else { l.acl = Math.min(1.45, l.acl + dt / (q.aclara * 2.4)); l.tb *= Math.exp(-dt / (q.aclara * 3.2)); l.edad = Math.min(1, l.edad + dt / (q.mitad * 0.9)) }
    if (still) { l.tb = 0.05; l.acl = 1.3; l.edad = 0.12; fz.z = 0 }
    u.uT.value = still ? 3 : t; u.uNiv.value.set(e.beer > 0.5 ? y : -9, l.sx, l.sz, xc); u.uYF.value = yf; u.uTurb.value = l.tb; u.uAcl.value = l.acl; u.uAlto.value = hb; u.uAg.value += ((l.toca ? 1 : Math.min(1, Math.abs(l.vx) * 0.8)) - u.uAg.value) * (1 - Math.exp(-dt * 4)); u.uEdad.value = l.edad; u.uMax.value = a < 0.05 && !e.abierto ? medio(Math.min(altura(e.max), GH + 0.08)) : -9
    u.uLam.value.set(hp, Math.exp(-l.ta * 2.2) + (e.abierto ? 0 : 0.8), l.toca && a > 0.05 && pared > y + 0.03 ? 1 : u.uLam.value.z * Math.exp(-dt * 5), e.abierto ? 0 : 1)
    const ver = (x: THREE.Mesh | null, on: boolean) => { if (x) x.visible = on }; ver(r.body.current, e.beer > 1); ver(r.esp.current, hay); ver(r.lam.current, u.uLam.value.z > 0.03 && a > 0.03); ver(r.enc.current, !e.abierto && a < 0.05 && u.uMax.value > yf + 0.015)
    const plato = (x: THREE.Mesh | null, on: boolean, wy: number, h: number) => { if (!x) return; x.visible = on; const R = gr(clamp(h, FONDO, GH + 0.1)) * 0.992; x.position.set(v.position.x - sin * h, wy, 0); x.scale.set(R / Math.max(0.6, cos), 1, R); return R }
    const over = clamp(hf - (BORDE - 0.10), 0, 0.3) * (a < 0.12 ? 1 : 0), R = plato(r.techo.current, hay, Math.min(yf, medio(BORDE - 0.02)), hf); u.uRad.value = R ?? 0.5; u.uDomo.value = 0.03 + over * 0.95
    plato(r.sup.current, e.beer > 1 && !hay, y, hb)
    // los primeros fotogramas, tapados por la foto, se dibuja todo para que nada dé un tirón después
    if (l.n < 4 && !still) Object.values(r).forEach(x => { if (x.current) x.current.visible = true }); l.mx = e.abierto || e.foam > 1 ? Math.max(l.mx, l.toca) : 0
  })
  const enVaso = (h: number, d: number, ang: number, o: THREE.Object3D) => o.position.set(L.current.dx + Math.sin(ang) * d - Math.sin(L.current.a) * h, 0.1 + h * Math.cos(L.current.a), Math.cos(ang) * d)
  return <group ref={todo}><Sombra />
    <mesh ref={r.ch} geometry={g.chorro} material={m.chorro} frustumCulled={false} castShadow={false} />
    <group ref={r.vaso}><mesh geometry={g.fondo} material={m.fondo} /><mesh ref={r.body} geometry={g.dentro} material={m.cerveza} castShadow /><mesh ref={r.esp} geometry={g.dentro} material={m.espuma} /><mesh ref={r.lam} geometry={g.dentro} material={m.lamina} scale={[0.985, 1, 0.985]} renderOrder={3} /><mesh ref={r.enc} geometry={g.dentro} material={m.encaje} renderOrder={4} /><mesh geometry={g.fuera} material={m.canto} renderOrder={5} /><mesh geometry={g.fuera} material={m.vaso} renderOrder={6} /></group>
    <mesh ref={r.techo} geometry={g.techo} material={m.techo} frustumCulled={false} receiveShadow /><mesh ref={r.sup} geometry={g.techo} material={m.sup} />
    {/* hilos de burbujas que nacen en puntos fijos del cristal y se aceleran y crecen al subir */}
    <Particles n={420} geo={G.burbuja} mat={burbuja()} on={() => L.current.n < 4 ? 0.1 : L.current.lleno > 0.05 ? clamp(q.burbujas * 1.1, 0.05, 1) : 0} move={(i, t, o) => { const hilo = i % 26, col = i % 5 > 0, s = col ? hilo : i, w0 = (t * q.subida * (0.10 + rnd(s, 4) * 0.12) + (col ? Math.floor(i / 26) / 16 + rnd(hilo, 9) : rnd(i, 1))) % 1, w = w0 * (0.55 + 0.45 * w0), hs = L.current.hb, nace = col ? rnd(hilo, 8) ** 2 * 0.45 : 0, h = FONDO + 0.02 + (nace + (1 - nace) * w) * Math.max(0, hs - FONDO - 0.05), a = (col ? rnd(hilo, 2) : rnd(i, 2)) * 6.28 + Math.sin(h * 7 + s) * 0.018, d = (col ? (rnd(hilo, 7) > 0.45 ? 0.955 : 0.2 + 0.6 * rnd(hilo, 3)) : 0.3 + 0.65 * rnd(i, 3)) * gr(h) * 0.985; enVaso(h, d, a, o); o.scale.setScalar(L.current.a > 0.15 ? 0.0001 : 0.0024 + w * 0.0062 * (0.7 + rnd(s, 5) * 0.6)) }} />
    {/* salpicaduras: saltan del punto de impacto; contra la pared inclinada salen hacia abajo */}
    <Particles n={130} geo={G.burbuja} mat={m.gota} on={() => L.current.n < 4 ? 0.1 : L.current.toca ? (L.current.ta < 0.9 ? 1 : clamp(0.75 - estado.current.foam / 130, 0.14, 0.75)) : 0} move={(i, t, o) => {
      const l = L.current, T0 = 0.16 + rnd(i, 1) * 0.26, k = t / T0 + rnd(i, 2), c = Math.floor(k), s = (k - c) * T0, a = rnd(i + c * 7, 3) * 6.28, ch = rnd(i + c * 3, 4), fino = i % 4, choca = l.a > 0.05 && l.golpe > l.y + 0.03, vh = 0.35 + ch * (fino ? 2.1 : 1.1), vy = (choca ? 1.2 : 2.2) + rnd(i + c * 5, 5) ** 1.5 * (fino ? 5.6 : 3.2), vx = Math.sin(a) * vh + (choca ? 1.3 + ch * 1.6 : 0), vz = Math.cos(a) * vh, x = vx * s, y = l.golpe + 0.015 + vy * s - GRAV / 2 * s * s, z = vz * s, vyy = vy - GRAV * s
      const R = gr(clamp(l.hb + 0.35, FONDO, GH)) * 0.93, fuera = Math.hypot(x - (l.a > 0.05 ? 0.35 : 0), z) > R || y < (choca ? Math.min(l.y, l.golpe - x * Math.tan(l.a) - 0.02) : l.golpe - 0.012), g0 = fuera ? 0.0001 : fino ? 0.003 + rnd(i + c, 6) * 0.005 : 0.008 + rnd(i + c, 6) ** 2 * 0.012, st = 1 + Math.min(1.6, Math.hypot(vx, vyy, vz) * 0.09)
      o.position.set(x, y, z); o.rotation.set(Math.atan2(vz, vyy), 0, -Math.atan2(vx, vyy)); o.scale.set(g0 / Math.sqrt(st), g0 * st, g0 / Math.sqrt(st)) }} />
    {/* gotas que se quedan en el cristal por encima de la cerveza y resbalan */}
    <Particles n={90} geo={G.burbuja} mat={m.gota} on={() => L.current.n < 4 ? 0.1 : estado.current.beer > 4 ? clamp(L.current.ta * 0.45, 0.05, 1) : 0} move={(i, t, o) => { const l = L.current, libre = GH - 0.05 - l.hb - 0.15, p = (t * (0.010 + rnd(i, 1) ** 3 * 0.10) + rnd(i, 2)) % 1, h = GH - 0.05 - p * 1.7, cerca = Math.exp(-((h - l.hb - 0.3) ** 2) / 0.22), a = (l.a > 0.05 ? -1.57 : 0) + (rnd(i, 3) - 0.5) * (l.a > 0.05 ? 3.6 : 6.28) + Math.sin(p * 21 + i) * 0.012, z = libre > 0.05 && h > l.hb + 0.06 + estado.current.foam / 480 ? (0.004 + rnd(i, 4) ** 2 * 0.012) * (0.35 + 0.65 * cerca) : 0.0001; if (l.a > 0.05) { const d = gr(h) * 0.965, x = Math.sin(a) * d; o.position.set(l.dx + x * Math.cos(l.a) - Math.sin(l.a) * h, 0.1 + Math.sin(l.a) * 0.5 + h * Math.cos(l.a) + x * Math.sin(l.a), Math.cos(a) * d) } else enVaso(h, gr(h) * 0.965, a, o); o.rotation.y = a; o.scale.set(z, z * (1.25 + rnd(i, 1) * 1.1), z * 0.55) }} />
    {/* burbujas que el golpe aparta por la superficie */}
    <Particles n={110} geo={G.burbuja} mat={m.pompa} on={() => L.current.n < 4 ? 0.1 : L.current.toca ? 1 : clamp(u.uGol.value.z * 1.5, 0, 1)} move={(i, t, o) => { const l = L.current, k = (t * (0.7 + rnd(i, 1) * 0.6) + rnd(i, 2)) % 1, a = rnd(i, 3) * 6.28 + k * 0.5, d = 0.05 + 0.30 * Math.sqrt(k) * (0.6 + 0.6 * rnd(i, 4)), x = l.xg + (l.a > 0.05 ? Math.abs(Math.sin(a)) * d * 1.3 + 0.02 : Math.sin(a) * d), z = Math.cos(a) * d, g0 = (0.006 + rnd(i, 5) ** 3 * 0.026) * Math.sin(Math.PI * Math.min(1, k * 1.15)) ** 0.5; o.position.set(x, (estado.current.foam > 6 ? l.yf - 0.13 * Math.exp(-d * d / 0.022) * u.uGol.value.z + 0.004 : l.y) + g0 * 0.25, z); o.scale.set(g0, g0 * 0.7, g0) }} />
    {/* últimas gotas al cerrar: se hinchan en la boca, se sueltan y caen */}
    <Particles n={9} geo={G.burbuja} mat={m.gota} on={() => L.current.n < 4 ? 0.2 : L.current.tc > 0.2 && L.current.tc < 6 && !still ? 1 : 0} move={(i, _t, o) => { const T0 = [0.42, 0.62, 0.95, 1.5, 2.4, 3.9, 5.2, 99, 99][i], s = L.current.tc - T0, z = 0.034 - i * 0.002; if (s < -0.5 - i * 0.1) { o.scale.setScalar(0.0001); return } if (s < 0) { const k = clamp(1 + s / (0.5 + i * 0.1), 0, 1); o.position.set(0, CANO - 0.012 - k * k * 0.028, 0); o.scale.set(z * k, z * k * (1 + 0.5 * k), z * k) } else { const y = CANO - 0.04 - GRAV / 2 * s * s; o.position.set(0, y, 0); const st = Math.min(0.9, s * 5); o.scale.set(z * (1 - st * 0.18), z * (1.2 + st * 0.5), z * (1 - st * 0.18)); if (y < L.current.golpe) o.scale.setScalar(0.0001) } }} />
  </group>
}
const Sombra = () => <mesh rotation-x={-Math.PI / 2} position={[0, 0.006, 0.05]} scale={[1.35, 1.1, 1]} material={mats().sombra}><circleGeometry args={[1, 48]} /></mesh>
/** Encuadre: primero el grifo entero con su medalla; al llenarse, se acerca despacio al vaso */
function Camara({ orden, cerca }: { orden: number; cerca: boolean }) {
  const { camera, size, invalidate } = useThree(), ya = useRef(false), T = useMemo(() => new THREE.Vector3(), []), b = useRef(0); void orden
  useEffect(() => { ya.current = false; invalidate() }, [size, invalidate]); useEffect(() => { invalidate() }, [cerca, invalidate])
  useFrame((_, dt) => { b.current += ((cerca ? 1 : 0) - b.current) * (ya.current && !still ? 1 - Math.exp(-Math.min(dt, 0.1) * 2.6) : 1); const k = b.current, half = Math.tan(THREE.MathUtils.degToRad(17)), asp = size.width / size.height, tall = 5.15 + (2.95 - 5.15) * k, wide = 3.0 + (2.3 - 3.0) * k, d = Math.max(tall / 2 / half, wide / 2 / (half * asp)) + 0.4; T.set(0.14 - 0.08 * k, 2.36 + (1.12 - 2.36) * k, 0); camera.position.set(0.85 - 0.3 * k, T.y + 0.22 + 0.42 * k, d); camera.lookAt(T); ya.current = true }); return null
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
    <Copa q={q} modo={modo} estado={estado} haze={haze} mov={mov} activo={activo} /><Camara orden={orden} cerca={cerca} /></>
}
export default memo(function Tirador({ q, modo, haze, orden, cerca, barra, activo, mov, onElegir, onEstado }: { q: Tirada; modo: Vaso; haze: number; cerca: boolean; barra: Canilla[]; activo: number; mov: React.MutableRefObject<Mov>; onElegir: (i: number) => void; orden: { n: number; que: 'abrir' | 'cerrar' | 'vaciar' }; onEstado: (e: EstadoVaso) => void }) {
  const estado = useRef<EstadoVaso>(still ? servida(q, modo, 14).e : vasoVacio())
  useEffect(() => { if (still) { estado.current = orden.que === 'vaciar' ? vasoVacio() : servida(q, modo, 14).e; return } if (orden.que === 'vaciar') estado.current = vasoVacio(); else if (orden.que === 'cerrar') estado.current = { ...estado.current, abierto: false }; else if (orden.n) estado.current = { ...(estado.current.beer + estado.current.foam >= CAPACIDAD * 0.9 ? vasoVacio() : estado.current), abierto: true } }, [orden, still ? q : 0, still ? modo : 0])
  useEffect(() => { const t = setInterval(() => onEstado(estado.current), ligero ? 250 : 120); return () => clearInterval(t) }, [onEstado])
  return <Lienzo poster={foto('grifo')}><Escena q={q} modo={modo} haze={haze} estado={estado} orden={orden.n} cerca={cerca} barra={barra} activo={activo} mov={mov} onElegir={onElegir} /></Lienzo>
})
