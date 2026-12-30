import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Recipe, Result } from '../../engine/src/index'
import { levels } from './levels'
import { get, goStage, useStore } from './store'
import { Glass } from './tres/Copa'
import { Botellas, clamp, Fermenter, Kettle, MashTun, Mill, Pipe } from './tres/Equipos'
import { Estudio, foto, Fundir, Lienzo, still } from './tres/Lienzo'
import { mats } from './tres/materiales'
import { fmt } from './ui'

const XS = [-6.1, -2.9, 0.5, 3.7, 6.3]
const PIPE_A: [number, number, number][] = [[XS[1] + 0.8, 0.22, -0.4], [XS[2] - 0.8, 0.22, -0.4]], PIPE_B: [number, number, number][] = [[XS[2] + 0.8, 0.22, -0.4], [XS[2] + 1.75, 0.22, -0.4], [XS[2] + 1.75, 2, -0.4], [XS[3] - 0.5, 2, -0.4]]

function Rig({ cam }: { cam: number | null }) {
  const { camera, size, controls, invalidate } = useThree(), goal = useRef<{ p: THREE.Vector3; t: THREE.Vector3 } | null>(null)
  useEffect(() => {
    const aspect = size.width / size.height, half = Math.tan(THREE.MathUtils.degToRad(17)), wide = cam === null ? 13.6 : cam === 4 ? 2.3 : 3.5, tall = cam === null ? 4.6 : cam === 4 ? 2.9 : cam === 1 ? 3.7 : 4.5
    const d = Math.max(wide / 2 / (half * aspect), tall / 2 / half) + (cam === 4 ? 0.6 : 0.9), x = cam === null ? 0 : XS[cam], y = cam === null ? 2.35 : [1.8, 1.45, 1.95, 1.95, 1.12][cam]
    goal.current = { t: new THREE.Vector3(x, y, 0), p: new THREE.Vector3(x + (cam === null ? 0 : cam === 4 ? 0.32 : -0.16 * d), y + (cam === null ? 0.9 : cam === 4 ? 0.6 : 1.14), d) }
    if (still) { camera.position.copy(goal.current.p); const c = controls as unknown as { target: THREE.Vector3; update(): void } | null; c?.target.copy(goal.current.t); c?.update(); invalidate() }
  }, [cam, size, camera, controls, invalidate])
  useEffect(() => { const c = controls as unknown as THREE.EventDispatcher<{ start: object }> | null; const stop = () => { goal.current = null }; c?.addEventListener('start', stop); return () => c?.removeEventListener('start', stop) }, [controls])
  useFrame((_, dt) => { const g = goal.current, c = controls as unknown as { target: THREE.Vector3; update(): void } | null; if (!g || !c) return; const k = 1 - Math.exp(-Math.min(dt, 0.1) * 4.5); camera.position.lerp(g.p, k); c.target.lerp(g.t, k); c.update(); if (camera.position.distanceTo(g.p) < 0.01) goal.current = null })
  return null
}
function World({ r, s, tags, cam }: { cam: number | null; r: Recipe; s: Result; tags: React.MutableRefObject<(HTMLButtonElement | null)[]> }) {
  const M = mats(), live = useRef(levels(r, s, null))
  useFrame((_, dt) => {
    const next = levels(r, s, get().p), k = get().playing || still ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 9)
    for (const key of Object.keys(next) as (keyof typeof next)[]) live.current[key] += (next[key] - live.current[key]) * k
  })
  const hopK = clamp((r.equipment.hopperL / 7) ** (1 / 3), 0.6, 2), tops = [2.1 + 1.15 * hopK, 2.35, 3.5, 3.9, 2.45], v = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size }) => tops.forEach((y, i) => {
    const el = tags.current[i]; if (!el) return
    v.set(XS[i] + (i === 2 ? 0.95 : 0), y + 0.3, 0).project(camera)
    const hw = el.offsetWidth / 2 + 6, x = clamp((v.x + 1) / 2 * size.width, hw, Math.max(hw, size.width - hw)), t = clamp((1 - v.y) / 2 * size.height, 34, size.height - 34)
    el.style.transform = `translate(${x}px,${t}px) translate(-50%,-50%)`; el.style.opacity = '1'
  }))
  const grupos = useRef<(THREE.Group | null)[]>([]), medidas = JSON.stringify([r.equipment.hopperL, r.equipment.mashTunL, r.equipment.kettleL, r.equipment.fermenterL, r.mill.gap]), gl = useThree(x => x.gl)
  // lo que queda fuera de cámara no se calcula ni se dibuja
  useFrame(({ camera, size, controls }) => { const t = (controls as unknown as { target: THREE.Vector3 } | null)?.target, c = camera as THREE.PerspectiveCamera; if (!t) return; const m = Math.tan(THREE.MathUtils.degToRad(c.fov / 2)) * c.position.distanceTo(t) * size.width / size.height + 2.1; grupos.current.forEach((g, i) => { const v = Math.abs(XS[i] - t.x) < m; if (g && g.visible !== v) { g.visible = v; gl.shadowMap.needsUpdate = true } }) })
  const vessels = [<Mill r={r} live={live} />, <MashTun r={r} s={s} live={live} color={s.hex} />, <Kettle r={r} s={s} live={live} />, <Fermenter r={r} s={s} live={live} />, <Glass x={XS[4]} r={r} s={s} live={live} />]
  return <>
    <Estudio />
    <Fundir k="fondo"><Botellas /><Pipe pts={PIPE_A} /><Pipe pts={PIPE_B} /></Fundir>
    {vessels.map((v, i) => <group key={i} ref={g => { grupos.current[i] = g }} position-x={XS[i]} onClick={e => { e.stopPropagation(); if (e.delta < 6) goStage(i) }} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
      <Fundir k={medidas}>{v}</Fundir><mesh rotation-x={-Math.PI / 2} position-y={0.006} scale={[1.05, 1.75, 1.6, 1.3, 0.95][i]} material={M.sombra}><circleGeometry args={[1, 48]} /></mesh>
    </group>)}
    <OrbitControls makeDefault enablePan={false} enableZoom={false} minPolarAngle={0.9} maxPolarAngle={1.55} minAzimuthAngle={-0.75} maxAzimuthAngle={0.75} rotateSpeed={0.6} />
    <Rig cam={cam} />
  </>
}
export default function Scene({ r, s, referencia }: { r: Recipe; s: Result; referencia?: boolean }) {
  const tags = useRef<(HTMLButtonElement | null)[]>([]), cam = useStore(x => x.cam), eq = r.equipment
  const over = [false, s.mash.volume > eq.mashTunL, s.boil.pre > eq.kettleL * 0.95, r.batchL > eq.fermenterL, false], names = ['Molino', 'Macerador', 'Olla', 'Fermentador', referencia ? 'Color del estilo' : 'Tu cerveza']
  const info = [`${s.mill.loads} ${s.mill.loads === 1 ? 'carga' : 'cargas'} de tolva`, `${fmt(s.mash.volume, 0)} de ${fmt(eq.mashTunL, 0)} L`, `${fmt(s.boil.pre, 0)} de ${fmt(eq.kettleL, 0)} L`, `${fmt(r.batchL, 0)} de ${fmt(eq.fermenterL, 0)} L`, referencia ? fmt(s.ebc, 0) + ' EBC' : `${fmt(s.abv)} % y ${fmt(s.ibu, 0)} IBU`]
  return <><Lienzo poster={foto('paso' + (cam ?? 4))}><World r={r} s={s} tags={tags} cam={cam} /></Lienzo>
    <div className={'tagLayer' + (cam === null ? ' all' : '')}>{names.map((n, i) => cam === null || cam === i ? <button key={n} type="button" ref={el => { tags.current[i] = el }} className={'tag' + (over[i] ? ' over' : '')} onClick={() => goStage(i)}><b>{n}</b><span>{over[i] ? 'No cabe: ' : ''}{info[i]}</span></button> : null)}</div></>
}

/** Vista de la sugerencia sin mover la cámara ni tocar la receta en edición. */
export function VasoPropuesto({ r, s }: { r: Recipe; s: Result }) {
  const live = useRef(levels(r, s, null))
  return <Lienzo poster={foto('paso4')}>
    <Estudio />
    <Botellas />
    <group position-x={XS[4]}><Glass x={XS[4]} r={r} s={s} live={live} /></group>
    <OrbitControls makeDefault enablePan={false} enableZoom={false} minPolarAngle={0.9} maxPolarAngle={1.55} minAzimuthAngle={-0.75} maxAzimuthAngle={0.75} />
    <Rig cam={4} />
  </Lienzo>
}
