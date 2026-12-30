import { useFrame, type ThreeElements } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Recipe, Result } from '../../../engine/src/index'
import { levels } from '../levels'
import { arco, cebada, conHueco, flor, marco, panel, remaches, rnd, torno, tornillos, tubo } from './formas'
import { ligero } from './calidad'
import { still } from './Lienzo'
import { luzPara } from './color'
import { liquido, mats } from './materiales'
import * as T from './texturas'
export const clamp = THREE.MathUtils.clamp
export type Live = React.MutableRefObject<ReturnType<typeof levels>>
type Mat = THREE.Material
export function useGeo<X extends Record<string, THREE.BufferGeometry>>(f: () => X, deps: unknown[]) { const g = useMemo(f, deps); useEffect(() => () => Object.values(g).forEach(x => x.dispose()), [g]); return g }
/** Mosto o cerveza dentro de un equipo. La mayor parte de su luz es propia, calculada para verse del color de la ficha;
 * el resto llega de detrás, para que se sigan viendo el grano y las burbujas */
export const useLiquido = (hex: string, grosor: number, turbio: number, propia: number) => { const m = useMemo(() => {
  const medio = liquido(hex, grosor, turbio), [r, g, b] = luzPara(hex)
  medio.attenuationDistance = grosor * 0.75
  medio.roughness = 0.13 + turbio * 0.021
  medio.envMapIntensity = 0.19
  medio.emissive.setRGB(r, g, b, THREE.LinearSRGBColorSpace); medio.emissiveIntensity = ligero ? 0.95 : propia
  if (ligero) { medio.color.set('#000000'); medio.opacity = 0.86 }
  return medio
}, [hex, grosor, turbio, propia]); useEffect(() => () => m.dispose(), [m]); return m }
/** Pieza opaca: da y recibe sombra */
const FIJO = { fijo: true }, MUEVE = { mueve: true }
export const Z = ({ g, m, ...p }: { g: THREE.BufferGeometry; m: Mat } & Omit<ThreeElements['mesh'], 'geometry' | 'material'>) => <mesh geometry={g} material={m} castShadow receiveShadow userData={FIJO} {...p} />
export const G = { cil: new THREE.CylinderGeometry(1, 1, 1, ligero ? 28 : 40), caja: new THREE.BoxGeometry(1, 1, 1), bola: new THREE.SphereGeometry(1, 20, 14), disco: new THREE.CircleGeometry(1, 64), toro: new THREE.TorusGeometry(1, 0.2, 10, 36), hex: new THREE.CylinderGeometry(1, 1, 1, 6), plano: new THREE.PlaneGeometry(1, 1), burbuja: new THREE.IcosahedronGeometry(1, 1), cebada: cebada(), flor: flor(), aro: new THREE.TorusGeometry(1, 0.035, ligero ? 8 : 12, ligero ? 48 : 80) }

