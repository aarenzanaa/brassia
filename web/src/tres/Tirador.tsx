import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { memo, use, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { avanzar, CAPACIDAD, servida, vasoVacio, type EstadoVaso, type Tirada, type Vaso } from '../../../engine/src/index'
import { ligero } from './calidad'
import { burbuja, clamp, G, GH, gr, Particles, useGeo, vidrio, Z } from './Equipos'
import { crearU, matCanto, matCerveza, matChorro, matEncaje, matEspuma, matLamina, matTecho, matVaso, type U } from './fluidos'
import { rnd, torno } from './formas'
import { Estudio, foto, Fundir, Lienzo, still } from './Lienzo'
import { liquido, mats } from './materiales'
import { cargarGrifo } from './texturas'

const FONDO = 0.2, BORDE = GH + 0.1, CANO = 2.75, GRAV = 127 // 1 unidad son unos 7,7 cm: la gravedad va a escala
const N = 80, VOL = (() => { const v = [0]; for (let i = 1; i <= N; i++) { const y = FONDO + (BORDE - FONDO) * i / N; v.push(v[i - 1] + gr(y) ** 2) } return v.map(x => x / v[N]) })()
const altura = (ml: number) => { const q = clamp(ml / CAPACIDAD, 0, 1.12); if (q >= 1) return BORDE + (q - 1) * 1.6; let i = 1; while (i < N && VOL[i] < q) i++; const k = (q - VOL[i - 1]) / (VOL[i] - VOL[i - 1] || 1); return FONDO + (BORDE - FONDO) * (i - 1 + k) / N }
type Estado = React.MutableRefObject<EstadoVaso>
const BLANCO = new THREE.Color('#fff3d6')

/** Medalla esmaltada con el nombre, dibujada en alta y con el relieve de las letras */
function useMedalla(nombre: string, abv: number, hex: string) {
  const [fuente, setFuente] = useState(false); useEffect(() => { let v = true; Promise.all(['800 90px "Figtree Variable"', '600 50px "Figtree Variable"'].map(f => document.fonts.load(f, nombre + '0123456789,%'))).catch(() => {}).then(() => { if (v) setFuente(true) }); return () => { v = false } }, [nombre])
  const t = useMemo(() => {
    const S = ligero ? 512 : 1024, K = S / 1024, pintar = (relieve: boolean) => {
      const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d')!; x.scale(K, K); x.translate(512, 512); const aro = (r: number, w: number, col: string) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke() }
      if (relieve) { x.fillStyle = '#555'; x.fillRect(-512, -512, 1024, 1024) } else { const g = x.createRadialGradient(-120, -160, 40, 0, 0, 520); g.addColorStop(0, '#fffdf6'); g.addColorStop(1, '#efe3c8'); x.fillStyle = g; x.fillRect(-512, -512, 1024, 1024) }
      aro(462, 100, relieve ? '#777' : '#173a86'); aro(404, 12, relieve ? '#eee' : '#d8a93f'); aro(506, 14, relieve ? '#eee' : '#d8a93f')
      x.fillStyle = relieve ? '#ddd' : '#e9c870'; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832; x.beginPath(); x.arc(Math.cos(a) * 460, Math.sin(a) * 460, i % 5 ? 7 : 14, 0, 7); x.fill() }
      // gota con el color real de la cerveza
      x.fillStyle = relieve ? '#bbb' : hex; x.beginPath(); x.moveTo(0, -352); x.bezierCurveTo(52, -285, 58, -262, 58, -240); x.arc(0, -240, 58, 0, Math.PI); x.bezierCurveTo(-58, -262, -52, -285, 0, -352); x.fill()
      x.fillStyle = relieve ? '#fff' : '#14254d'; x.textAlign = 'center'; x.textBaseline = 'middle'
      const w = nombre.trim().split(/\s+/); let mejor = { s: 0, l: [nombre] }
      for (let n = 1; n <= Math.min(4, w.length); n++) { const l: string[] = Array(n).fill(''), total = w.join(' ').length / n; let i = 0; for (const p of w) { if (i < n - 1 && l[i] && l[i].length + p.length / 2 > total) i++; l[i] = (l[i] + ' ' + p).trim() } const ls = l.filter(Boolean)
        for (let s = 230; s > mejor.s; s -= 4) { x.font = `800 ${s}px "Figtree Variable", system-ui, sans-serif`; const ok = ls.every((q, j) => { const y = 30 + (j - (ls.length - 1) / 2) * s * 0.98, far = Math.max(Math.abs(y - s * 0.38), Math.abs(y + s * 0.38)); return y - s * 0.4 > -165 && y + s * 0.4 < 232 && far < 380 && x.measureText(q).width / 2 < Math.sqrt(380 ** 2 - far ** 2) }); if (ok) { mejor = { s, l: ls }; break } } }
      const s = mejor.s || 60; x.font = `800 ${s}px "Figtree Variable", system-ui, sans-serif`; mejor.l.forEach((q, j) => x.fillText(q, 0, 30 + (j - (mejor.l.length - 1) / 2) * s * 0.98, 700))
      x.font = '700 74px "Figtree Variable", system-ui, sans-serif'; x.fillStyle = relieve ? '#ddd' : '#173a86'; x.fillText(`${abv.toLocaleString('es-ES', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} % vol.`, 0, 300)
      const r = new THREE.CanvasTexture(c); r.anisotropy = 8; if (!relieve) r.colorSpace = THREE.SRGBColorSpace; return r
    }; return [pintar(false), pintar(true)] as const
  }, [nombre, abv, hex, fuente]); useEffect(() => () => t.forEach(x => x.dispose()), [t]); return t
}
function Torre({ estado, nombre, abv, hex }: { estado: Estado; nombre: string; abv: number; hex: string }) {
  const M = mats(), man = useRef<THREE.Group>(null), [cara, relieve] = useMedalla(nombre, abv, hex)
  const g = useGeo(() => {
    const arco: [number, number][] = Array.from({ length: 14 }, (_, i) => { const a = i / 13 * Math.PI / 2; return [0.215 * Math.cos(a), 3.42 + 0.17 * Math.sin(a)] })
    return { base: torno([[0, 0], [0.47, 0], [0.485, 0.012], [0.485, 0.04], [0.47, 0.055], [0.30, 0.075], [0.25, 0.10], [0.232, 0.14]], 88, false), col: torno([[0.215, 0.12], [0.215, 3.42], ...arco], 88, false), aro: torno([[0.215, 0], [0.236, 0.008], [0.24, 0.03], [0.236, 0.052], [0.215, 0.06]], 88, false),
      vast: torno([[0.10, 0], [0.13, 0.004], [0.135, 0.03], [0.09, 0.05], [0.07, 0.07], [0.062, 0.12], [0.062, 0.32], [0.085, 0.34], [0.085, 0.42]], 48, false),
      cuerpo: torno([[0.066, 0], [0.080, 0.004], [0.084, 0.02], [0.078, 0.04], [0.070, 0.06], [0.074, 0.18], [0.088, 0.28], [0.108, 0.33], [0.112, 0.36], [0.112, 0.50], [0.104, 0.52], [0.092, 0.53], [0.092, 0.58], [0.075, 0.60], [0.05, 0.62], [0, 0.625]], 64, false), hueco: new THREE.CylinderGeometry(0.062, 0.062, 0.02, 32),
      mango: torno([[0, 0], [0.046, 0], [0.052, 0.03], [0.05, 0.08], [0.062, 0.18], [0.082, 0.34], [0.088, 0.46], [0.07, 0.58], [0.05, 0.64], [0, 0.66]], 56), virola: torno([[0.03, 0], [0.056, 0.005], [0.06, 0.03], [0.06, 0.09], [0.054, 0.11], [0.04, 0.12]], 40, false),
      caja: torno([[0, -0.055], [0.40, -0.055], [0.455, -0.04], [0.47, 0], [0.462, 0.032], [0.445, 0.044], [0.43, 0.036], [0.425, 0.022], [0, 0.022]], 96, false), lente: torno(Array.from({ length: 12 }, (_, i): [number, number] => [0.43 * Math.cos(i / 11 * Math.PI / 2), 0.024 + 0.05 * Math.sin(i / 11 * Math.PI / 2)]), 72, false), rejilla: new THREE.BoxGeometry(1.7, 0.025, 0.035) }
  }, [])
  const resina = useMemo(() => { const m = M.cristal.clone(); m.envMapIntensity = 0.2; m.roughness = 0.04; return m }, [M])
  useFrame((_, dt) => { const m = man.current; if (m) m.rotation.x += ((estado.current.abierto ? 0.40 : -0.05) - m.rotation.x) * (still ? 1 : 1 - Math.exp(-dt * 10)) })
  return <group position={[0, 0, -0.62]}>
    <Z g={g.base} m={M.pulido} /><Z g={g.col} m={M.pulido} />{[0.13, 2.86, 3.32].map(y => <Z key={y} g={g.aro} m={y === 0.13 ? M.pulido : M.laton} position-y={y} />)}{[0, 1, 2, 3, 4, 5].map(i => <Z key={i} g={G.hex} m={M.pulido} position={[Math.sin(i * 1.047 + 0.5) * 0.4, 0.07, Math.cos(i * 1.047 + 0.5) * 0.4]} scale={[0.03, 0.02, 0.03]} />)}
    <Z g={g.vast} m={M.pulido} rotation-x={Math.PI / 2} position={[0, 3.12, 0.2]} /><Z g={g.cuerpo} m={M.pulido} position={[0, CANO - 0.01, 0.62]} /><mesh geometry={g.hueco} material={M.negro} position={[0, CANO - 0.003, 0.62]} />
    <group ref={man} userData={{ mueve: true }} position={[0, CANO + 0.6, 0.62]}><Z g={g.virola} m={M.laton} /><Z g={g.mango} m={M.esmalte} position-y={0.1} />
      <group position={[0, 1.02, 0.05]} rotation-x={-0.04}><Z g={g.caja} m={M.laton} rotation-x={Math.PI / 2} /><mesh geometry={G.disco} position-z={0.024} scale={0.427} receiveShadow><meshPhysicalMaterial map={cara} bumpMap={relieve} bumpScale={ligero ? 1.5 : 3} roughness={0.35} clearcoat={ligero ? 0 : 0.8} clearcoatRoughness={0.08} /></mesh><mesh geometry={g.lente} material={resina} rotation-x={Math.PI / 2} /></group></group>
    <Z g={G.caja} m={M.acero} position={[0, 0.035, 0.78]} scale={[1.9, 0.07, 1.42]} /><Z g={G.caja} m={M.negro} position={[0, 0.072, 0.78]} scale={[1.76, 0.004, 1.28]} />
    {Array.from({ length: 15 }, (_, i) => <Z key={i} g={g.rejilla} m={M.pulido} position={[0, 0.088, 0.2 + i * 0.083]} />)}{[-0.6, 0, 0.6].map(x => <Z key={x} g={G.caja} m={M.pulido} position={[x, 0.08, 0.78]} scale={[0.03, 0.02, 1.26]} />)}
  </group>
}
/** Disco con anillos suficientes para deformar la superficie de la espuma */
function disco() { const A = ligero ? 40 : 88, B = ligero ? 56 : 128, p = [0, 0, 0], ix: number[] = []; for (let i = 1; i <= A; i++) for (let j = 0; j < B; j++) { const r = (i / A) ** 0.85, a = j / B * 6.28318; p.push(Math.sin(a) * r, 0, Math.cos(a) * r) } for (let j = 0; j < B; j++) ix.push(0, 1 + j, 1 + (j + 1) % B); for (let i = 0; i < A - 1; i++) for (let j = 0; j < B; j++) { const a = 1 + i * B + j, b = 1 + i * B + (j + 1) % B; ix.push(a, a + B, b, b, a + B, b + B) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix); return g }

