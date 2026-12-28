import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import type { Recipe, Result } from '../../engine/src/index'
import { levels } from './levels'
import { get, goStage, useStore } from './store'
import { fmt } from './ui'

const clamp = THREE.MathUtils.clamp
const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
const XS = [-6.1, -2.9, 0.5, 3.7, 6.3]
const COPPER = { color: '#c8733c', metalness: 0.82, roughness: 0.3 }, STEEL = { color: '#c9d3df', metalness: 0.8, roughness: 0.3 }

function useTiles() {
  return useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 256
    const g = c.getContext('2d')!; g.scale(256 / 60, 256 / 60)
    g.fillStyle = '#f4f8fd'; g.fillRect(0, 0, 60, 60)
    g.strokeStyle = '#c9dbf0'; g.lineWidth = 1; for (const y of [0, 15, 30, 45, 60]) { g.beginPath(); g.moveTo(0, y); g.lineTo(60, y); g.stroke() }
    g.fillStyle = '#dbe9fb'; g.fillRect(0, 0, 30, 15); g.fillStyle = '#fdeec9'; g.fillRect(30, 30, 30, 15); g.fillStyle = '#def0e0'; g.fillRect(15, 45, 30, 15)
    for (const y of [0, 15, 30, 45, 60]) { g.beginPath(); g.moveTo(0, y); g.lineTo(60, y); g.stroke() }
    for (let k = 0; k < 4; k++) for (const x of k % 2 ? [15, 45] : [0, 30, 60]) { g.beginPath(); g.moveTo(x, k * 15); g.lineTo(x, k * 15 + 15); g.stroke() }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(20, 2); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
    return t
  }, [])
}
type Live = React.MutableRefObject<ReturnType<typeof levels>>

function Particles({ n, color, size, opacity = 1, stretch = 1, on, move }: { n: number; color: string; size: number; opacity?: number; stretch?: number; on: () => number; move: (i: number, t: number, o: THREE.Object3D) => void }) {
  const ref = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), [])
  useFrame(({ clock }) => {
    const m = ref.current; if (!m) return
    const k = on(); m.visible = k > 0.02; if (!m.visible) return
    m.count = Math.max(1, Math.round(n * Math.min(1, k)))
    for (let i = 0; i < m.count; i++) { o.scale.set(1, stretch, 1); o.rotation.set(0, 0, 0); move(i, still ? i * 0.37 : clock.elapsedTime, o); o.updateMatrix(); m.setMatrixAt(i, o.matrix) }
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}><sphereGeometry args={[size, 8, 6]} /><meshStandardMaterial color={color} transparent={opacity < 1} opacity={opacity} depthWrite={opacity === 1} roughness={0.6} /></instancedMesh>
}
const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }

/** Cilindro abierto por delante para ver el interior */
const CUT = 0.62
function Shell({ r, h, mat, inner, rim = '#e9b08a' }: { r: number; h: number; mat: object; inner: string; rim?: string }) {
  return <group>
    <mesh position-y={h / 2}><cylinderGeometry args={[r, r, h, 64, 1, true, CUT, Math.PI * 2 - CUT * 2]} /><meshStandardMaterial {...mat} /></mesh>
    <mesh position-y={h / 2}><cylinderGeometry args={[r * 0.95, r * 0.95, h, 64, 1, true, CUT, Math.PI * 2 - CUT * 2]} /><meshStandardMaterial color={inner} side={THREE.BackSide} metalness={0.4} roughness={0.55} /></mesh>
    {[-CUT, CUT].map(a => <mesh key={a} position={[Math.sin(a) * r * 0.975, h / 2, Math.cos(a) * r * 0.975]} rotation-y={a}><boxGeometry args={[0.07, h, r * 0.1]} /><meshStandardMaterial {...mat} /></mesh>)}
    {[0.05, h - 0.03].map(y => <mesh key={y} position-y={y} rotation-x={Math.PI / 2}><torusGeometry args={[r, 0.055, 12, 64]} /><meshStandardMaterial {...mat} color={rim} /></mesh>)}
    <mesh position-y={0.04}><cylinderGeometry args={[r, r, 0.08, 48]} /><meshStandardMaterial {...mat} /></mesh>
  </group>
}
function Liquid({ r, h, color, level, opacity = 0.9, wave }: { r: number; h: number; color: string; level: () => number; opacity?: number; wave?: () => number }) {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => { const m = ref.current; if (!m) return; const k = clamp(level(), 0, 1); m.visible = k > 0.004; m.scale.y = Math.max(0.001, k * h * (1 + (still ? 0 : (wave?.() ?? 0) * Math.sin(clock.elapsedTime * 9) * 0.008))); m.position.y = 0.08 + m.scale.y / 2 })
  return <mesh ref={ref}><cylinderGeometry args={[r, r, 1, 48]} /><meshPhysicalMaterial color={color} transparent opacity={opacity} roughness={0.12} clearcoat={0.6} /></mesh>
}
/** Charco en la barra si algo no cabe */
const Spill = ({ on, r, color }: { on: boolean; r: number; color: string }) => on ? <mesh position={[0.15, 0.012, r * 0.75]} rotation-x={-Math.PI / 2} scale={[1.25, 0.7, 1]}><circleGeometry args={[r * 1.05, 48]} /><meshPhysicalMaterial color={color} roughness={0.05} clearcoat={1} transparent opacity={0.9} /></mesh> : null

