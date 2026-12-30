import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { memo, use, useMemo } from 'react'
import * as THREE from 'three'
import luz from '../assets/luz-barra.exr?url'
import grande from '../assets/fondo/taberna.webp?url'
import chica from '../assets/fondo/taberna@m.webp?url'
import { ligero } from './calidad'
import { mats } from './materiales'
let pedido: Promise<THREE.Texture> | undefined
export const cargarFondo = () => (pedido ??= fetch(ligero ? chica : grande).then(r => r.blob()).then(b => createImageBitmap(b, { imageOrientation: 'flipY' })).then(b => { const t = new THREE.Texture(b); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t }))
export const PASO = 1.8
export interface Mov { pos: number; arrastre: number; quieto: boolean }
/** Taberna: fondo desenfocado, luz cálida y barra de roble oscuro. El fondo se mueve menos que la barra, como a lo lejos */
export const Taberna = memo(function Taberna({ mov }: { mov: React.MutableRefObject<Mov> }) {
  const M = mats(), fondo = use(cargarFondo()), S = ligero ? 1024 : 2048
  const [barra, geo] = useMemo(() => {
    const m = M.roble.clone(); for (const k of ['map', 'normalMap', 'roughnessMap'] as const) { const t = m[k]!.clone(); t.needsUpdate = true; m[k] = t } m.color.set('#9a6a45'); m.roughness = 0.72; if (!ligero) { m.clearcoat = 0.17; m.clearcoatRoughness = 0.28 } m.envMapIntensity = 0.42
    const b = new THREE.BoxGeometry(60, 0.26, 5), p = b.attributes.position, n = b.attributes.normal, uv = b.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 3.2, (Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)) / 3.2); return [m, b] as const
  }, [M])
  useFrame(() => { const x = mov.current.pos * PASO; fondo.offset.x = (x * 0.42) / 25; for (const t of [barra.map, barra.normalMap, barra.roughnessMap]) t!.offset.x = x / 3.2 })
  return <>
    <color attach="background" args={['#1a0e07']} />
    <Environment files={luz} frames={1} resolution={ligero ? 128 : 512} environmentIntensity={0.74}>
      {/* una ventana a un lado y tres lámparas: pocos brillos y bien colocados */}
      <Lightformer form="rect" intensity={5.8} color="#ffe6bd" position={[-8, 3.4, 3.5]} scale={[1.05, 7, 1]} target={[0, 1, 0]} />{[-3, 0.5, 4].map(x => <Lightformer key={x} form="circle" intensity={9} color="#ffc983" position={[x, 7.5, 3]} scale={0.9} target={[0, 0, 0]} />)}
      <Lightformer form="rect" intensity={6.5} color="#e2f2ff" position={[7, 2, -2]} scale={[0.72, 8, 1]} target={[0,1,0]} />
      <Lightformer form="rect" intensity={3.6} color="#fff0ce" position={[-5, 1, -4]} scale={[1.25, 7, 1]} target={[0,1,0]} />
      <Lightformer form="rect" intensity={0.55} color="#7a3f18" position={[0, -5, 5]} scale={[24, 5, 1]} target={[0, 0, 0]} /><Lightformer form="rect" intensity={0.5} color="#2a1509" position={[2, 2, 9]} scale={[13, 9, 1]} target={[0, 1, 0]} />
    </Environment>
    <directionalLight position={[-6, 9, 7]} intensity={1.27} color="#ffe2b8" castShadow shadow-mapSize={[S, S]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={5} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={7} shadow-camera-bottom={-3} shadow-camera-near={1} shadow-camera-far={26} />
    <directionalLight position={[4, 3, -6]} intensity={1.18} color="#ffb765" />
    <mesh position={[0, 0.35, -6.5]}><planeGeometry args={[50, 12.5]} /><FondoMat t={fondo} /></mesh>
    <mesh position={[0, -0.13, 0.35]} geometry={geo} material={barra} receiveShadow />
  </>
})
function FondoMat({ t }: { t: THREE.Texture }) { t.repeat.x = 2; return <meshBasicMaterial map={t} toneMapped={false} /> }
