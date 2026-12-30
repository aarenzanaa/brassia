import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei'
import { Component, memo, Suspense, use, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import luz from '../assets/luz-taller.exr?url'
import { ligero } from './calidad'
import { EXPOSICION } from './color'
import { mats } from './materiales'
import { cargarTexturas } from './texturas'
export const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
// Se piden en cuanto se descarga este módulo, sin esperar a dibujar
void cargarTexturas().catch(() => {})
const fotos = import.meta.glob('../assets/foto/*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>
export const foto = (k: string) => fotos[`../assets/foto/${k}${ligero ? '-m' : ''}.webp`]

/** Junta las piezas fijas que comparten material: muchas menos órdenes para la gráfica */
export function Fundir({ k, children }: { k: string; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null), gl = useThree(s => s.gl)
  useLayoutEffect(() => {
    const g = ref.current!; g.updateWorldMatrix(true, true); const inv = g.matrixWorld.clone().invert(), lotes = new Map<THREE.Material, THREE.Mesh[]>(), nuevas: THREE.Mesh[] = []
    const ver = (o: THREE.Object3D) => { if (o.userData.mueve) return; if (o.userData.fijo) { const m = o as THREE.Mesh, k = m.material as THREE.Material; lotes.set(k, [...(lotes.get(k) ?? []), m]) } o.children.forEach(ver) }; g.children.forEach(ver)
    for (const [mat, ms] of lotes) {
      if (ms.length < 2) continue
      const gs = ms.map(m => { const q = m.geometry.clone(); for (const a of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(a)) q.deleteAttribute(a); const n = q.attributes.position.count; if (!q.attributes.uv) q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2)); if (!q.index) q.setIndex(Array.from({ length: n }, (_, i) => i)); q.morphAttributes = {}; q.clearGroups(); return q.applyMatrix4(inv.clone().multiply(m.matrixWorld)) }), u = mergeGeometries(gs); gs.forEach(q => q.dispose()); if (!u) continue
      const mesh = new THREE.Mesh(u, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.raycast = () => {}; g.add(mesh); nuevas.push(mesh); ms.forEach(m => { m.visible = false })
    }
    gl.shadowMap.needsUpdate = true
    return () => { nuevas.forEach(m => { g.remove(m); m.geometry.dispose() }); lotes.forEach(ms => ms.forEach(m => { m.visible = true })) }
  }, [k, gl])
  return <group ref={ref}>{children}</group>
}
/** Pared, encimera y luz de estudio, comunes a todas las escenas */
export const Estudio = memo(function Estudio({ mueble = true, lejos = false }: { mueble?: boolean; lejos?: boolean }) {
  const M = mats(), [wall, bench] = useMemo(() => {
    const w = new THREE.PlaneGeometry(40, 3.1), b = new THREE.BoxGeometry(40, 0.26, 4.8), escala = (g: THREE.BufferGeometry, u: number) => { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / u, (Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)) / u) }
    escala(w, 3.1); escala(b, 3.2); return [w, b]
  }, []), S = ligero ? 1024 : 2048
  return <>
    <color attach="background" args={['#cfe0f3']} />
    <Environment files={luz} frames={1} resolution={ligero ? 128 : 512} environmentIntensity={0.71}>
      {/* pantallas de estudio: dibujan los brillos alargados del metal y el cristal */}
      <Lightformer form="rect" intensity={5.4} color="#fff6ea" position={[-7, 3, 5]} rotation-y={0.9} scale={[1.6, 9, 1]} target={[0, 1, 0]} /><Lightformer form="rect" intensity={3.2} color="#eaf3ff" position={[8, 3, 3]} scale={[1, 9, 1]} target={[0, 1, 0]} />
      <Lightformer form="rect" intensity={2.4} position={[0, 9, 2]} scale={[12, 3, 1]} target={[0, 0, 0]} />{[-3.2, 3.6].map(x => <Lightformer key={x} form="rect" color="#1b1d20" intensity={1} position={[x, 1, 8]} scale={[1.8, 9, 1]} target={[0, 1, 0]} />)}
      {[-1, 1].map(lado => <Lightformer key={lado} form="rect" intensity={0.08} color="#17202c" position={[lado * 7, 2, 1]} scale={[3, 10, 1]} target={[0, 1, 0]} />)}
      <Lightformer form="rect" intensity={0.9} color="#fff" position={[0, -5, 6]} scale={[24, 5, 1]} target={[0, 0, 0]} />
    </Environment>
    <directionalLight position={[-6, 9, 7]} intensity={1.9} color="#fff2df" castShadow shadow-mapSize={[S, S]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={5} shadow-camera-left={-11} shadow-camera-right={11} shadow-camera-top={8} shadow-camera-bottom={-4} shadow-camera-near={1} shadow-camera-far={28} />
    <directionalLight position={[7, 4, 6]} intensity={0.3} color="#dbe9ff" />
    {lejos ? <mesh position={[0, 1.55, -3]} scale={[1, 4, 1]} geometry={wall} material={M.azulejoLejos} receiveShadow /> : <><mesh position={[0, 1.55, -2.2]} geometry={wall} material={M.azulejo} receiveShadow />
    <mesh position={[0, 3.14, -2.13]} material={M.roble} castShadow receiveShadow><boxGeometry args={[40, 0.09, 0.2]} /></mesh>
    <mesh position={[0, 7.15, -2.2]} material={M.pared} receiveShadow><planeGeometry args={[40, 8]} /></mesh></>}
    <mesh position={[0, -0.13, 0.2]} geometry={bench} material={M.roble} receiveShadow castShadow />
    {mueble && <mesh position={[0, -3.3, 0]} material={M.mueble} receiveShadow><boxGeometry args={[40, 6, 4.1]} /></mesh>}
  </>
})
/** Prepara los materiales sin bloquear la página y avisa cuando ya hay imagen */
function Listo({ onListo, onVisto, sombras }: { onListo: () => void; onVisto: () => void; sombras: boolean }) {
  const { gl, scene, camera, invalidate } = useThree(), n = useRef(0)
  useEffect(() => { let vivo = true; gl.shadowMap.autoUpdate = sombras; gl.shadowMap.needsUpdate = true; gl.compileAsync(scene, camera).catch(() => {}).then(() => { if (vivo) { onListo(); invalidate() } }); return () => { vivo = false } }, [])
  useFrame(() => { n.current++; if (n.current < 4) { gl.shadowMap.needsUpdate = true; invalidate() } if (n.current === 3) onVisto() })
  return null
}
/** En móviles, 30 imágenes por segundo: la mitad de trabajo y de batería */
function Ritmo() { const invalidate = useThree(s => s.invalidate); useEffect(() => { let id = 0, i = 0; const f = () => { if (++i % 2) invalidate(); id = requestAnimationFrame(f) }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id) }, [invalidate]); return null }
function Cargado({ children }: { children: ReactNode }) { use(cargarTexturas()); return children }
class Guard extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  render() { return this.state.bad ? <p className="no3d">Este navegador no puede mostrar la imagen en 3D. El resto funciona igual.</p> : this.props.children }
}
export function Lienzo({ poster, sombras = false, children, onVisto }: { poster?: string; sombras?: boolean; children: ReactNode; onVisto?: () => void }) {
  const box = useRef<HTMLDivElement>(null), [seen, setSeen] = useState(true), [listo, setListo] = useState(false), [visto, setVisto] = useState(false), [dpr, setDpr] = useState(() => Math.min(ligero ? 1.5 : 2, devicePixelRatio))
  useEffect(() => { const o = new IntersectionObserver(e => setSeen(e[0].isIntersecting)); if (box.current) o.observe(box.current); return () => o.disconnect() }, [])
  const anda = listo && seen
  return <><div ref={box} className="canvas"><Guard><Canvas shadows="percentage" frameloop={!anda ? 'never' : still || ligero ? 'demand' : 'always'} dpr={dpr} camera={{ fov: 34, position: [0, 2.6, 16], near: 0.1, far: 60 }} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: EXPOSICION, powerPreference: 'high-performance' }} onCreated={({ gl }) => { gl.localClippingEnabled = true; gl.transmissionResolutionScale = ligero ? 0.6 : 0.85; gl.domElement.style.touchAction = 'pan-y' }}>
    {!still && <PerformanceMonitor bounds={() => ligero ? [18, 30] : [38, 60]} onDecline={() => setDpr(d => Math.max(1, d - 0.3))} />}{anda && ligero && !still && <Ritmo />}
    <Suspense fallback={null}><Cargado>{children}<Listo sombras={sombras} onListo={() => setListo(true)} onVisto={() => { setVisto(true); onVisto?.() }} /></Cargado></Suspense></Canvas></Guard></div>
    {poster && <img className={'foto' + (visto ? ' fuera' : '')} src={poster} alt="" aria-hidden="true" />}{!visto && <span className="cargando" role="status">Preparando el 3D…</span>}</>
}