function Copa({ q, modo, estado, haze }: { q: Tirada; modo: Vaso; estado: Estado; haze: number }) {
  const hex = q.hex, u = useMemo<U>(crearU, []), gl = useThree(s => s.gl)
  const m = useMemo(() => { const gota = liquido(hex, 0.08, haze); gota.attenuationDistance = 0.3; return { cerveza: matCerveza(hex, haze, u), espuma: matEspuma(u), techo: matTecho(u), chorro: matChorro(hex, haze, u), lamina: matLamina(hex, haze, u), encaje: matEncaje(u), vaso: matVaso(u), canto: matCanto(u), fondo: vidrio(), gota, sup: new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.08 }) } }, [hex, haze, u])
  useEffect(() => () => Object.values(m).forEach(x => x.dispose()), [m])
  useMemo(() => { const c = new THREE.Color(hex), l = c.getHSL({ h: 0, s: 0, l: 0 }).l; u.uCol.value.copy(c); u.uCre.value.set('#fbf1dc').lerp(new THREE.Color('#c79a63'), clamp((0.30 - l) * 4.2, 0, 1)); u.uHaze.value = haze }, [hex, haze, u])
  u.uGas.value = q.burbujas; u.uEnc.value = q.encaje; u.uFrio.value = q.condensa
  const perfil = (f: number, a: number, b: number): [number, number][] => Array.from({ length: 34 }, (_, i) => { const y = a + (b - a) * i / 33; return [gr(y) * f, y] })
  const g = useGeo(() => ({ fuera: torno([[gr(0) * 0.96, 0.0], [gr(0) * 1.06, 0.03], ...perfil(1.075, 0.07, GH + 0.12), [gr(GH) * 1.068, GH + 0.137], [gr(GH) * 1.045, GH + 0.142], [gr(GH) * 1.022, GH + 0.137]], 96, false), dentro: torno([[0, FONDO - 0.03], [gr(FONDO) * 0.8, FONDO - 0.025], ...perfil(0.995, FONDO + 0.01, GH + 0.12)], 96, false), fondo: torno([[0, 0.02], [gr(0) * 0.95, 0.015], [gr(0) * 1.04, 0.04], [gr(0.12) * 1.06, 0.12], [gr(0.17) * 0.96, 0.17], [0, 0.165]], 72, false), chorro: new THREE.CylinderGeometry(1, 1, 1, ligero ? 14 : 24, ligero ? 48 : 110, true), techo: disco() }), [])
  const r = { vaso: useRef<THREE.Group>(null), body: useRef<THREE.Mesh>(null), esp: useRef<THREE.Mesh>(null), techo: useRef<THREE.Mesh>(null), sup: useRef<THREE.Mesh>(null), ch: useRef<THREE.Mesh>(null), lam: useRef<THREE.Mesh>(null), enc: useRef<THREE.Mesh>(null) }
  const L = useRef({ y: 0, yf: 0, golpe: 0, a: 0, va: 0, ab: 0, fr: CANO, vf: 10, cola: CANO, vc: 10, tc: 99, toca: 0, sx: 0, vx: 0, sz: 0, vz: 0, lleno: 0, dx: 0, xg: 0, acl: 0, tb: 0, edad: 0, antes: false, hb: FONDO })
  useFrame(({ clock }, dt0) => {
    const dt = Math.min(dt0, 0.05), l = L.current, v = r.vaso.current; if (!v) return; if (!still) estado.current = avanzar(estado.current, q, modo, dt)
    const e = estado.current, a = e.incl * 0.72, sin = Math.sin(a), cos = Math.cos(a), t = clock.elapsedTime
    v.rotation.z = a; v.position.set(sin * 1.72, 0.1 + sin * 0.5, 0); v.updateWorldMatrix(true, false); u.uInv.value.copy(v.matrixWorld).invert()
    const va = (a - l.a) / Math.max(dt, 0.001), acc = (va - l.va) / Math.max(dt, 0.001); if (Math.abs(a - l.a) > 0.002) gl.shadowMap.needsUpdate = true; l.va = va; l.a = a
    if (e.beer < 1 && !e.abierto) { l.acl = 0; l.tb = 0; l.edad = 0; l.sx = l.vx = 0 }
    // balanceo del líquido: un muelle amortiguado que empujan el giro del vaso y el chorro
    const paso = dt / 2; for (let i = 0; i < 2; i++) { l.vx += (-95 * l.sx - 2.6 * l.vx - clamp(acc, -40, 40) * 0.05 + (l.toca ? Math.sin(t * 13) * 1.1 : 0)) * paso; l.sx = clamp(l.sx + l.vx * paso, -0.2, 0.2); l.vz += (-110 * l.sz - 2.8 * l.vz + (l.toca ? Math.sin(t * 17.3) * 0.9 : 0)) * paso; l.sz = clamp(l.sz + l.vz * paso, -0.15, 0.15) }
    const medio = (h: number) => v.position.y + h * cos - (a > 0.02 ? sin * 0.12 : 0), hb = altura(e.beer), hf = altura(e.beer + e.foam), y = medio(hb), yf = medio(hf), xc = v.position.x - sin * hf; l.y = y; l.yf = yf; l.hb = hb; l.lleno = e.beer / CAPACIDAD; l.dx = v.position.x
    // dónde toca el chorro: la pared baja del vaso inclinado o la superficie
    let pared = -9, hp = FONDO; l.xg = 0; if (a > 0.05) for (let h = GH; h > FONDO; h -= 0.02) { const px = v.position.x - sin * h - cos * gr(h) * 0.96, py = v.position.y + h * cos - sin * gr(h) * 0.96; if (px < 0) { pared = py; hp = h } if (py > y) l.xg = px } if (y >= pared) l.xg = 0
    const hay = e.foam > 1, sup = Math.max(y, v.position.y + FONDO * cos); l.golpe = Math.max(hay ? yf - 0.05 : sup, pared)
    // el frente del chorro cae al abrir; al cerrar se afina, se corta y cae la cola
    if (e.abierto) { if (!l.antes) { l.fr = CANO; l.vf = 10; l.cola = CANO; l.vc = 10; l.ab = 0.5; l.tc = 0 } l.ab += (1 - l.ab) * (1 - Math.exp(-dt * 16)); l.fr = Math.max(l.golpe, l.fr - l.vf * dt); l.vf += GRAV * dt; l.tc = 0 } else { l.tc += dt; if (l.tc > 0.10) { l.cola -= l.vc * dt; l.vc += GRAV * dt } l.ab = Math.max(0.28, l.ab - dt * 5.5); l.fr = Math.max(l.golpe, Math.min(l.fr, l.cola)) } l.antes = e.abierto
    const cae = !still && l.cola > l.golpe + 0.02 && l.cola > l.fr + 0.01; l.toca = cae && l.fr <= l.golpe + 0.01 ? 1 : 0
    if (r.ch.current) r.ch.current.visible = cae; u.uCh.value.set(l.cola, l.fr, l.ab, 0)
    const fz = u.uGol.value; fz.x = l.xg; fz.y = 0; fz.z += ((l.toca ? l.ab : 0) - fz.z) * (1 - Math.exp(-dt * (l.toca ? 12 : 3.2))); fz.w += ((l.toca ? Math.min(1.15, 0.3 + (hb - FONDO) * 0.85) : 0.2) - fz.w) * (1 - Math.exp(-dt * 2.5)); u.uPend.value = Math.tan(a) * 0.9
    if (e.abierto) { l.tb += (0.3 + 0.7 * q.burbujas - l.tb) * (1 - Math.exp(-dt * 1.6)); l.acl = 0; l.edad = Math.max(0, l.edad - dt) } else { l.acl = Math.min(1.35, l.acl + dt / (q.aclara * 1.5)); l.tb *= Math.exp(-dt / (q.aclara * 3)); l.edad = Math.min(1, l.edad + dt / (q.mitad * 0.9)) }
    if (still) { l.tb = 0.05; l.acl = 1.3; l.edad = 0.12; fz.z = 0 }
    u.uT.value = still ? 3 : t; u.uNiv.value.set(e.beer > 0.5 ? y : -9, l.sx, l.sz, xc); u.uYF.value = yf; u.uTurb.value = l.tb; u.uAcl.value = l.acl; u.uAlto.value = hb; u.uAg.value += ((l.toca ? 1 : Math.min(1, Math.abs(l.vx) * 0.8)) - u.uAg.value) * (1 - Math.exp(-dt * 4)); u.uEdad.value = l.edad; u.uMax.value = a < 0.05 && !e.abierto ? medio(Math.min(altura(e.max), GH + 0.08)) : -9
    u.uLam.value.set(hp, 0, l.toca && a > 0.05 && pared > y + 0.03 ? 1 : u.uLam.value.z * Math.exp(-dt * 5), 0)
    const ver = (x: THREE.Mesh | null, on: boolean) => { if (x) x.visible = on }; ver(r.body.current, e.beer > 1); ver(r.esp.current, hay); ver(r.lam.current, u.uLam.value.z > 0.03 && a > 0.03); ver(r.enc.current, !e.abierto && a < 0.05 && u.uMax.value > yf + 0.015)
    const plato = (x: THREE.Mesh | null, on: boolean, wy: number, h: number) => { if (!x) return; x.visible = on; const R = gr(clamp(h, FONDO, GH + 0.1)) * 0.992; x.position.set(v.position.x - sin * h, wy, 0); x.scale.set(R / Math.max(0.6, cos), 1, R); return R }
    const over = clamp(hf - (BORDE - 0.10), 0, 0.3) * (a < 0.12 ? 1 : 0), R = plato(r.techo.current, hay, Math.min(yf, medio(BORDE - 0.02)), hf); u.uRad.value = R ?? 0.5; u.uDomo.value = 0.03 + over * 0.95
    plato(r.sup.current, e.beer > 1 && !hay, y, hb)
  })
  const enVaso = (h: number, d: number, ang: number, o: THREE.Object3D) => o.position.set(L.current.dx + Math.sin(ang) * d - Math.sin(L.current.a) * h, 0.1 + h * Math.cos(L.current.a), Math.cos(ang) * d)
  return <>
    <mesh ref={r.ch} geometry={g.chorro} material={m.chorro} frustumCulled={false} castShadow={false} />
    <group ref={r.vaso}><mesh geometry={g.fondo} material={m.fondo} /><mesh ref={r.body} geometry={g.dentro} material={m.cerveza} castShadow /><mesh ref={r.esp} geometry={g.dentro} material={m.espuma} /><mesh ref={r.lam} geometry={g.dentro} material={m.lamina} scale={[0.985, 1, 0.985]} renderOrder={3} /><mesh ref={r.enc} geometry={g.dentro} material={m.encaje} renderOrder={4} /><mesh geometry={g.fuera} material={m.canto} renderOrder={5} /><mesh geometry={g.fuera} material={m.vaso} renderOrder={6} /></group>
    <mesh ref={r.techo} geometry={g.techo} material={m.techo} frustumCulled={false} receiveShadow /><mesh ref={r.sup} geometry={g.techo} material={m.sup} />
    {/* hilos de burbujas que nacen en puntos fijos del cristal y se aceleran y crecen al subir */}
    <Particles n={420} geo={G.burbuja} mat={burbuja()} on={() => L.current.lleno > 0.05 ? clamp(q.burbujas * 1.1, 0.05, 1) : 0} move={(i, t, o) => { const hilo = i % 26, col = i % 5 > 0, s = col ? hilo : i, w0 = (t * q.subida * (0.10 + rnd(s, 4) * 0.12) + (col ? Math.floor(i / 26) / 16 + rnd(hilo, 9) : rnd(i, 1))) % 1, w = w0 * (0.55 + 0.45 * w0), hs = L.current.hb, nace = col ? rnd(hilo, 8) ** 2 * 0.45 : 0, h = FONDO + 0.02 + (nace + (1 - nace) * w) * Math.max(0, hs - FONDO - 0.05), a = (col ? rnd(hilo, 2) : rnd(i, 2)) * 6.28 + Math.sin(h * 7 + s) * 0.018, d = (col ? (rnd(hilo, 7) > 0.45 ? 0.955 : 0.2 + 0.6 * rnd(hilo, 3)) : 0.3 + 0.65 * rnd(i, 3)) * gr(h) * 0.985; enVaso(h, d, a, o); o.scale.setScalar(L.current.a > 0.15 ? 0.0001 : 0.0024 + w * 0.0062 * (0.7 + rnd(s, 5) * 0.6)) }} />
    {/* salpicaduras */}
    <Particles n={34} geo={G.burbuja} mat={m.gota} on={() => L.current.toca ? clamp(1.1 - estado.current.foam / 70, 0.12, 1) : 0} move={(i, t, o) => { const T0 = 0.20 + rnd(i, 1) * 0.22, k = t / T0 + rnd(i, 2), c = Math.floor(k), s = (k - c) * T0, a = rnd(i + c * 7, 3) * 6.28, vh = 0.5 + rnd(i + c * 3, 4) * 1.9, vy = 3 + rnd(i + c * 5, 5) * 4.6; o.position.set(L.current.xg * 0 + Math.sin(a) * (vh * s + 0.05), L.current.golpe + 0.02 + vy * s - GRAV / 2 * s * s, Math.cos(a) * (vh * s + 0.05)); const z = o.position.y < L.current.golpe - 0.01 ? 0.0001 : 0.005 + rnd(i, 6) ** 2 * 0.013; o.scale.set(z, z * 1.15, z) }} />
    {/* últimas gotas al cerrar: se hinchan en la boca, se sueltan y caen */}
    <Particles n={9} geo={G.burbuja} mat={m.gota} on={() => L.current.tc > 0.2 && L.current.tc < 6 && !still ? 1 : 0} move={(i, _t, o) => { const T0 = [0.42, 0.62, 0.95, 1.5, 2.4, 3.9, 5.2, 99, 99][i], s = L.current.tc - T0, z = 0.034 - i * 0.002; if (s < -0.5 - i * 0.1) { o.scale.setScalar(0.0001); return } if (s < 0) { const k = clamp(1 + s / (0.5 + i * 0.1), 0, 1); o.position.set(0, CANO - 0.012 - k * k * 0.028, 0); o.scale.set(z * k, z * k * (1 + 0.5 * k), z * k) } else { const y = CANO - 0.04 - GRAV / 2 * s * s; o.position.set(0, y, 0); const st = Math.min(0.9, s * 5); o.scale.set(z * (1 - st * 0.18), z * (1.2 + st * 0.5), z * (1 - st * 0.18)); if (y < L.current.golpe) o.scale.setScalar(0.0001) } }} />
  </>
}
const Sombra = () => <mesh rotation-x={-Math.PI / 2} position={[0, 0.006, 0.05]} scale={[1.35, 1.1, 1]} material={mats().sombra}><circleGeometry args={[1, 48]} /></mesh>
/** Encuadre: primero el grifo entero con su medalla; al llenarse, se acerca despacio al vaso */
function Camara({ estado, orden, cerca }: { estado: Estado; orden: number; cerca: boolean }) {
  const { camera, size, controls, invalidate } = useThree(), libre = useRef(false), ya = useRef(false), T = useMemo(() => new THREE.Vector3(), []), Pp = useMemo(() => new THREE.Vector3(), []), b = useRef(0)
  useEffect(() => { libre.current = false; invalidate() }, [orden, cerca, invalidate]); useEffect(() => { ya.current = false; invalidate() }, [size, controls, invalidate])
  useEffect(() => { const c = controls as unknown as THREE.EventDispatcher<{ start: object }> | null, f = () => { libre.current = true }; c?.addEventListener('start', f); return () => c?.removeEventListener('start', f) }, [controls])
  useFrame((_, dt) => {
    const c = controls as unknown as { target: THREE.Vector3; update(): void } | null; if (!c || (libre.current && ya.current)) return; const obj = cerca ? 1 : 0; void estado
    b.current += (obj - b.current) * (ya.current && !still ? 1 - Math.exp(-Math.min(dt, 0.1) * 2.6) : 1); const k = b.current, half = Math.tan(THREE.MathUtils.degToRad(17)), asp = size.width / size.height, tall = 5.15 + (2.95 - 5.15) * k, wide = 2.9 + (2.25 - 2.9) * k, d = Math.max(tall / 2 / half, wide / 2 / (half * asp)) + 0.4
    T.set(0.10 - 0.06 * k, 2.36 + (1.12 - 2.36) * k, 0); Pp.set(0.95 - 0.35 * k, T.y + 0.22 + 0.42 * k, d); camera.position.copy(Pp); c.target.copy(T); c.update(); ya.current = true
  }); return null
}
function Escena({ q, modo, haze, nombre, abv, estado, orden, cerca }: { q: Tirada; modo: Vaso; haze: number; nombre: string; abv: number; estado: Estado; orden: number; cerca: boolean }) {
  use(cargarGrifo())
  return <><Estudio mueble={false} lejos /><Fundir k="torre"><Torre estado={estado} nombre={nombre} abv={abv} hex={q.hex} /></Fundir><Sombra /><Copa q={q} modo={modo} estado={estado} haze={haze} />
    <OrbitControls makeDefault enablePan={false} enableZoom={false} minPolarAngle={1.0} maxPolarAngle={1.6} minAzimuthAngle={-0.8} maxAzimuthAngle={0.9} rotateSpeed={0.6} /><Camara estado={estado} orden={orden} cerca={cerca} /></>
}
export default memo(function Tirador({ q, modo, haze, nombre, abv, orden, cerca, onEstado }: { cerca: boolean; q: Tirada; modo: Vaso; haze: number; nombre: string; abv: number; orden: { n: number; que: 'abrir' | 'cerrar' | 'vaciar' }; onEstado: (e: EstadoVaso) => void }) {
  const estado = useRef<EstadoVaso>(still ? servida(q, modo, 14).e : vasoVacio())
  useEffect(() => { if (still) { estado.current = orden.que === 'vaciar' ? vasoVacio() : servida(q, modo, 14).e; return } if (orden.que === 'vaciar') estado.current = vasoVacio(); else if (orden.que === 'cerrar') estado.current = { ...estado.current, abierto: false }; else if (orden.n) estado.current = { ...(estado.current.beer + estado.current.foam >= CAPACIDAD * 0.9 ? vasoVacio() : estado.current), abierto: true } }, [orden, still ? q : 0, still ? modo : 0])
  useEffect(() => { const t = setInterval(() => onEstado(estado.current), ligero ? 250 : 120); return () => clearInterval(t) }, [onEstado])
  return <Lienzo poster={foto('grifo')}><Escena q={q} modo={modo} haze={haze} nombre={nombre} abv={abv} estado={estado} orden={orden.n} cerca={cerca} /></Lienzo>
})