export function Particles({ n: total, geo, mat, on, move, sombra }: { n: number; geo: THREE.BufferGeometry; mat: Mat; sombra?: boolean; on: () => number; move: (i: number, t: number, o: THREE.Object3D) => void }) {
  const n = ligero ? Math.ceil(total * 0.55) : total, ref = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), [])
  useFrame(({ clock }) => { const m = ref.current; if (!m) return; const k = on(); m.visible = k > 0.02; if (!m.visible) return; m.count = Math.max(1, Math.round(n * Math.min(1, k))); for (let i = 0; i < m.count; i++) { o.scale.setScalar(1); o.rotation.set(0, 0, 0); move(i, still ? i * 0.37 : clock.elapsedTime, o); o.updateMatrix(); m.setMatrixAt(i, o.matrix) } m.instanceMatrix.needsUpdate = true })
  return <instancedMesh ref={ref} args={[geo, mat, n]} frustumCulled={false} castShadow={sombra} receiveShadow={sombra} />
}
/** Vapor con textura de humo, siempre de cara a la cámara */
export function Vapor({ n, r, y, alto, tam, fuerza, on }: { n: number; r: number; y: number; alto: number; tam: number; fuerza: number; on: () => number }) {
  const g = useRef<THREE.Group>(null), map = T.vapor()
  useFrame(({ clock }) => { const k = on(); g.current?.children.forEach((c, i) => { const s = c as THREE.Sprite, t = still ? i * 0.53 : clock.elapsedTime, q = (t * (0.1 + rnd(i, 5) * 0.05) + rnd(i, 1)) % 1; s.visible = k > 0.03; s.position.set((rnd(i, 2) - 0.5) * r + Math.sin(t * 0.7 + i) * 0.16 * q, y + q * alto, (rnd(i, 3) - 0.5) * r); s.scale.setScalar(tam * (0.45 + q * 1.5)); const m = s.material as THREE.SpriteMaterial; m.opacity = fuerza * k * Math.sin(Math.PI * q) ** 1.2; m.rotation = i + q * 1.4 }) })
  return <group ref={g}>{Array.from({ length: n }, (_, i) => <sprite key={i}><spriteMaterial map={map} transparent depthWrite={false} color="#ffffff" /></sprite>)}</group>
}
/** Culo macizo del vaso */
export const vidrio = () => ligero ? new THREE.MeshPhysicalMaterial({ color: '#e8f2f7', transparent: true, opacity: 0.35, roughness: 0.03 }) : new THREE.MeshPhysicalMaterial({ transmission: 1, thickness: 0.36, ior: 1.52, roughness: 0.028, attenuationColor: '#adbcb6', attenuationDistance: 0.74, color: '#dce8e5' })
export const burbuja = () => (blanca ??= new THREE.MeshStandardMaterial({ color: '#fffdf4', roughness: 0.25, emissive: '#fff6df', emissiveIntensity: 0.25 })); let blanca: THREE.MeshStandardMaterial | undefined
function Liquido({ r, h, m, level, onda }: { r: number; h: number; m: Mat; level: () => number; onda?: () => number }) {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => { const q = ref.current; if (!q) return; const k = clamp(level(), 0, 1); q.visible = k > 0.004; q.scale.set(r, Math.max(0.001, k * h * (1 + (still ? 0 : (onda?.() ?? 0) * Math.sin(clock.elapsedTime * 9) * 0.006))), r); q.position.y = 0.06 + q.scale.y / 2 })
  return <mesh ref={ref} geometry={G.cil} material={m} />
}
/** Charco en la encimera si algo no cabe */
const Spill = ({ on, r, m }: { on: boolean; r: number; m: Mat }) => on ? <mesh position={[0.15, 0.012, r * 0.95]} rotation-x={-Math.PI / 2} scale={[r * 1.35, r * 0.6, 0.02]} geometry={G.bola} material={m} /> : null
function Termometro({ t, max, R, a, y, s = 0.19 }: { t: number; max: number; R: number; a: number; y: number; s?: number }) {
  const M = mats(), tex = useMemo(() => T.termometro(t, max), [Math.round(t), max]); useEffect(() => () => tex.dispose(), [tex])
  return <group rotation-y={a} position-y={y}><group position-z={R} rotation-y={-a * 0.54}>
    <Z g={G.hex} m={M.laton} rotation-x={Math.PI / 2} position-z={.066} scale={[.072,.055,.072]} />
    <Z g={G.cil} m={M.negro} rotation-x={Math.PI / 2} position-z={.182} scale={[s*.96,.011,s*.96]} />
    <Z g={G.cil} m={M.pulido} rotation-x={Math.PI / 2} position-z={0.06} scale={[0.05, 0.16, 0.05]} /><Z g={G.cil} m={M.pulido} rotation-x={Math.PI / 2} position-z={0.15} scale={[s, 0.07, s]} /><mesh geometry={G.disco} position-z={0.188} scale={s * 0.9}><meshStandardMaterial map={tex} roughness={0.76} envMapIntensity={0.32} /></mesh><Z g={G.toro} m={M.pulido} position-z={0.188} scale={[s * 0.93, s * 0.93, s * 0.6]} /><mesh geometry={G.disco} position-z={0.2} scale={s * 0.9}><meshStandardMaterial transparent opacity={0.085} roughness={.28} depthWrite={false} /></mesh></group></group>
}
/** Válvula de bola con espiga para la manguera */
function Valvula({ R, y, a = 0, color = 'azul' }: { R: number; y: number; a?: number; color?: 'azul' | 'rojo' }) {
  const M = mats()
  return <group rotation-y={a} position-y={y}><group position-z={R}>
    <Z g={G.aro} m={M.goma} position-z={.059} scale={[.115,.115,.24]} />
    <Z g={G.aro} m={M.laton} position-z={.35} scale={[.071,.071,.19]} />
    <Z g={G.cil} m={M.acero} rotation-x={Math.PI / 2} position-z={0.03} scale={[0.12, 0.05, 0.12]} /><Z g={G.hex} m={M.pulido} rotation-x={Math.PI / 2} position-z={0.1} scale={[0.09, 0.1, 0.09]} />
    <Z g={G.bola} m={M.pulido} position-z={0.21} scale={[0.1, 0.1, 0.11]} /><Z g={G.hex} m={M.pulido} rotation-x={Math.PI / 2} position-z={0.32} scale={[0.082, 0.08, 0.082]} />
    {[0.38, 0.42, 0.46].map((z, i) => <Z key={z} g={G.cil} m={M.pulido} rotation-x={Math.PI / 2} position-z={z} scale={[0.056 - i * 0.004, 0.03, 0.056 - i * 0.004]} />)}<Z g={G.cil} m={M.negro} rotation-x={Math.PI / 2} position-z={0.478} scale={[0.03, 0.002, 0.03]} />
    <Z g={G.cil} m={M.pulido} position={[0, 0.12, 0.21]} scale={[0.028, 0.08, 0.028]} /><Z g={G.caja} m={M.pulido} position={[0.06, 0.165, 0.21]} scale={[0.2, 0.014, 0.05]} /><Z g={G.cil} m={M[color]} rotation-z={Math.PI / 2} position={[0.21, 0.165, 0.21]} scale={[0.028, 0.2, 0.034]} /><Z g={G.hex} m={M.pulido} position={[0, 0.183, 0.21]} scale={[0.026, 0.024, 0.026]} />
  </group></group>
}
/** Recipiente con visor de cristal atornillado, aros y patas */
function Cuba({ R, h, mat, dentro, aro, base = true, patas = true }: { R: number; h: number; mat: Mat; dentro: Mat; aro: Mat; base?: boolean; patas?: boolean }) {
  const M = mats(), A = 0.6, w0 = h * 0.2, w1 = h * 0.9, W = A * 2 * R - 0.06, H = w1 - w0 - 0.04, y = (w0 + w1) / 2
  const g = useGeo(() => ({ fuera: conHueco(R, h, A, w0, w1), dentro: arco(R * 0.965, 0.02, h, A * 0.96, Math.PI * 2 - A * 0.96), bajo: arco(R * 0.965, 0.02, w0, -A, A), alto: arco(R * 0.965, w1, h, -A, A), marco: marco(R, W - 0.12, H - 0.12, y, 0.165, 0.035), junta: marco(R - .012, W - .12, H - .12, y, .209, .014), vis: tornillos(R, W - 0.12, H - 0.12, y, 0.165, 0.035, 22), cristal: arco(R * 0.995, w0 + 0.03, w1 - 0.03, -A, A) }), [R, h])
  return <group><Z g={g.fuera} m={mat} /><mesh geometry={g.dentro} material={dentro} /><mesh geometry={g.bajo} material={dentro} /><mesh geometry={g.alto} material={dentro} /><Z g={g.junta} m={M.goma} /><Z g={g.marco} m={M.pulido2} /><Z g={g.vis} m={M.acero} /><mesh geometry={g.cristal} material={M.cristal} renderOrder={5} />
    {/* Uniones soldadas, aro de estanqueidad y escala grabada en el visor. */}
    {[.103, h - .058].map(altura => <Z key={altura} g={G.aro} m={aro} rotation-x={Math.PI/2} position-y={altura} scale={[R, R, .22]} />)}
    <Z g={G.aro} m={M.goma} rotation-x={Math.PI/2} position-y={h - .038} scale={[R, R, .24]} />
    <group rotation-y={-.315}>
      {Array.from({ length: 21 }, (_, i) => <Z key={i} g={G.caja} m={M.negro}
        position={[i % 5 ? 0 : .017, y + (i - 10) * (H - .46) / 20, R * .997]}
        scale={[i % 5 ? .036 : .07, i % 5 ? .004 : .007, .004]} />)}
    </group>
    <Z g={G.cil} m={mat} position-y={0.03} scale={[R, 0.05, R]} /><Z g={G.aro} m={aro} rotation-x={Math.PI / 2} position-y={h} scale={[R * 0.99, R * 0.99, 1.3]} />{base && <Z g={G.aro} m={aro} rotation-x={Math.PI / 2} position-y={0.05} scale={[R * 1.005, R * 1.005, 1.1]} />}
    {patas && <Z g={G.cil} m={M.goma} position-y={.014} scale={[R*.975, .028, R*.975]} />}
    {patas && [0.9, 2.5, 3.8, 5.4].map(a => <Z key={a} g={G.cil} m={M.goma} position={[Math.sin(a) * R * 0.85, 0.015, Math.cos(a) * R * 0.85]} scale={[0.09, 0.03, 0.09]} />)}</group>
}
const Asas = ({ R, y, m }: { R: number; y: number; m: Mat }) => { const g = useGeo(() => ({ a: tubo([[0, 0.13, 0], [0.16, 0.13, 0], [0.16, -0.13, 0], [0, -0.13, 0]], 0.026, 0.07) }), []); return <>{[Math.PI / 2, -Math.PI / 2].map(a => <group key={a} rotation-y={a - Math.PI / 2} position-y={y}><group position-x={R}><Z g={g.a} m={m} /><Z g={G.cil} m={m} rotation-z={Math.PI / 2} position-y={0.13} scale={[0.055, 0.02, 0.055]} /><Z g={G.cil} m={m} rotation-z={Math.PI / 2} position-y={-0.13} scale={[0.055, 0.02, 0.055]} /></group></group>)}</> }

