import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { memo, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { avanzar, CAPACIDAD, servida, vasoVacio, type EstadoVaso, type Tirada, type Vaso } from '../../../engine/src/index'
import { ligero } from './calidad'
import { Botellas, burbuja, clamp, G, GH, gr, Particles, useGeo, vidrio, Z } from './Equipos'
import { rnd, torno, tubo } from './formas'
import { Estudio, foto, Fundir, Lienzo, still } from './Lienzo'
import { liquido, mats } from './materiales'
import * as T from './texturas'

const FONDO = 0.2, BORDE = GH + 0.1, BOCA = 2.78 // alturas del vaso por dentro y de la boca del grifo
// volumen acumulado del vaso a cada altura, para que suba más despacio donde es más ancho
const N = 80, VOL = (() => { const v = [0]; for (let i = 1; i <= N; i++) { const y = FONDO + (BORDE - FONDO) * i / N; v.push(v[i - 1] + gr(y) ** 2) } return v.map(x => x / v[N]) })()
const altura = (ml: number) => { const q = clamp(ml / CAPACIDAD, 0, 1.12); if (q >= 1) return BORDE + (q - 1) * 1.6; let i = 1; while (i < N && VOL[i] < q) i++; const k = (q - VOL[i - 1]) / (VOL[i] - VOL[i - 1] || 1); return FONDO + (BORDE - FONDO) * (i - 1 + k) / N }
export interface Mando { abrir: () => void; cerrar: () => void; vaciar: () => void }

function Torre({ estado, nombre }: { estado: React.MutableRefObject<EstadoVaso>; nombre: string }) {
  const M = mats(), man = useRef<THREE.Group>(null)
  const g = useGeo(() => ({ base: torno([[0, 0], [0.5, 0], [0.5, 0.05], [0.44, 0.09], [0.26, 0.13], [0.235, 0.2]], 64, false), col: torno([[0.235, 0.18], [0.225, 0.3], [0.22, 3.2], [0.24, 3.26], [0.3, 3.3], [0.3, 3.38], [0.24, 3.42], [0.22, 3.5], [0.19, 3.62], [0.1, 3.7], [0, 3.72]], 72, false), cano: tubo([[0, 3.1, -0.02], [0, 3.1, 0.62], [0, BOCA, 0.62]], 0.062, 0.13), cuerpo: torno([[0, -0.2], [0.095, -0.2], [0.11, -0.16], [0.11, 0.1], [0.085, 0.14], [0.085, 0.2], [0.06, 0.24], [0, 0.24]], 40, false), mango: torno([[0, 0], [0.05, 0], [0.055, 0.06], [0.075, 0.12], [0.1, 0.5], [0.115, 0.85], [0.1, 0.98], [0.05, 1.03], [0, 1.035]], 40), boca: torno([[0.05, 0], [0.078, 0.01], [0.082, 0.05], [0.07, 0.1], [0.06, 0.12]], 32, false), rejilla: new THREE.BoxGeometry(1.7, 0.025, 0.035) }), [])
  const placa = useMemo(() => { const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d')!; x.fillStyle = '#f7f1e3'; x.fillRect(0, 0, 512, 512); x.strokeStyle = '#1f4fb8'; x.lineWidth = 16; x.beginPath(); x.arc(256, 256, 236, 0, 7); x.stroke(); x.fillStyle = '#1a2436'; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = nombre.split(/\s+/), l: string[] = []; for (const p of w) { if (l.length && (l.at(-1) + ' ' + p).length <= 10) l[l.length - 1] += ' ' + p; else l.push(p) } const n = l.slice(0, 4), s = Math.min(96, 390 / Math.max(...n.map(q => q.length)) * 2.0, 330 / n.length); x.font = `700 ${s}px Figtree Variable, sans-serif`; n.forEach((q, i) => x.fillText(q, 256, 256 + (i - (n.length - 1) / 2) * s * 1.08, 400)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }, [nombre]); useEffect(() => () => placa.dispose(), [placa])
  useFrame((_, dt) => { const m = man.current; if (m) m.rotation.x += ((estado.current.abierto ? 0.62 : -0.06) - m.rotation.x) * (still ? 1 : 1 - Math.exp(-dt * 11)) })
  return <group position={[0, 0, -0.62]}>
    <Z g={g.base} m={M.pulido} /><Z g={g.col} m={M.pulido} /><Z g={G.cil} m={M.pulido} rotation-x={Math.PI / 2} position={[0, 3.1, 0.24]} scale={[0.12, 0.08, 0.12]} /><Z g={G.hex} m={M.laton} rotation-x={Math.PI / 2} position={[0, 3.1, 0.31]} scale={[0.1, 0.07, 0.1]} />
    <Z g={g.cano} m={M.pulido} /><Z g={g.cuerpo} m={M.pulido} position={[0, 3.12, 0.44]} /><Z g={g.boca} m={M.pulido} position={[0, BOCA - 0.03, 0.62]} />
    <group ref={man} userData={{ mueve: true }} position={[0, 3.34, 0.44]}><Z g={G.cil} m={M.laton} position-y={0.05} scale={[0.05, 0.1, 0.05]} /><Z g={g.mango} m={M.esmalte} position-y={0.1} /><Z g={G.cil} m={M.laton} position-y={0.13} scale={[0.068, 0.04, 0.068]} />
      <group position={[0, 0.72, 0.09]}><Z g={G.cil} m={M.laton} rotation-x={Math.PI / 2} position-z={0.012} scale={[0.27, 0.05, 0.27]} /><mesh geometry={G.disco} position-z={0.04} scale={0.245}><meshStandardMaterial map={placa} roughness={0.4} /></mesh></group></group>
    {/* bandeja de goteo */}
    <Z g={G.caja} m={M.acero} position={[0, 0.035, 0.78]} scale={[1.9, 0.07, 1.42]} /><Z g={G.caja} m={M.negro} position={[0, 0.072, 0.78]} scale={[1.76, 0.004, 1.28]} />
    {Array.from({ length: 15 }, (_, i) => <Z key={i} g={g.rejilla} m={M.pulido} position={[0, 0.088, 0.2 + i * 0.083]} />)}{[-0.6, 0, 0.6].map(x => <Z key={x} g={G.caja} m={M.pulido} position={[x, 0.08, 0.78]} scale={[0.03, 0.02, 1.26]} />)}
  </group>
}

function Copa({ q, modo, estado, haze }: { q: Tirada; modo: Vaso; estado: React.MutableRefObject<EstadoVaso>; haze: number }) {
  const M = mats(), oscura = q.hex, top = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), []), bajo = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []), alto = useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), [])
  const [mb, me, mt, mc, base] = useMemo(() => { const b = liquido(oscura, 0.95, haze); b.clippingPlanes = [top]; b.side = THREE.FrontSide; const e = M.espuma.clone(); e.clippingPlanes = [bajo, alto]; e.side = THREE.DoubleSide; const t = M.espuma.clone(); t.side = THREE.DoubleSide; const c = liquido(oscura, 0.13, haze); return [b, e, t, c, vidrio()] }, [oscura, haze, M, top, bajo, alto])
  useEffect(() => () => { [mb, me, mt, mc, base].forEach(m => m.dispose()) }, [mb, me, mt, mc, base])
  useEffect(() => { const c = new THREE.Color('#efe2c4').lerp(new THREE.Color('#b98a55'), clamp((new THREE.Color(oscura).getHSL({ h: 0, s: 0, l: 0 }).l < 0.2 ? 1 : 0), 0, 1)); me.color.copy(c); mt.color.copy(c) }, [me, mt, oscura])
  const perfil = (f: number, a: number, b: number): [number, number][] => Array.from({ length: 30 }, (_, i) => { const y = a + (b - a) * i / 29; return [gr(y) * f, y] })
  const g = useGeo(() => ({ fuera: torno([[gr(0) * 0.96, 0.0], [gr(0) * 1.06, 0.03], ...perfil(1.075, 0.07, GH + 0.13)], 88, false), dentro: torno([[0, FONDO - 0.03], [gr(FONDO) * 0.8, FONDO - 0.025], ...perfil(0.995, FONDO + 0.01, GH + 0.12)], 88, false), fondo: torno([[0, 0.02], [gr(0) * 0.95, 0.015], [gr(0) * 1.04, 0.04], [gr(0.12) * 1.06, 0.12], [gr(0.17) * 0.96, 0.17], [0, 0.165]], 64, false), copete: torno([[1.0, -0.25], [1.02, 0], [1.03, 0.25], [0.97, 0.55], [0.76, 0.82], [0.42, 0.96], [0, 1]], 72), chorro: new THREE.CylinderGeometry(1, 0.82, 1, 20, 12, true), encaje: torno(perfil(0.99, FONDO + 0.4, GH + 0.1), 64, false) }), [])
  const vaso = useRef<THREE.Group>(null), body = useRef<THREE.Mesh>(null), esp = useRef<THREE.Mesh>(null), tapa = useRef<THREE.Mesh>(null), copete = useRef<THREE.Mesh>(null), sup = useRef<THREE.Mesh>(null), ch = useRef<THREE.Mesh>(null), lam = useRef<THREE.Mesh>(null), L = useRef({ y: 0, yf: 0, golpe: 0, a: 0, abre: 0, lleno: 0, dx: 0, xg: 0 }), claro = useMemo(() => new THREE.Color(), []), fondo = useMemo(() => mb.color.clone(), [mb]), puro = useMemo(() => new THREE.Color(oscura), [oscura]), gl = useThree(s => s.gl)
  useFrame(({ clock }, dt0) => {
    const dt = Math.min(dt0, 0.05); if (!still) estado.current = avanzar(estado.current, q, modo, dt)
    const e = estado.current, l = L.current, a = e.incl * 0.72, v = vaso.current; if (!v) return
    // al inclinarlo, el borde queda bajo el grifo y el chorro cae por la pared
    v.rotation.z = a; v.position.set(Math.sin(a) * 1.72, 0.1 + Math.sin(a) * 0.5, 0)
    if (Math.abs(a - l.a) > 0.002) gl.shadowMap.needsUpdate = true
    const cos = Math.cos(a), medio = (h: number) => v.position.y + h * cos - (a > 0.02 ? Math.sin(a) * 0.12 : 0), hb = altura(e.beer), hf = altura(e.beer + e.foam), y = medio(hb), yf = medio(hf) + 0.0001
    l.a = a; l.y = y; l.yf = yf; l.lleno = e.beer / CAPACIDAD; l.dx = v.position.x
    top.constant = y; bajo.constant = -y; alto.constant = Math.min(yf, 9)
    if (body.current) body.current.visible = e.beer > 1
    const hay = e.foam > 1; if (esp.current) esp.current.visible = hay
    const disco = (m: THREE.Mesh | null, h: number, on: boolean, wy: number) => { if (!m) return; m.visible = on; const r = gr(clamp(h, FONDO, GH + 0.1)) * 0.99; m.position.set(v.position.x - Math.sin(a) * h, wy, 0); m.scale.set(r / Math.max(0.6, cos), r, 1) }
    disco(tapa.current, hf, hay && hf < BORDE, yf); disco(sup.current, hb, e.beer > 1 && !hay, y)
    if (copete.current) { const over = hf - (BORDE - 0.1), on = hay && over > 0 && a < 0.12; copete.current.visible = on; const r = gr(GH); copete.current.position.set(v.position.x, medio(BORDE - 0.03), 0); copete.current.scale.set(r, 0.07 + clamp(over, 0, 0.3) * 0.8, r) }
    // burbujas finas en suspensión mientras se tira: enturbian y aclaran el color, luego suben
    const tb = e.turbio * (0.35 + q.burbujas * 0.65); claro.copy(puro).lerp(BLANCO, tb * 0.22)
    if (ligero) { mb.color.copy(fondo).lerp(BLANCO, tb * 0.07); mb.emissive.copy(mb.color); mb.opacity = Math.min(0.98, 0.88 + haze * 0.01 + tb * 0.1) } else { mb.attenuationColor.copy(claro); mb.roughness = 0.03 + haze * 0.035 + tb * 0.3; mb.emissive.copy(claro); mb.emissiveIntensity = 0.12 + tb * 0.12 }
    // chorro: arranca y se corta por gravedad
    l.abre += ((e.abierto ? 1 : 0) - l.abre) * (1 - Math.exp(-dt * (e.abierto ? 14 : 9)))
    // pared baja del vaso inclinado: dónde la toca el chorro y dónde se junta con la cerveza
    const boca = BOCA - 0.03; let pared = v.position.y + FONDO, hp = FONDO, hn = FONDO; l.xg = 0
    if (a > 0.05) { for (let h = GH; h > FONDO; h -= 0.02) { const px = v.position.x - Math.sin(a) * h - cos * gr(h) * 0.96, py = v.position.y + h * cos - Math.sin(a) * gr(h) * 0.96; if (px < 0) { pared = py; hp = h } if (py > y) { hn = h; l.xg = px } } if (y >= pared) l.xg = 0 }
    if (lam.current) { const on = l.abre > 0.1 && a > 0.05 && pared > y + 0.04, H = Math.max(0.02, hp - hn); lam.current.visible = on; if (on) { const h = (hp + hn) / 2, r0 = gr(hp) * 0.96, r1 = gr(hn) * 0.96; lam.current.position.set(-(r0 + r1) / 2 + 0.012, h, 0); lam.current.rotation.z = Math.atan2(r0 - r1, H); lam.current.scale.set(0.022, H, 0.085 + 0.03 * Math.sin(clock.elapsedTime * 9)) } }
    l.golpe = Math.max(hay ? yf - 0.03 : y, a > 0.05 ? pared : 0); const c = ch.current
    if (c) { c.visible = l.abre > 0.03; const top_ = boca, bot = e.abierto ? l.golpe : l.golpe, H = Math.max(0.02, top_ - bot); c.position.y = bot + H / 2; const w = 0.047 * (0.3 + 0.7 * l.abre), s = still ? 0 : Math.sin(clock.elapsedTime * 31) * 0.05; c.scale.set(w * (1 + s), H, w * (1 - s)) }
    if (!ligero) mc.normalMap && (mc.normalMap.offset.y = clock.elapsedTime * 2.4)
  })
  useMemo(() => { const o = T.ondas().clone(); o.repeat.set(1, 1.5); o.needsUpdate = true; mc.normalMap = o; mc.normalScale.set(0.5, 0.5) }, [mc])
  const enVaso = (i: number, h: number, d: number, ang: number, o: THREE.Object3D) => o.position.set(L.current.dx + Math.sin(ang) * d - Math.sin(L.current.a) * h, 0.1 + h * Math.cos(L.current.a), Math.cos(ang) * d)
  return <>
    <mesh ref={ch} geometry={g.chorro} material={mc} />
    <group ref={vaso}><mesh ref={lam} geometry={G.cil} material={mc} /><mesh geometry={g.fondo} material={base} /><mesh ref={body} geometry={g.dentro} material={mb} castShadow /><mesh ref={esp} geometry={g.dentro} material={me} castShadow /><mesh geometry={g.fuera} material={M.vaso} renderOrder={6} /><mesh geometry={G.aro} material={M.cristal} renderOrder={6} rotation-x={Math.PI / 2} position-y={GH + 0.13} scale={[gr(GH) * 1.06, gr(GH) * 1.06, 0.5]} /></group>
    <mesh ref={tapa} rotation-x={-Math.PI / 2} geometry={G.disco} material={mt} receiveShadow /><mesh ref={sup} rotation-x={-Math.PI / 2} geometry={G.disco}><meshStandardMaterial color={oscura} roughness={0.15} /></mesh><mesh ref={copete} geometry={g.copete} material={mt} castShadow receiveShadow />
    {/* burbujas en hilos desde el fondo: cantidad según el gas, velocidad según la densidad */}
    <Particles n={260} geo={G.burbuja} mat={burbuja()} on={() => L.current.lleno > 0.05 ? clamp(q.burbujas, 0.04, 1) : 0} move={(i, t, o) => { const col = i % 4 > 0, h0 = i % 18, w = (t * q.subida * (0.16 + rnd(col ? h0 : i, 4) * 0.13) + rnd(i, 1)) % 1, hs = altura(L.current.lleno * CAPACIDAD), h = FONDO + 0.02 + w * Math.max(0, hs - FONDO - 0.04), a = (col ? rnd(h0, 2) : rnd(i, 2)) * 6.28, d = (col ? 0.12 + 0.76 * rnd(h0, 3) : 0.92) * gr(h) * 0.97; enVaso(i, h, d, a, o); o.position.x += (rnd(i, 6) - 0.5) * 0.025; o.scale.setScalar(L.current.a > 0.15 ? 0.0001 : (0.0038 + w * 0.0068)) }} />
    {/* remolino donde cae el chorro */}
    <Particles n={150} geo={G.burbuja} mat={burbuja()} on={() => estado.current.abierto ? 1 : 0} move={(i, t, o) => { const w = (t * (1.2 + rnd(i, 4)) + rnd(i, 1)) % 1, a = rnd(i, 2) * 6.28, e = L.current, prof = Math.min(0.9, Math.max(0.05, e.y - 0.35)) * rnd(i, 5), d = (0.03 + w * 0.26) * (0.4 + rnd(i, 3)); o.position.set(e.xg + (e.a > 0.05 ? Math.abs(Math.sin(a)) * d + 0.03 + prof * 0.75 : Math.sin(a) * d), Math.min(e.y, Math.max(e.golpe, e.y)) - prof * (1 - w * 0.6), Math.cos(a) * d * 0.9); o.scale.setScalar(0.005 + rnd(i, 6) * 0.012) }} />
    {/* burbujas grandes en la superficie de la espuma */}
    <Particles n={70} geo={G.burbuja} mat={mt} on={() => estado.current.foam > 8 && L.current.a < 0.1 ? 1 : 0} move={(i, _t, o) => { const r = gr(GH) * 0.86 * Math.sqrt(rnd(i, 1)), a = rnd(i, 2) * 6.28, z = 0.012 + rnd(i, 3) ** 3 * 0.035, h = altura(estado.current.beer + estado.current.foam), over = Math.max(0, h - (BORDE - 0.1)); o.position.set(L.current.dx + Math.sin(a) * r, L.current.yf + (over > 0 ? 0.02 + (1 - r * r * 2.6) * 0.06 : 0), Math.cos(a) * r); o.scale.set(z, z * 0.5, z) }} />
    {/* encaje: la espuma que se queda pegada al bajar */}
    <Particles n={240} geo={G.burbuja} mat={mt} on={() => { const e = estado.current; return !e.abierto && e.max - e.beer - e.foam > 6 ? q.encaje : 0 }} move={(i, _t, o) => { const e = estado.current, h0 = altura(e.beer + e.foam), h1 = Math.min(altura(e.max), GH + 0.08), k = rnd(i, 1), h = h0 + (h1 - h0) * k, a = Math.floor(rnd(i, 2) * 26) / 26 * 6.28 + rnd(i, 5) * 0.12, z = (0.006 + rnd(i, 3) * 0.016) * (h1 - h0 > 0.01 ? 1 : 0.0001); enVaso(i, h, gr(h) * 0.985, a, o); o.scale.set(z, z * 0.8, z) }} />
    {q.condensa > 0.05 && <Particles n={280} geo={G.burbuja} mat={M.cristal} on={() => L.current.lleno > 0.1 ? q.condensa : 0} move={(i, _t, o) => { const h = 0.18 + rnd(i, 1) * (altura(L.current.lleno * CAPACIDAD) - 0.1), a = (rnd(i, 2) - 0.5) * 4.6, z = L.current.a > 0.1 ? 0.0001 : 0.004 + rnd(i, 3) ** 4 * 0.017; enVaso(i, h, gr(h) * 1.08, a, o); o.rotation.y = a; o.scale.set(z, z * (1 + rnd(i, 4) * 0.7), z * 0.5) }} />}
  </>
}
const BLANCO = new THREE.Color('#fff3d6')
const Sombra = () => <mesh rotation-x={-Math.PI / 2} position={[0, 0.006, 0.05]} scale={[1.35, 1.1, 1]} material={mats().sombra}><circleGeometry args={[1, 48]} /></mesh>
function Camara() {
  const { camera, size, controls, invalidate } = useThree()
  useEffect(() => { const c = controls as unknown as { target: THREE.Vector3; update(): void } | null, k = size.width / size.height, half = Math.tan(THREE.MathUtils.degToRad(17)), d = Math.max(3.3 / 2 / (half * k), 4.7 / 2 / half); camera.position.set(1.35, 2.35, d + 0.2); c?.target.set(0.12, 2.12, 0); c?.update(); invalidate() }, [camera, size, controls, invalidate]); return null
}
export default memo(function Tirador({ q, modo, haze, nombre, orden, onEstado }: { q: Tirada; modo: Vaso; haze: number; nombre: string; orden: { n: number; que: 'abrir' | 'cerrar' | 'vaciar' }; onEstado: (e: EstadoVaso) => void }) {
  const estado = useRef<EstadoVaso>(still ? servida(q, modo, 14).e : vasoVacio())
  useEffect(() => { if (still) { estado.current = orden.que === 'vaciar' ? vasoVacio() : servida(q, modo, 14).e; return } if (orden.que === 'vaciar') estado.current = vasoVacio(); else if (orden.que === 'cerrar') estado.current = { ...estado.current, abierto: false }; else if (orden.n) estado.current = { ...(estado.current.beer + estado.current.foam >= CAPACIDAD * 0.97 ? vasoVacio() : estado.current), abierto: true } }, [orden, still ? q : 0, still ? modo : 0])
  useEffect(() => { const t = setInterval(() => onEstado(estado.current), ligero ? 250 : 120); return () => clearInterval(t) }, [onEstado])
  return <Lienzo poster={foto('grifo')}><Estudio mueble={false} /><Fundir k={nombre}><Botellas /><Torre estado={estado} nombre={nombre} /></Fundir><Sombra /><Copa q={q} modo={modo} estado={estado} haze={haze} />
    <OrbitControls makeDefault enablePan={false} enableZoom={false} minPolarAngle={1.0} maxPolarAngle={1.55} minAzimuthAngle={-0.8} maxAzimuthAngle={0.9} rotateSpeed={0.6} /><Camara /></Lienzo>
})