function Mill({ r, live }: { r: Recipe; live: Live }) {
  const k = clamp((r.equipment.hopperL / 7) ** (1 / 3), 0.6, 2), top = 0.92 * k, bot = 0.2, h = 1.15 * k, y0 = 1.95
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), []), cap = useRef<THREE.Mesh>(null), a = useRef<THREE.Mesh>(null), b = useRef<THREE.Mesh>(null), grain = useRef<THREE.Mesh>(null), rot = useRef(0)
  const dark = useMemo(() => { const g = r.grains.reduce((s, x) => s + x.kg, 0) || 1, e = r.grains.reduce((s, x) => s + x.kg * Math.min(400, x.item.ebc), 0) / g; return new THREE.Color('#dcae62').lerp(new THREE.Color('#5a2d14'), clamp(e / 160, 0, 0.8)) }, [r.grains])
  const gap = 0.02 + r.mill.gap * 0.035, R = 0.2
  useFrame((_, dt) => {
    // el volumen de una tolva cónica crece con el cubo de la altura
    const v = clamp(live.current.hopper, 0, 1), f = bot / top, z = v ? (Math.cbrt(v * (1 - f ** 3) + f ** 3) - f) / (1 - f) : 0
    const y = y0 + z * h, rad = (bot + (top - bot) * z) * 0.95
    plane.constant = y; if (cap.current) { cap.current.position.y = y; cap.current.scale.setScalar(rad); cap.current.visible = v > 0.005 }
    if (grain.current) grain.current.visible = v > 0.005
    if (!still) rot.current += dt * live.current.milling * r.equipment.rpm / 45
    if (a.current && b.current) { a.current.rotation.y = rot.current; b.current.rotation.y = -rot.current }
  })
  return <group>
    <mesh position-y={y0 + h / 2} rotation-y={Math.PI / 4}><cylinderGeometry args={[top, bot, h, 4, 1, true]} /><meshPhysicalMaterial color="#dfe9f5" metalness={0.2} roughness={0.12} transparent opacity={0.3} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    <mesh ref={grain} position-y={y0 + h / 2} rotation-y={Math.PI / 4}><cylinderGeometry args={[top * 0.95, bot * 0.95, h, 4, 1]} /><meshStandardMaterial color={dark} emissive={dark} emissiveIntensity={0.3} roughness={0.95} clippingPlanes={[plane]} /></mesh>
    <mesh ref={cap} rotation={[-Math.PI / 2, 0, Math.PI / 4]}><circleGeometry args={[1, 4]} /><meshStandardMaterial color={dark.clone().offsetHSL(0, 0, 0.08)} roughness={1} /></mesh>
    {[0, 1, 2, 3].map(i => <mesh key={i} position={[Math.sin(i * Math.PI / 2) * top * 0.707, y0 + h, Math.cos(i * Math.PI / 2) * top * 0.707]} rotation-y={i * Math.PI / 2}><boxGeometry args={[top * 1.46, 0.07, 0.07]} /><meshStandardMaterial {...STEEL} /></mesh>)}
    <group position-y={1.62}>
      {[-0.52, 0.52].map(x => <mesh key={x} position-x={x}><boxGeometry args={[0.1, 0.66, 0.7]} /><meshStandardMaterial color="#2450b2" roughness={0.4} /></mesh>)}
      <mesh position={[0, 0, -0.33]}><boxGeometry args={[1.1, 0.66, 0.06]} /><meshStandardMaterial color="#16285c" /></mesh>
      <mesh ref={a} position-x={-(R + gap)} rotation-x={Math.PI / 2}><cylinderGeometry args={[R, R, 0.6, 14]} /><meshStandardMaterial {...STEEL} color="#c4cfdb" flatShading /></mesh>
      <mesh ref={b} position-x={R + gap} rotation-x={Math.PI / 2}><cylinderGeometry args={[R, R, 0.6, 14]} /><meshStandardMaterial {...STEEL} color="#c4cfdb" flatShading /></mesh>
    </group>
    {[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => <mesh key={`${x}${z}`} position={[x * 0.55, 0.66, z * 0.3]} rotation-z={x * 0.07}><boxGeometry args={[0.09, 1.34, 0.09]} /><meshStandardMaterial color="#b9d3f2" roughness={0.4} /></mesh>)}
    <mesh position-y={0.32}><cylinderGeometry args={[0.42, 0.32, 0.62, 32, 1, true]} /><meshStandardMaterial {...STEEL} side={THREE.DoubleSide} /></mesh>
    <mesh position-y={0.5} rotation-x={-Math.PI / 2}><circleGeometry args={[0.38, 32]} /><meshStandardMaterial color={dark} roughness={1} /></mesh>
    <Particles n={70} color="#e7c27c" size={0.022} stretch={1.6} on={() => live.current.milling * (live.current.hopper > 0.005 ? 1 : 0)} move={(i, t, o) => { const q = (t * 1.4 + rnd(i, 1)) % 1; o.position.set((rnd(i, 2) - 0.5) * (gap * 1.6 + 0.05), 1.4 - q * q * 0.9, (rnd(i, 3) - 0.5) * 0.4) }} />
  </group>
}
const steam = (r: number, h: number) => (i: number, t: number, o: THREE.Object3D) => { const q = (t * 0.22 + rnd(i, 1)) % 1; o.position.set((rnd(i, 2) - 0.5) * r + Math.sin(t + i) * 0.1 * q, h + q * 1.3, (rnd(i, 3) - 0.5) * r); o.scale.setScalar((0.5 + q * 1.5) * Math.sin(Math.PI * q)) }