export function Mill({ r, live }: { r: Recipe; live: Live }) {
  const M = mats(), k = clamp((r.equipment.hopperL / 7) ** (1 / 3), 0.6, 2), top = 0.72 * k, bot = 0.2, h = 1.12 * k, y0 = 1.98, d = 0.62
  const tono = useMemo(() => { const g = r.grains.reduce((s, x) => s + x.kg, 0) || 1, e = r.grains.reduce((s, x) => s + x.kg * Math.min(400, x.item.ebc), 0) / g; return new THREE.Color('#ffffff').lerp(new THREE.Color('#5a321c'), clamp(e / 130, 0, 0.9)) }, [r.grains])
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), []), [masa, suelto] = useMemo(() => { const a = M.grano.clone(); a.color.copy(tono).multiplyScalar(0.72); a.clippingPlanes = [plane]; const b = new THREE.MeshStandardMaterial({ color: new THREE.Color('#c99a56').multiply(tono), roughness: 0.7 }); return [a, b] }, [tono, plane, M])
  useEffect(() => () => { masa.dispose(); suelto.dispose() }, [masa, suelto])
  const g = useGeo(() => {
    const p = (x: number, z: number, t: number, f = 1) => { const s = (bot + (top - bot) * t) * f; return new THREE.Vector3(x * s, y0 + h * t, z * s * (t ? d / 0.62 * 0.86 : 1)) }, lado = (a: number[], b: number[], f = 1) => panel(p(a[0], a[1], 0, f), p(b[0], b[1], 0, f), p(b[0], b[1], 1, f), p(a[0], a[1], 1, f)), c = [[-1, 1], [1, 1], [1, -1], [-1, -1]]
    const w = top * 1.0, z = top * 0.86, borde = tubo([[0, y0 + h, z], [w, y0 + h, z], [w, y0 + h, -z], [-w, y0 + h, -z], [-w, y0 + h, z], [0.001, y0 + h, z]], 0.024, 0.05)
    const canto = (x: number, zz: number) => tubo([p(x, zz, 0).toArray() as [number, number, number], p(x, zz, 1).toArray() as [number, number, number]], 0.017)
    return { frente: lado(c[0], c[1]), der: lado(c[1], c[2]), atras: lado(c[2], c[3]), izq: lado(c[3], c[0]), g0: lado(c[0], c[1], 0.965), g1: lado(c[1], c[2], 0.965), g2: lado(c[2], c[3], 0.965), g3: lado(c[3], c[0], 0.965), borde, c0: canto(-1, 1), c1: canto(1, 1), c2: canto(1, -1), c3: canto(-1, -1),
      rod: new THREE.CylinderGeometry(0.19, 0.19, 0.62, 56), cubo: torno([[0, 0.02], [0.3, 0.02], [0.315, 0.05], [0.4, 0.6], [0.425, 0.62], [0.41, 0.635], [0.385, 0.6], [0.3, 0.06], [0, 0.05]], 64, false), asa: tubo([[-0.415, 0.55, 0], [-0.46, 0.35, 0.3], [0.46, 0.35, 0.3], [0.415, 0.55, 0]], 0.012, 0.12) }
  }, [k])
  const cap = useRef<THREE.Group>(null), masaR = useRef<THREE.Group>(null), a = useRef<THREE.Mesh>(null), b = useRef<THREE.Mesh>(null), man = useRef<THREE.Group>(null), rot = useRef(0), gap = 0.012 + r.mill.gap * 0.02, R = 0.19, est = useRef({ y: y0, rx: 0, rz: 0 })
  useFrame((_, dt) => {
    const v = clamp(live.current.hopper, 0, 1), f = bot / top, z = v ? (Math.cbrt(v * (1 - f ** 3) + f ** 3) - f) / (1 - f) : 0, q = (bot + (top - bot) * z) * 0.95
    est.current = { y: y0 + z * h * 0.97, rx: q, rz: q * (1 - 0.14 * z) }; plane.constant = est.current.y
    if (cap.current) { cap.current.position.y = est.current.y; cap.current.scale.set(q * 2, est.current.rz * 2, 1); cap.current.visible = v > 0.005 } if (masaR.current) masaR.current.visible = v > 0.005
    if (!still) rot.current += dt * live.current.milling * r.equipment.rpm / 45; if (a.current && b.current) { a.current.rotation.y = rot.current; b.current.rotation.y = -rot.current } if (man.current) man.current.rotation.z = -rot.current
  })
  return <group>
    <Z g={g.der} m={M.pulido2} /><Z g={g.atras} m={M.pulido2} /><Z g={g.izq} m={M.pulido2} /><mesh geometry={g.frente} material={M.cristal} renderOrder={5} />{[g.c0, g.c1, g.c2, g.c3, g.borde].map((x, i) => <Z key={i} g={x} m={M.pulido} />)}
    <group ref={masaR}>{[g.g0, g.g1, g.g2, g.g3].map((x, i) => <mesh key={i} geometry={x} material={masa} receiveShadow />)}</group><group ref={cap} rotation-x={-Math.PI / 2}><mesh geometry={G.plano} receiveShadow><meshStandardMaterial map={T.grano().color} bumpMap={T.grano().bump} bumpScale={4} color={tono} roughness={0.9} /></mesh></group>
    <Particles n={340} geo={G.cebada} mat={suelto} sombra on={() => live.current.hopper > 0.005 ? clamp(est.current.rx * est.current.rz / 0.4, 0.1, 1) : 0} move={(i, _t, o) => { const e = est.current, x = rnd(i, 1) * 2 - 1, z = rnd(i, 2) * 2 - 1; o.position.set(x * e.rx * 0.95, e.y + 0.02 + 0.09 * (1 - Math.max(Math.abs(x), Math.abs(z))) * rnd(i, 3), z * e.rz * 0.95); o.rotation.set(1.2 + rnd(i, 4), rnd(i, 5) * 6.3, rnd(i, 6) * 6.3); o.scale.setScalar(0.048) }} />
    {/* Rodamientos, tornillos de ajuste y embocadura de la tolva */}
    {[-1, 1].map(lado => <group key={lado} position={[lado*.517,1.66,.373]}>
      <Z g={G.caja} m={M.esmalte} scale={[.103,.61,.028]} />
      {[-.255,.255].map(y => <group key={y} position-y={y}>
        <Z g={G.cil} rotation-x={Math.PI/2} m={M.negro} position-z={.016} scale={[.035,.01,.035]} />
        <Z g={G.hex} rotation-x={Math.PI/2} m={M.pulido} position-z={.026} scale={[.026,.018,.026]} />
      </group>)}
      <Z g={G.cil} m={M.acero} rotation-x={Math.PI/2} position-z={.018} scale={[.045,.026,.045]} />
      <Z g={G.hex} m={M.laton} rotation-x={Math.PI/2} position-z={.042} scale={[.032,.04,.032]} />
    </group>)}
    <Z g={G.caja} m={M.acero} position-y={2.013} scale={[.5,.061,.5]} />
    <Z g={G.caja} m={M.goma} position-y={1.982} scale={[.512,.014,.51]} />
    {/* cuerpo */}
    <group position-y={1.66}>
      {[-0.52, 0.52].map(x => <group key={x} position-x={x}><Z g={G.caja} m={M.esmalte} scale={[0.09, 0.62, 0.74]} />{[-0.25, 0.25].flatMap(y => [-0.29, 0.29].map(z => <Z key={`${y}${z}`} g={G.hex} m={M.pulido} rotation-z={Math.PI / 2} position={[Math.sign(x) * 0.055, y, z]} scale={[0.036, 0.03, 0.036]} />))}</group>)}
      <Z g={G.caja} m={M.esmalte} position={[0, 0, -0.35]} scale={[1.0, 0.62, 0.04]} /><Z g={G.caja} m={M.acero} position-y={0.325} scale={[1.18, 0.03, 0.8]} />
      {[-0.3, 0.3].flatMap(x => [0.3, -0.3].map(z => <Z key={`${x}${z}`} g={G.cil} m={M.pulido} position={[x * 1.55, 0.35, z]} scale={[0.03, 0.03, 0.03]} />))}
      <mesh ref={a} geometry={g.rod} material={M.rodillo} position-x={-(R + gap)} rotation-x={Math.PI / 2} castShadow receiveShadow /><mesh ref={b} geometry={g.rod} material={M.rodillo} position-x={R + gap} rotation-x={Math.PI / 2} castShadow receiveShadow />
      {[-1, 1].map(s => <group key={s} position={[s * (R + gap), 0, 0.32]}>
        <Z g={G.aro} m={M.acero} scale={[.175,.175,.43]} />
        <Z g={G.aro} m={M.negro} scale={[.096,.096,.33]} />
        <Z g={G.cil} m={M.pulido} rotation-x={Math.PI / 2} scale={[0.07, 0.03, 0.07]} /><Z g={G.cil} m={M.laton} rotation-x={Math.PI / 2} position-z={0.01} scale={[0.045, 0.03, 0.045]} /></group>)}
      <group ref={man} userData={MUEVE} position={[R + gap, 0, 0.36]}><Z g={G.cil} m={M.pulido} rotation-x={Math.PI / 2} position-z={0.04} scale={[0.035, 0.12, 0.035]} /><Z g={G.caja} m={M.pulido} position={[0, -0.14, 0.09]} scale={[0.05, 0.34, 0.022]} /><Z g={G.cil} m={M.roble} rotation-x={Math.PI / 2} position={[0, -0.29, 0.18]} scale={[0.042, 0.17, 0.042]} /></group>
      <Z g={G.caja} m={M.acero} position-y={-0.325} scale={[1.18, 0.03, 0.8]} />
    </group>
    {[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => <group key={`${x}${z}`}><Z g={G.caja} m={M.acero} position={[x * 0.555, 0.68, z * 0.35]} scale={[0.065, 1.3, 0.065]} /><Z g={G.cil} m={M.goma} position={[x * 0.555, 0.02, z * 0.35]} scale={[0.055, 0.05, 0.055]} /></group>)}
    <Z g={G.caja} m={M.acero} position={[0, 0.95, -0.35]} scale={[1.06, 0.05, 0.04]} />
    <Z g={G.aro} m={M.pulido} rotation-x={Math.PI/2} position-y={.604} scale={[.408,.408,.48]} />
    <Z g={G.aro} m={M.acero} rotation-x={Math.PI/2} position-y={.056} scale={[.315,.315,.32]} />
    <Z g={g.cubo} m={M.pulido2} /><Z g={g.asa} m={M.pulido} />
    <mesh geometry={G.disco} position-y={0.47} rotation-x={-Math.PI / 2} scale={0.365} receiveShadow><meshStandardMaterial map={T.grano().color} bumpMap={T.grano().bump} bumpScale={4} color={tono} roughness={0.95} /></mesh>
    <Particles n={120} geo={G.cebada} mat={suelto} sombra on={() => 1} move={(i, _t, o) => { const a = rnd(i, 1) * 6.28, q = Math.sqrt(rnd(i, 2)) * 0.34; o.position.set(Math.sin(a) * q, 0.475 + (0.34 - q) * 0.22, Math.cos(a) * q); o.rotation.set(rnd(i, 3) * 3, a, 1.4); o.scale.set(0.032, 0.028, 0.032) }} />
    <Particles n={110} geo={G.cebada} mat={suelto} on={() => live.current.milling * (live.current.hopper > 0.005 ? 1 : 0)} move={(i, t, o) => { const q = (t * 1.25 + rnd(i, 1)) % 1; o.position.set((rnd(i, 2) - 0.5) * (0.06 + q * 0.12), 1.42 - q * q * 0.92, (rnd(i, 3) - 0.5) * 0.42); o.rotation.set(q * 9 + i, i, q * 7); o.scale.setScalar(0.022 + rnd(i, 4) * 0.012) }} />
  </group>
}

