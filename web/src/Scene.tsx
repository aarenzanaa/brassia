import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, OrbitControls, PerformanceMonitor } from '@react-three/drei'
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import type { Recipe, Result } from '../../engine/src/index'
import luz from './assets/taller.exr?url'
import { levels } from './levels'
import { get, goStage, useStore } from './store'
import { Botellas, clamp, Fermenter, Glass, Kettle, MashTun, Mill, Pipe, still } from './tres/Equipos'
import { mats } from './tres/materiales'
import { fmt } from './ui'

const XS = [-6.1, -2.9, 0.5, 3.7, 6.3]
const PIPE_A: [number, number, number][] = [[XS[1] + 0.8, 0.22, -0.4], [XS[2] - 0.8, 0.22, -0.4]], PIPE_B: [number, number, number][] = [[XS[2] + 0.8, 0.22, -0.4], [XS[2] + 1.75, 0.22, -0.4], [XS[2] + 1.75, 2, -0.4], [XS[3] - 0.5, 2, -0.4]]

function Rig() {
  const cam = useStore(s => s.cam), { camera, size, controls, invalidate } = useThree(), goal = useRef<{ p: THREE.Vector3; t: THREE.Vector3 } | null>(null)
  useEffect(() => {
    const aspect = size.width / size.height, half = Math.tan(THREE.MathUtils.degToRad(17)), wide = cam === null ? 13.6 : cam === 4 ? 2.3 : 3.5, tall = cam === null ? 4.6 : cam === 4 ? 2.9 : cam === 1 ? 3.7 : 4.5
    const d = Math.max(wide / 2 / (half * aspect), tall / 2 / half) + (cam === 4 ? 0.6 : 0.9), x = cam === null ? 0 : XS[cam], y = cam === null ? 2.35 : [1.8, 1.45, 1.95, 1.95, 1.12][cam]
    goal.current = { t: new THREE.Vector3(x, y, 0), p: new THREE.Vector3(x + (cam === null ? 0 : -x * 0.05 + 0.5), y + (cam === null ? 0.9 : cam === 4 ? 0.35 : 0.75), d) }
    if (still) { camera.position.copy(goal.current.p); const c = controls as unknown as { target: THREE.Vector3; update(): void } | null; c?.target.copy(goal.current.t); c?.update(); invalidate() }
  }, [cam, size, camera, controls, invalidate])
  useEffect(() => { const c = controls as unknown as THREE.EventDispatcher<{ start: object }> | null; const stop = () => { goal.current = null }; c?.addEventListener('start', stop); return () => c?.removeEventListener('start', stop) }, [controls])
  useFrame((_, dt) => { const g = goal.current, c = controls as unknown as { target: THREE.Vector3; update(): void } | null; if (!g || !c) return; const k = 1 - Math.exp(-Math.min(dt, 0.1) * 4.5); camera.position.lerp(g.p, k); c.target.lerp(g.t, k); c.update(); if (camera.position.distanceTo(g.p) < 0.01) goal.current = null })
  return null
}
function World({ r, s, tags }: { r: Recipe; s: Result; tags: React.MutableRefObject<(HTMLButtonElement | null)[]> }) {
  const M = mats(), live = useRef(levels(r, s, null))
  useFrame((_, dt) => {
    const next = levels(r, s, get().p), k = get().playing || still ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 9)
    for (const key of Object.keys(next) as (keyof typeof next)[]) live.current[key] += (next[key] - live.current[key]) * k
  })
  const [wall, bench] = useMemo(() => {
    const w = new THREE.PlaneGeometry(40, 3.1), b = new THREE.BoxGeometry(40, 0.26, 4.8), escala = (g: THREE.BufferGeometry, u: number) => { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / u, (Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)) / u) }
    escala(w, 3.1); escala(b, 3.2); return [w, b]
  }, [])
  const hopK = clamp((r.equipment.hopperL / 7) ** (1 / 3), 0.6, 2), tops = [2.1 + 1.15 * hopK, 2.35, 3.5, 3.9, 2.45], v = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size }) => tops.forEach((y, i) => {
    const el = tags.current[i]; if (!el) return
    v.set(XS[i] + (i === 2 ? 0.95 : 0), y + 0.3, 0).project(camera)
    const hw = el.offsetWidth / 2 + 6, x = clamp((v.x + 1) / 2 * size.width, hw, Math.max(hw, size.width - hw)), t = clamp((1 - v.y) / 2 * size.height, 34, size.height - 34)
    el.style.transform = `translate(${x}px,${t}px) translate(-50%,-50%)`; el.style.opacity = '1'
  }))
  const vessels = [<Mill r={r} live={live} />, <MashTun r={r} s={s} live={live} color={s.hex} />, <Kettle r={r} s={s} live={live} />, <Fermenter r={r} s={s} live={live} />, <Glass r={r} s={s} live={live} />]
  return <>
    <color attach="background" args={['#cfe0f3']} />
    <Environment files={luz} frames={1} resolution={512} environmentIntensity={0.7}>
      {/* pantallas de estudio: dibujan los brillos alargados del metal y el cristal */}
      <Lightformer form="rect" intensity={7} color="#fff6ea" position={[-7, 3, 5]} rotation-y={0.9} scale={[1.6, 9, 1]} target={[0, 1, 0]} /><Lightformer form="rect" intensity={4} color="#eaf3ff" position={[8, 3, 3]} scale={[1, 9, 1]} target={[0, 1, 0]} />
      <Lightformer form="rect" intensity={2.4} position={[0, 9, 2]} scale={[12, 3, 1]} target={[0, 0, 0]} />{[-3.2, 3.6].map(x => <Lightformer key={x} form="rect" color="#1b1d20" intensity={1} position={[x, 1, 8]} scale={[1.8, 9, 1]} target={[0, 1, 0]} />)}
      <Lightformer form="rect" intensity={0.9} color="#fff" position={[0, -5, 6]} scale={[24, 5, 1]} target={[0, 0, 0]} />
    </Environment>
    <directionalLight position={[-6, 9, 7]} intensity={1.9} color="#fff2df" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={5} shadow-camera-left={-11} shadow-camera-right={11} shadow-camera-top={8} shadow-camera-bottom={-4} shadow-camera-near={1} shadow-camera-far={28} />
    <directionalLight position={[7, 4, 6]} intensity={0.3} color="#dbe9ff" />
    <mesh position={[0, 1.55, -2.2]} geometry={wall} material={M.azulejo} receiveShadow />
    <mesh position={[0, 3.14, -2.13]} material={M.roble} castShadow receiveShadow><boxGeometry args={[40, 0.09, 0.2]} /></mesh>
    <mesh position={[0, 7.15, -2.2]} material={M.pared} receiveShadow><planeGeometry args={[40, 8]} /></mesh>
    <mesh position={[0, -0.13, 0.2]} geometry={bench} material={M.roble} receiveShadow castShadow />
    <mesh position={[0, -3.3, 0]} material={M.mueble} receiveShadow><boxGeometry args={[40, 6, 4.1]} /></mesh>
    <Botellas />
    <Pipe pts={PIPE_A} /><Pipe pts={PIPE_B} />
    {vessels.map((v, i) => <group key={i} position-x={XS[i]} onClick={e => { e.stopPropagation(); if (e.delta < 6) goStage(i) }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
      {v}<mesh rotation-x={-Math.PI / 2} position-y={0.006} scale={[1.05, 1.75, 1.6, 1.3, 0.95][i]} material={M.sombra}><circleGeometry args={[1, 48]} /></mesh>
    </group>)}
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
  const box = useRef<HTMLDivElement>(null), [seen, setSeen] = useState(true), [dpr, setDpr] = useState(() => Math.min(2, devicePixelRatio))
  useEffect(() => { const o = new IntersectionObserver(e => setSeen(e[0].isIntersecting)); if (box.current) o.observe(box.current); return () => o.disconnect() }, [])
  const tags = useRef<(HTMLButtonElement | null)[]>([]), cam = useStore(x => x.cam), eq = r.equipment
  const over = [false, s.mash.volume > eq.mashTunL, s.boil.pre > eq.kettleL * 0.95, r.batchL > eq.fermenterL, false], names = ['Molino', 'Macerador', 'Olla', 'Fermentador', 'Tu cerveza']
  const info = [`${s.mill.loads} ${s.mill.loads === 1 ? 'carga' : 'cargas'} de tolva`, `${fmt(s.mash.volume, 0)} de ${fmt(eq.mashTunL, 0)} L`, `${fmt(s.boil.pre, 0)} de ${fmt(eq.kettleL, 0)} L`, `${fmt(r.batchL, 0)} de ${fmt(eq.fermenterL, 0)} L`, `${fmt(s.abv)} % y ${fmt(s.ibu, 0)} IBU`]
  return <><div ref={box} className="canvas"><Guard><Canvas shadows="percentage" frameloop={!seen ? 'never' : still ? 'demand' : 'always'} dpr={dpr} camera={{ fov: 34, position: [0, 2.6, 16], near: 0.1, far: 60 }} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.86, powerPreference: 'high-performance' }} onCreated={({ gl }) => { gl.localClippingEnabled = true; gl.transmissionResolutionScale = 0.75; gl.domElement.style.touchAction = 'pan-y' }}><PerformanceMonitor onDecline={() => setDpr(d => Math.max(1, d - 0.35))} /><World r={r} s={s} tags={tags} /></Canvas></Guard></div>
    <div className={'tagLayer' + (cam === null ? ' all' : '')}>{names.map((n, i) => cam === null || cam === i ? <button key={n} type="button" ref={el => { tags.current[i] = el }} className={'tag' + (over[i] ? ' over' : '')} onClick={() => goStage(i)}><b>{n}</b><span>{over[i] ? 'No cabe: ' : ''}{info[i]}</span></button> : null)}</div></>
}