function MashTun({ r, s, live, color }: { r: Recipe; s: Result; live: Live; color: string }) {
  const k = clamp((r.equipment.mashTunL / 35) ** 0.2, 0.75, 1.5), R = 0.98 * k, h = 1.75 * k, paddle = useRef<THREE.Group>(null)
  const bed = Math.min(0.75, s.mash.grainKg * 1.35 / Math.max(1, s.mash.volume))
  useFrame((_, dt) => { if (paddle.current && !still) paddle.current.rotation.y += dt * (live.current.mash > 0.05 ? 0.9 : 0) })
  return <group>
    <Shell r={R} h={h} mat={COPPER} inner="#8a4a24" />
    <Liquid r={R * 0.92} h={(h - 0.1) * bed} color="#b5823f" level={() => Math.min(1, live.current.mash)} opacity={1} />
    <Liquid r={R * 0.935} h={h - 0.1} color={color} level={() => Math.min(1, live.current.mash)} opacity={0.62} />
    <group ref={paddle} position-y={h * 0.55}><mesh><cylinderGeometry args={[0.035, 0.035, h * 1.05, 12]} /><meshStandardMaterial {...STEEL} /></mesh>{[0, 1].map(i => <mesh key={i} position-y={-0.3 + i * 0.45} rotation-y={i * Math.PI / 2}><boxGeometry args={[R * 1.5, 0.12, 0.04]} /><meshStandardMaterial {...STEEL} /></mesh>)}</group>
    <Spill on={s.mash.volume > r.equipment.mashTunL} r={R} color={color} />
    <Particles n={14} color="#fff" size={0.16} opacity={0.07} on={() => live.current.mash > 0.05 ? 1 : 0} move={steam(R, h)} />
  </group>
}
function Kettle({ r, s, live }: { r: Recipe; s: Result; live: Live }) {
  const k = clamp((r.equipment.kettleL / 38) ** 0.2, 0.75, 1.5), R = 1.02 * k, h = 1.95 * k, grams = r.hops.filter(x => x.use !== 'dry-hop').reduce((a, x) => a + x.g, 0)
  const surface = () => 0.08 + Math.min(1, live.current.kettle) * (h - 0.1), kettleOn = () => live.current.kettle > 0.05 ? 1 : 0
  return <group>
    <Shell r={R} h={h} mat={COPPER} inner="#7a3d1c" />
    <Liquid r={R * 0.935} h={h - 0.1} color={s.hex} level={() => Math.min(1, live.current.kettle)} opacity={0.8} wave={() => live.current.boil} />
    <mesh position-y={h + 0.02}><sphereGeometry args={[R * 1.02, 48, 16, CUT, Math.PI * 2 - CUT * 2, 0, Math.PI / 2]} /><meshStandardMaterial {...COPPER} side={THREE.DoubleSide} /></mesh>
    <mesh position-y={h + R + 0.42}><cylinderGeometry args={[0.15, 0.2, 1, 32]} /><meshStandardMaterial {...COPPER} /></mesh>
    <mesh position-y={h + R + 0.9} rotation-x={Math.PI / 2}><torusGeometry args={[0.16, 0.035, 10, 32]} /><meshStandardMaterial {...COPPER} color="#e9b08a" /></mesh>
    <Particles n={60} color="#fff1c4" size={0.04} opacity={0.8} on={() => live.current.boil * kettleOn()} move={(i, t, o) => { const q = (t * (0.5 + rnd(i, 4)) + rnd(i, 1)) % 1, a = rnd(i, 2) * 6.28, d = Math.sqrt(rnd(i, 3)) * R * 0.8; o.position.set(Math.sin(a) * d, 0.15 + q * (surface() - 0.15), Math.cos(a) * d); o.scale.setScalar(0.5 + q) }} />
    <Particles n={40} color="#6c9a3f" size={0.075} on={() => kettleOn() * Math.min(1, grams / 120)} move={(i, t, o) => { const a = rnd(i, 2) * 6.28 + t * 0.12, d = Math.sqrt(rnd(i, 3)) * R * 0.82; o.position.set(Math.sin(a) * d, surface() + Math.sin(t * 3 + i) * 0.02 * live.current.boil, Math.cos(a) * d); o.scale.set(1, 0.7, 1) }} />
    <Particles n={22} color="#fff" size={0.18} opacity={0.2} on={() => live.current.boil * kettleOn()} move={steam(0.25, h + R + 0.9)} />
    <Spill on={s.boil.pre > r.equipment.kettleL * 0.95} r={R} color={s.hex} />
  </group>
}
function Fermenter({ r, s, live }: { r: Recipe; s: Result; live: Live }) {
  const k = clamp((r.equipment.fermenterL / 30) ** 0.2, 0.75, 1.5), R = 0.72 * k, h = 1.65 * k, y = 0.95 * k, foam = useRef<THREE.Mesh>(null), lock = useRef<THREE.Mesh>(null)
  const surface = () => 0.08 + Math.min(1, live.current.ferm) * (h - 0.1)
  useFrame(({ clock }) => {
    const l = live.current, a = clamp(l.activity, 0, 1)
    if (foam.current) { foam.current.visible = l.ferm > 0.03; foam.current.scale.y = 0.03 + a * 0.32; foam.current.position.y = y + surface() + foam.current.scale.y / 2 }
    if (lock.current && !still) lock.current.position.y = y + h + 0.62 + Math.abs(Math.sin(clock.elapsedTime * (1 + a * 7))) * 0.09 * Math.min(1, a * 3)
  })
  return <group>
    <group position-y={y}><Shell r={R} h={h} mat={STEEL} inner="#8493a8" rim="#eef3f8" /><Liquid r={R * 0.93} h={h - 0.1} color={s.hex} level={() => Math.min(1, live.current.ferm)} opacity={0.86} />
      <Particles n={50} color="#fff6d8" size={0.02} on={() => live.current.ferm > 0.03 ? clamp(live.current.activity * 1.5, 0, 1) : 0} move={(i, t, o) => { const q = (t * (0.3 + rnd(i, 4) * 0.4) + rnd(i, 1)) % 1, a = rnd(i, 2) * 6.28, d = Math.sqrt(rnd(i, 3)) * R * 0.85; o.position.set(Math.sin(a) * d, 0.1 + q * (surface() - 0.1), Math.cos(a) * d) }} /></group>
    <mesh ref={foam}><cylinderGeometry args={[R * 0.93, R * 0.93, 1, 40]} /><meshStandardMaterial color="#fff4da" roughness={1} /></mesh>
    <mesh position-y={y - 0.32 * k}><cylinderGeometry args={[R, 0.12, 0.7 * k, 48]} /><meshStandardMaterial {...STEEL} /></mesh>
    <mesh position-y={y + h}><sphereGeometry args={[R, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial {...STEEL} /></mesh>
    <mesh ref={lock} position-y={y + h + 0.68}><cylinderGeometry args={[0.13, 0.13, 0.16, 20]} /><meshPhysicalMaterial color="#8fc0f5" transparent opacity={0.8} roughness={0.1} /></mesh>
    <mesh position-y={y + h + 0.52 * k}><cylinderGeometry args={[0.045, 0.045, 0.5, 12]} /><meshStandardMaterial {...STEEL} /></mesh>
    {[0.7, 2.44, 3.84, 5.58].map(a => <mesh key={a} position={[Math.sin(a) * R * 0.92, y / 2, Math.cos(a) * R * 0.92]}><cylinderGeometry args={[0.045, 0.045, y, 10]} /><meshStandardMaterial {...STEEL} /></mesh>)}
    <Spill on={r.batchL > r.equipment.fermenterL} r={R} color={s.hex} />
  </group>
}
const GH = 1.95, gr = (y: number) => 0.4 + 0.17 * (y / GH) ** 0.8 // radio interior del vaso a cada altura
function Glass({ r, s, live }: { r: Recipe; s: Result; live: Live }) {
  const lathe = (f: number, bottom: number, topY: number) => { const pts = [new THREE.Vector2(0, bottom)]; for (let i = 0; i <= 16; i++) { const y = bottom + (topY - bottom) * i / 16; pts.push(new THREE.Vector2(gr(y) * f, y)) } return new THREE.LatheGeometry(pts, 48) }
  const outer = useMemo(() => lathe(1.07, 0, GH + 0.12), []), inner = useMemo(() => lathe(0.985, 0.13, GH), []), plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), [])
  const cap = useRef<THREE.Mesh>(null), foam = useRef<THREE.Group>(null), body = useRef<THREE.Mesh>(null)
  const fh = 0.1 + s.sensory.foam * 0.036, full = GH + 0.06 - fh, level = () => 0.13 + (full - 0.13) * live.current.glass
  const opacity = clamp(0.66 + s.sensory.haze * 0.035 + s.ebc / 160, 0.6, 1)
  useFrame(() => { const y = level(), on = live.current.glass > 0.01; plane.constant = y; if (body.current) body.current.visible = on; if (cap.current) { cap.current.position.y = y; cap.current.scale.setScalar(gr(y) * 0.98); cap.current.visible = on } if (foam.current) { foam.current.position.y = y; const q = gr(y) * 0.98; foam.current.scale.set(q, Math.max(0.01, Math.min(1, live.current.glass * 1.3) * fh), q); foam.current.visible = on } })
  return <group>
    <mesh ref={body} geometry={inner}><meshPhysicalMaterial color={s.hex} emissive={s.hex} emissiveIntensity={0.28} transparent opacity={opacity} roughness={0.08} side={THREE.DoubleSide} clippingPlanes={[plane]} /></mesh>
    <mesh ref={cap} rotation-x={-Math.PI / 2}><circleGeometry args={[1, 40]} /><meshStandardMaterial color={s.hex} emissive={s.hex} emissiveIntensity={0.3} /></mesh>
    <group ref={foam}><mesh position-y={0.42}><cylinderGeometry args={[1.02, 0.99, 0.84, 40]} /><meshStandardMaterial color={s.ebc > 50 ? '#e9cfa4' : '#fffaf0'} roughness={1} /></mesh>
      {Array.from({ length: 13 }, (_, i) => <mesh key={i} position={[Math.sin(i * 2.4) * (i ? 0.2 + 0.5 * rnd(i, 1) : 0), 0.82, Math.cos(i * 2.4) * (0.2 + 0.5 * rnd(i, 1))]} scale={[0.34, 0.3 + rnd(i, 2) * 0.22, 0.34]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color={s.ebc > 50 ? '#e9cfa4' : '#fffaf0'} roughness={1} /></mesh>)}</group>
    <Particles n={80} color="#fff8dc" size={0.014} opacity={0.9} on={() => live.current.glass > 0.3 ? clamp((s.pack.vols - 1.2) / 2, 0.08, 1) : 0} move={(i, t, o) => { const q = (t * (0.18 + rnd(i, 4) * 0.2) + rnd(i, 1)) % 1, y = 0.18 + q * (level() - 0.2), a = rnd(i, 2) * 6.28, d = (0.25 + 0.7 * rnd(i, 3)) * gr(y); o.position.set(Math.sin(a) * d, y, Math.cos(a) * d); o.scale.setScalar(0.6 + q * 0.9) }} />
    <mesh geometry={outer} renderOrder={3}><meshPhysicalMaterial color="#ffffff" transparent opacity={0.17} roughness={0.02} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    {r.pack.tempC < 6 && <Particles n={46} color="#e6f1ff" size={0.012} opacity={0.75} on={() => live.current.glass} move={(i, _t, o) => { const y = 0.15 + rnd(i, 1) * 1.4, a = (rnd(i, 2) - 0.5) * 3; o.position.set(Math.sin(a) * gr(y) * 1.075, y, Math.cos(a) * gr(y) * 1.075) }} />}
  </group>
}
function Pipe({ pts }: { pts: [number, number, number][] }) {
  const g = useMemo(() => { const c = new THREE.CurvePath<THREE.Vector3>(), v = pts.map(p => new THREE.Vector3(...p)); for (let i = 1; i < v.length; i++) c.add(new THREE.LineCurve3(v[i - 1], v[i])); return v.slice(1).map((b, i) => ({ b, g: new THREE.TubeGeometry(new THREE.LineCurve3(v[i], b), 1, 0.07, 14) })) }, [pts])
  return <>{g.map((x, i) => <group key={i}><mesh geometry={x.g}><meshStandardMaterial {...COPPER} /></mesh><mesh position={x.b}><sphereGeometry args={[0.085, 16, 12]} /><meshStandardMaterial {...COPPER} color="#e9b08a" /></mesh></group>)}</>
}
const PIPE_A: [number, number, number][] = [[XS[1] + 0.8, 0.22, -0.4], [XS[2] - 0.8, 0.22, -0.4]], PIPE_B: [number, number, number][] = [[XS[2] + 0.8, 0.22, -0.4], [XS[2] + 1.75, 0.22, -0.4], [XS[2] + 1.75, 2, -0.4], [XS[3] - 0.5, 2, -0.4]]

function Rig() {
  const cam = useStore(s => s.cam), { camera, size, controls, invalidate } = useThree(), goal = useRef<{ p: THREE.Vector3; t: THREE.Vector3 } | null>(null)
  useEffect(() => {
    const aspect = size.width / size.height, half = Math.tan(THREE.MathUtils.degToRad(17)), wide = cam === null ? 14 : 3.9, tall = cam === null ? 5 : 4.6
    const d = Math.max(wide / 2 / (half * aspect), tall / 2 / half) + 0.8, x = cam === null ? 0 : XS[cam], y = cam === null ? 2.35 : cam === 4 ? 1.35 : 1.85
    goal.current = { t: new THREE.Vector3(x, y, 0), p: new THREE.Vector3(x + (cam === null ? 0 : -x * 0.05 + 0.5), y + (cam === null ? 0.9 : 0.7), d) }
    if (still) { camera.position.copy(goal.current.p); const c = controls as unknown as { target: THREE.Vector3; update(): void } | null; c?.target.copy(goal.current.t); c?.update(); invalidate() }
  }, [cam, size, camera, controls, invalidate])
  useEffect(() => { const c = controls as unknown as THREE.EventDispatcher<{ start: object }> | null; const stop = () => { goal.current = null }; c?.addEventListener('start', stop); return () => c?.removeEventListener('start', stop) }, [controls])
  useFrame((_, dt) => { const g = goal.current, c = controls as unknown as { target: THREE.Vector3; update(): void } | null; if (!g || !c) return; const k = 1 - Math.exp(-Math.min(dt, 0.1) * 4.5); camera.position.lerp(g.p, k); c.target.lerp(g.t, k); c.update(); if (camera.position.distanceTo(g.p) < 0.01) goal.current = null })
  return null
}
function World({ r, s, tags }: { r: Recipe; s: Result; tags: React.MutableRefObject<(HTMLButtonElement | null)[]> }) {
  const tiles = useTiles(), stage = useStore(x => x.stage), live = useRef(levels(r, s, null)), ring = useRef<THREE.Mesh>(null)
  useFrame((_, dt) => {
    const next = levels(r, s, get().p), k = get().playing || still ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 9)
    for (const key of Object.keys(next) as (keyof typeof next)[]) live.current[key] += (next[key] - live.current[key]) * k
    if (ring.current) ring.current.position.x += (XS[stage] - ring.current.position.x) * (still ? 1 : 1 - Math.exp(-dt * 8))
  })
  const hopK = clamp((r.equipment.hopperL / 7) ** (1 / 3), 0.6, 2), tops = [2.1 + 1.15 * hopK, 2.35, 3.5, 3.9, 2.45], v = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size }) => tops.forEach((y, i) => {
    const el = tags.current[i]; if (!el) return
    v.set(XS[i] + (i === 2 ? 0.95 : 0), y + 0.3, 0).project(camera)
    const hw = el.offsetWidth / 2 + 6, x = clamp((v.x + 1) / 2 * size.width, hw, Math.max(hw, size.width - hw)), t = clamp((1 - v.y) / 2 * size.height, 34, size.height - 34)
    el.style.transform = `translate(${x}px,${t}px) translate(-50%,-50%)`; el.style.opacity = '1'
  }))
  const vessels = [<Mill r={r} live={live} />, <MashTun r={r} s={s} live={live} color={s.hex} />, <Kettle r={r} s={s} live={live} />, <Fermenter r={r} s={s} live={live} />, <Glass r={r} s={s} live={live} />]
  return <>
    <color attach="background" args={['#d3e5fb']} />
    <ambientLight intensity={0.5} /><directionalLight position={[-5, 9, 8]} intensity={1.9} />
    <Environment frames={1} resolution={128}><color attach="background" args={['#8b98ad']} /><Lightformer intensity={3} position={[-4, 5, 5]} scale={[7, 4, 1]} /><Lightformer intensity={1.6} position={[6, 3, 4]} scale={[3, 6, 1]} /><Lightformer intensity={1} color="#ffd9a0" position={[0, -3, 5]} scale={[12, 2, 1]} /></Environment>
    <mesh position={[0, 1.4, -2.2]}><planeGeometry args={[30, 3]} /><meshStandardMaterial map={tiles} roughness={0.35} /></mesh>
    <mesh position={[0, 2.95, -2.14]}><boxGeometry args={[30, 0.08, 0.12]} /><meshStandardMaterial color="#f0b43c" roughness={0.4} /></mesh>
    <mesh position={[0, 6, -2.2]}><planeGeometry args={[60, 6.2]} /><meshBasicMaterial color="#d3e5fb" /></mesh>
    <mesh position={[0, -0.35, 0.2]}><boxGeometry args={[30, 0.7, 4.6]} /><meshStandardMaterial color="#f1f4f8" roughness={0.25} /></mesh>
    <mesh position={[0, -3.7, 0]}><boxGeometry args={[30, 6, 3.8]} /><meshStandardMaterial color="#b9d3f2" roughness={0.6} /></mesh>
    <Pipe pts={PIPE_A} /><Pipe pts={PIPE_B} />
    {vessels.map((v, i) => <group key={i} position-x={XS[i]} onClick={e => { e.stopPropagation(); if (e.delta < 6) goStage(i) }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
      {v}<mesh rotation-x={-Math.PI / 2} position-y={0.006}><circleGeometry args={[i === 4 ? 0.62 : 1.15, 40]} /><meshBasicMaterial color="#10214f" transparent opacity={0.16} depthWrite={false} /></mesh>
    </group>)}
    <mesh ref={ring} rotation-x={-Math.PI / 2} position={[XS[stage], 0.02, 0]}><ringGeometry args={[1.25, 1.31, 64]} /><meshBasicMaterial color="#1f4fb8" /></mesh>
    <OrbitControls makeDefault enablePan={false} enableZoom={false} minPolarAngle={0.9} maxPolarAngle={1.55} minAzimuthAngle={-0.75} maxAzimuthAngle={0.75} rotateSpeed={0.6} />
    <Rig />
  </>
}
class Guard extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  render() { return this.state.bad ? <p className="no3d">Este navegador no puede mostrar la cervecería en 3D. El resto funciona igual.</p> : this.props.children }
}
export default function Scene({ r, s }: { r: Recipe; s: Result }) {
  const box = useRef<HTMLDivElement>(null), [seen, setSeen] = useState(true)
  useEffect(() => { const o = new IntersectionObserver(e => setSeen(e[0].isIntersecting)); if (box.current) o.observe(box.current); return () => o.disconnect() }, [])
  const tags = useRef<(HTMLButtonElement | null)[]>([]), cam = useStore(x => x.cam), eq = r.equipment
  const over = [false, s.mash.volume > eq.mashTunL, s.boil.pre > eq.kettleL * 0.95, r.batchL > eq.fermenterL, false], names = ['Molino', 'Macerador', 'Olla', 'Fermentador', 'Tu cerveza']
  const info = [`${s.mill.loads} ${s.mill.loads === 1 ? 'carga' : 'cargas'} de tolva`, `${fmt(s.mash.volume, 0)} de ${fmt(eq.mashTunL, 0)} L`, `${fmt(s.boil.pre, 0)} de ${fmt(eq.kettleL, 0)} L`, `${fmt(r.batchL, 0)} de ${fmt(eq.fermenterL, 0)} L`, `${fmt(s.abv)} % y ${fmt(s.ibu, 0)} IBU`]
  return <><div ref={box} className="canvas"><Guard><Canvas flat frameloop={!seen ? 'never' : still ? 'demand' : 'always'} dpr={[1, 1.75]} camera={{ fov: 34, position: [0, 2.6, 16], near: 0.1, far: 60 }} gl={{ antialias: true, localClippingEnabled: true } as object} onCreated={({ gl }) => { gl.localClippingEnabled = true; gl.domElement.style.touchAction = 'pan-y' }}><World r={r} s={s} tags={tags} /></Canvas></Guard></div>
    <div className={'tagLayer' + (cam === null ? ' all' : '')}>{names.map((n, i) => cam === null || cam === i ? <button key={n} type="button" ref={el => { tags.current[i] = el }} className={'tag' + (over[i] ? ' over' : '')} onClick={() => goStage(i)}><b>{n}</b><span>{over[i] ? 'No cabe: ' : ''}{info[i]}</span></button> : null)}</div></>
}