export function MashTun({ r, s, live, color }: { r: Recipe; s: Result; live: Live; color: string }) {
  const M = mats(), k = clamp((r.equipment.mashTunL / 35) ** 0.2, 0.75, 1.5), R = 0.98 * k, h = 1.75 * k, pala = useRef<THREE.Group>(null), cama = useRef<THREE.Group>(null), bed = Math.min(0.75, s.mash.grainKg * 1.35 / Math.max(1, s.mash.volume)), m = useLiquido(color, R * 0.9, 2.5, 0.72), level = () => Math.min(1, live.current.mash), sup = () => 0.06 + level() * (h - 0.1)
  const g = useGeo(() => ({ aspa: tubo([[-R * 0.74, -0.1, 0], [-R * 0.74, 0.12, 0], [R * 0.74, 0.12, 0], [R * 0.74, -0.1, 0]], 0.028, 0.08), motor: torno([[0, 0], [0.2, 0], [0.21, 0.02], [0.21, 0.3], [0.19, 0.34], [0, 0.35]], 48, false) }), [R])
  const suelto = useMemo(() => new THREE.MeshStandardMaterial({ color: '#d2a765', roughness: 0.55 }), [])
  useFrame((_, dt) => { if (pala.current && !still) pala.current.rotation.y += dt * (live.current.mash > 0.05 ? 0.9 : 0); if (cama.current) { const y = level() * (h - 0.1) * bed; cama.current.visible = y > 0.01; cama.current.scale.y = Math.max(0.001, y) } })
  return <group>
    <Cuba R={R} h={h} mat={M.acero} dentro={M.aceroDentro} aro={M.pulido} />
    <group ref={cama} position-y={0.06}><mesh geometry={G.cil} position-y={0.5} scale={[R * 0.955, 1, R * 0.955]} material={M.grano} /></group>
    <Particles n={160} geo={G.cebada} mat={suelto} on={() => level() > 0.02 ? 1 : 0} move={(i, t, o) => { const a = rnd(i, 1) * 6.28 + t * 0.5, q = Math.sqrt(rnd(i, 2)) * R * 0.9; o.position.set(Math.sin(a) * q, sup() - 0.012 - rnd(i, 3) ** 3 * sup() * 0.4, Math.cos(a) * q); o.rotation.set(1.4, a * 3, i); o.scale.setScalar(0.036) }} />
    <Liquido r={R * 0.955} h={h - 0.1} m={m} level={level} />
    <group ref={pala} userData={MUEVE} position-y={h * 0.5}><Z g={G.cil} m={M.pulido} position-y={h * 0.2} scale={[0.032, h * 0.95, 0.032]} /><Z g={g.aspa} m={M.pulido} /><Z g={g.aspa} m={M.pulido} position-y={-0.42 * k} rotation-y={1.5} /></group>
    <Z g={G.caja} m={M.acero} position-y={h + 0.06} scale={[R * 2.06, 0.05, 0.24]} />{[-1, 1].map(x => <Z key={x} g={G.hex} m={M.pulido} position={[x * R * 0.95, h + 0.1, 0]} scale={[0.04, 0.04, 0.04]} />)}
    {Array.from({length: 14}, (_,i) => <group key={i} rotation-y={i * Math.PI / 7}>
      <Z g={G.caja} m={M.acero} position={[0,h+.26,.212]} scale={[.014,.205,.038]} />
    </group>)}
    <Z g={g.motor} m={M.pulido} position-y={h + 0.09} />{[0.08, 0.13, 0.18, 0.23].map(y => <Z key={y} g={G.aro} m={M.negro} rotation-x={Math.PI / 2} position-y={h + 0.09 + y} scale={[0.205, 0.205, 0.5]} />)}<Z g={G.caja} m={M.negro} position={[0.19, h + 0.3, 0.05]} scale={[0.13, 0.15, 0.16]} />
    <Asas R={R} y={h * 0.75} m={M.pulido} /><Valvula R={R} y={h * 0.1 + 0.03} /><Termometro t={r.mash.steps[0]?.temp ?? 66} max={100} R={R} a={-0.83} y={h * 0.55} />
    <Spill on={s.mash.volume > r.equipment.mashTunL} r={R} m={m} /><Vapor n={9} r={R * 1.1} y={h} alto={1.1} tam={0.9} fuerza={0.22} on={() => live.current.mash > 0.05 ? 1 : 0} />
  </group>
}

export function Kettle({ r, s, live }: { r: Recipe; s: Result; live: Live }) {
  const M = mats(), k = clamp((r.equipment.kettleL / 38) ** 0.2, 0.75, 1.5), R = 1.02 * k, h = 1.85 * k, grams = r.hops.filter(x => x.use !== 'dry-hop').reduce((a, x) => a + x.g, 0), m = useLiquido(s.hex, R * 0.75, 1.5, 0.62), level = () => Math.min(1, live.current.kettle), sup = () => 0.06 + level() * (h - 0.1), on = () => level() > 0.05 ? 1 : 0
  const g = useGeo(() => ({ cupula: torno([[R * 1.03, 0], [R * 1.01, 0.09], [R * 0.9, R * 0.42], [R * 0.6, R * 0.76], [R * 0.3, R * 0.98], [R * 0.185, R * 1.2], [R * 0.155, R * 1.5], [R * 0.15, R * 1.85]]), rem: remaches(R * 1.045, 0.035, 44), cuello: torno([[R * 0.15, 0], [R * 0.2, 0.02], [R * 0.2, 0.06], [R * 0.15, 0.08]], 48, false), boca: torno([[R * 0.148, 0], [R * 0.19, 0.03], [R * 0.2, 0.05], [R * 0.14, 0.04]], 48, false), trampa: torno([[0.24, 0], [0.235, 0.015], [0.2, 0.045], [0.12, 0.066], [0, 0.07]], 48) }), [R])
  return <group>
    <Cuba R={R} h={h} mat={M.cobre} dentro={M.aceroDentro} aro={M.laton} />
    <group position-y={h}>
      {[1.27,1.77].map(d => <Z key={d} g={G.aro} m={M.cobreLiso} rotation-x={Math.PI/2} position-y={R*d} scale={[R*.157,R*.157,.31]} />)}
      <Z g={G.aro} m={M.laton} rotation-x={Math.PI/2} position-y={.102} scale={[R*1.008,R*1.008,.34]} />
      <Z g={g.cupula} m={M.cobre} /><Z g={g.rem} m={M.laton} /><Z g={g.cuello} m={M.laton} position-y={R * 1.25} /><Z g={g.boca} m={M.laton} position-y={R * 1.83} />
      <group position={[0, R * 0.52, 0]} rotation-y={0.5}><group position-z={R * 0.86} rotation-x={0.92}>
      <Z g={G.cil} m={M.cobreLiso} position-y={-.055} scale={[.249,.11,.249]} />
      <Z g={G.cil} m={M.goma} position-y={-.005} scale={[.25,.014,.25]} />
      {[-1,1].map(lado => <Z key={lado} g={G.hex} m={M.laton} position={[.21*lado,.027,0]} scale={[.024,.045,.024]} />)}<Z g={G.aro} m={M.laton} rotation-x={Math.PI / 2} scale={[0.25, 0.25, 0.8]} /><Z g={g.trampa} m={M.cobreLiso} /><Z g={G.caja} m={M.laton} position={[0, 0.085, 0]} scale={[0.05, 0.03, 0.28]} /><Z g={G.bola} m={M.negro} position={[0, 0.11, 0.1]} scale={0.035} /></group></group></group>
    <Particles n={150} geo={G.burbuja} mat={burbuja()} on={() => live.current.boil * on()} move={(i, t, o) => { const q = (t * (0.5 + rnd(i, 4)) + rnd(i, 1)) % 1, a = rnd(i, 2) * 6.28, d = Math.sqrt(rnd(i, 3)) * R * 0.86; o.position.set(Math.sin(a + q) * d, 0.1 + q * (sup() - 0.12), Math.cos(a + q) * d); o.scale.setScalar(0.007 + 0.02 * q * (0.3 + rnd(i, 5))) }} />
    <Particles n={90} geo={G.burbuja} mat={M.espuma} on={() => live.current.boil * on()} move={(i, t, o) => { const a = rnd(i, 2) * 6.28, d = (0.55 + 0.4 * rnd(i, 3)) * R, p = still ? 0.7 : 0.5 + 0.5 * Math.sin(t * (2 + rnd(i, 6) * 3) + i); o.position.set(Math.sin(a) * d, sup(), Math.cos(a) * d); const z = (0.03 + rnd(i, 4) * 0.075) * (0.6 + p * 0.5); o.scale.set(z, z * 0.55, z) }} />
    <Particles n={34} geo={G.flor} mat={M.lupulo} on={() => on() * Math.min(1, grams / 120)} move={(i, t, o) => { const a = rnd(i, 2) * 6.28 + t * 0.12, d = Math.sqrt(rnd(i, 3)) * R * 0.84, bob = i % 3 ? 0 : rnd(i, 7) * 0.5; o.position.set(Math.sin(a) * d, sup() - bob + Math.sin(t * 3 + i) * 0.025 * live.current.boil, Math.cos(a) * d); o.rotation.set(rnd(i, 4) * 3 + Math.sin(t + i) * 0.2, i, rnd(i, 5) * 3); o.scale.setScalar(0.085 + rnd(i, 6) * 0.035) }} />
    <Liquido r={R * 0.955} h={h - 0.1} m={m} level={level} onda={() => live.current.boil} />
    <Asas R={R} y={h * 0.76} m={M.laton} /><Valvula R={R} y={h * 0.1 + 0.03} color="rojo" /><Termometro t={98} max={120} R={R} a={-0.83} y={h * 0.55} />
    <Vapor n={13} r={0.12} y={h + R * 1.85} alto={1.7} tam={0.75} fuerza={0.6} on={() => live.current.boil * on()} /><Spill on={s.boil.pre > r.equipment.kettleL * 0.95} r={R} m={m} />
  </group>
}

export function Fermenter({ r, s, live }: { r: Recipe; s: Result; live: Live }) {
  const M = mats(), k = clamp((r.equipment.fermenterL / 30) ** 0.2, 0.75, 1.5), R = 0.74 * k, h = 1.55 * k, y = 1.12 * k, foam = useRef<THREE.Mesh>(null), lock = useRef<THREE.Mesh>(null), m = useLiquido(s.hex, R * 1.1, s.sensory.haze + 1, 0.5), level = () => Math.min(1, live.current.ferm), sup = () => 0.06 + level() * (h - 0.1)
  const g = useGeo(() => ({ cono: torno([[0.075, -0.68 * k], [0.08, -0.64 * k], [R * 0.965, -0.03], [R, 0.02]], 96, false), tapa: torno([[R * 1.0, 0], [R * 0.985, 0.05], [R * 0.86, 0.17 * k], [R * 0.55, 0.27 * k], [R * 0.22, 0.31 * k], [0.11, 0.32 * k], [0, 0.32 * k]]), abraz: torno([[0.1, 0], [0.155, 0.012], [0.16, 0.03], [0.155, 0.048], [0.1, 0.06]], 48, false), airlock: torno([[0.03, 0], [0.032, 0.1], [0.115, 0.14], [0.12, 0.17], [0.12, 0.36], [0.115, 0.37]], 40, false), agua: torno([[0, 0.15], [0.11, 0.15], [0.112, 0.17], [0.112, 0.255], [0, 0.255]], 32, false), salida: tubo([[0, -0.68 * k, 0], [0, -0.86 * k, 0], [0, -0.86 * k, 0.42]], 0.055, 0.12) }), [R, h, k])
  const agua = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#9cc9ee', transparent: true, opacity: 0.55, roughness: 0.05 }), []), kr = useMemo(() => { const x = M.espuma.clone(); x.color.set('#dcc494'); return x }, [M])
  useFrame(({ clock }) => { const a = clamp(live.current.activity, 0, 1); if (foam.current) { foam.current.visible = live.current.ferm > 0.03; const f = 0.03 + a * 0.26; foam.current.scale.set(R * 0.955, f, R * 0.955); foam.current.position.y = y + sup() + f / 2 } if (lock.current && !still) lock.current.position.y = 0.24 + Math.abs(Math.sin(clock.elapsedTime * (1 + a * 5))) * 0.05 * Math.min(1, a * 3) })
  return <group>
    <group position-y={y}><Cuba R={R} h={h} mat={M.acero} dentro={M.aceroDentro} aro={M.pulido} patas={false} /><Particles n={130} geo={G.burbuja} mat={burbuja()} on={() => level() > 0.03 ? clamp(live.current.activity * 1.5, 0, 1) : 0} move={(i, t, o) => { const q = (t * (0.12 + rnd(i, 4) * 0.2) + rnd(i, 1)) % 1, a = rnd(i, 2) * 6.28, d = Math.sqrt(rnd(i, 3)) * R * 0.9; o.position.set(Math.sin(a) * d, 0.1 + q * (sup() - 0.1), Math.cos(a) * d); o.scale.setScalar(0.005 + 0.008 * rnd(i, 5)) }} /><Liquido r={R * 0.955} h={h - 0.1} m={m} level={level} />
      <Z g={g.cono} m={M.cono} /><Z g={g.salida} m={M.pulido} /><Z g={g.abraz} m={M.pulido} position-y={-0.76 * k} /><Termometro t={r.equipment.tempControl ? r.ferm.steps[0]?.temp ?? 20 : r.ferm.ambient} max={40} R={R} a={-0.89} y={h * 0.55} s={0.16} /></group>
    {[.12,.22].map(d => <Z key={d} g={G.aro} m={M.pulido} rotation-x={Math.PI / 2} position-y={y - d*k}
      scale={[R*.965 - (R*.965-.08)*(d-.03)/.61, R*.965 - (R*.965-.08)*(d-.03)/.61, .24]} />)}
    <mesh ref={foam} geometry={G.cil} material={kr} />
    <Valvula R={0.38} y={y - 0.86 * k} />
    <group position-y={y + h}><Z g={g.tapa} m={M.acero} /><Z g={g.abraz} m={M.pulido} position-y={0.31 * k} />{[0.6, 2.2, 3.7, 5.3].map(a => <group key={a} rotation-y={a}><Z g={G.caja} m={M.pulido} position={[0, 0.02, R * 1.03]} scale={[0.07, 0.17, 0.035]} />
        <Z g={G.cil} m={M.acero} position={[0,.036,R*1.07]} rotation-z={Math.PI/2} scale={[.03,.104,.03]} />
        <Z g={G.caja} m={M.pulido} position={[0,-.05,R*1.08]} rotation-x={-.16} scale={[.053,.156,.021]} /><Z g={G.cil} m={M.pulido} rotation-z={Math.PI / 2} position={[0, 0.08, R * 1.05]} scale={[0.022, 0.11, 0.022]} /></group>)}
      <group position-y={0.36 * k}><mesh geometry={g.agua} material={agua} /><mesh ref={lock} geometry={G.cil} material={M.rojo} position-y={0.24} scale={[0.062, 0.08, 0.062]} /><mesh geometry={g.airlock} material={M.cristal} renderOrder={6} /><Z g={G.cil} m={M.rojo} position-y={0.375} scale={[0.125, 0.025, 0.125]} /></group></group>
    {[0.72, 2.42, 3.86, 5.56].map(a => <group key={a} rotation-y={a}><Z g={G.cil} m={M.pulido} position={[0, (y + 0.25) / 2, R * 1.03]} scale={[0.042, y + 0.25, 0.042]} /><Z g={G.caja} m={M.pulido} position={[0, y + 0.12, R * 1.0]} scale={[0.15, 0.26, 0.03]} /><Z g={G.cil} m={M.goma} position={[0, 0.03, R * 1.03]} scale={[0.07, 0.06, 0.07]} />
      <Z g={G.hex} m={M.acero} position={[0,.077,R*1.03]} scale={[.058,.032,.058]} />
      <mesh geometry={G.disco} material={M.sombra} position={[0,.008,R*1.03]} rotation-x={-Math.PI/2} scale={.15} /></group>)}
    <Z g={G.cil} m={M.goma} position-y={y+h+.36} scale={[.077,.073,.077]} />
    <Z g={G.aro} m={M.pulido} rotation-x={Math.PI / 2} position-y={0.36 * k} scale={[R * 1.03, R * 1.03, 0.8]} /><Spill on={r.batchL > r.equipment.fermenterL} r={R} m={m} />
  </group>
}

/** Tubería de cobre con codos, racores y abrazaderas */
export function Pipe({ pts }: { pts: [number, number, number][] }) {
  const M = mats(), g = useGeo(() => ({ t: tubo(pts, 0.062) }), [pts]), dir = (a: number[], b: number[]) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize())
  return <><Z g={g.t} m={M.cobreLiso} />{pts.slice(1).map((b, i) => {
    const a = pts[i], q = dir(a, b), L = Math.hypot(b[0]-a[0], b[1]-a[1], b[2]-a[2])
    return <group key={i} quaternion={q} position={a}>
      {[0.24, L - 0.24].map(d => <group key={d} position-y={d}>
        <Z g={G.hex} m={M.laton} scale={[.092,.09,.092]} />
        <Z g={G.cil} m={M.cobreLiso} scale={[.077,.145,.077]} />
        {[-.05,.05].map(y => <Z key={y} g={G.aro} m={M.goma} position-y={y} rotation-x={Math.PI/2} scale={[.078,.078,.115]} />)}
      </group>)}
    </group>
  })}</>
}
/** Botellas marrones al fondo */
export function Botellas() {
  const M = mats(), g = useGeo(() => ({ b: torno([[0, 0], [0.19, 0], [0.2, 0.03], [0.2, 0.72], [0.19, 0.82], [0.1, 1.02], [0.075, 1.12], [0.072, 1.3], [0.085, 1.31], [0.085, 1.36], [0.07, 1.37]], 48, false), c: torno([[0.092, 0], [0.09, 0.06], [0.07, 0.08], [0, 0.082]], 24, false), e: arco(0.203, 0.2, 0.6, -1.2, 1.2) }), [])
  const papel = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 384; canvas.height = 320
    const c = canvas.getContext('2d')!
    c.fillStyle = '#f2e5c5'; c.fillRect(0, 0, 384, 320)
    c.strokeStyle = '#ad7728'; c.lineWidth = 7; c.strokeRect(13,13,358,294)
    c.fillStyle = '#182a48'; c.textAlign = 'center'
    c.font = 'bold 72px Georgia, serif'
    c.fillText('Brau',192,130); c.fillText('meister',192,198)
    c.font = 'bold 24px sans-serif'; c.fillText('C E R V E Z A',192,260)
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.repeat.set(2*Math.PI/2.4, 4); t.offset.set(.5,-.5)
    return t
  }, [])
  useEffect(() => () => papel.dispose(), [papel])
  return <>{[[7.75, -1.3, 0.3], [8.25, -1.1, -0.2], [8.05, -1.7, 0.1], [-8.0, -1.4, 0.2], [-8.5, -1.2, 0]].map(([x, z, a]) => <group key={x} position={[x, 0, z]} rotation-y={a}><Z g={g.b} m={M.ambar} /><Z g={g.c} m={M.laton} position-y={1.33} />
    {[.065,.74,1.28].map(y => <Z key={y} g={G.aro} m={M.ambar} rotation-x={Math.PI/2} position-y={y} scale={y>1 ? [.075,.075,.2] : [.199,.199,.19]} />)}
    <mesh geometry={g.e}><meshStandardMaterial map={papel} roughness={0.8} /></mesh></group>)}</>
}
