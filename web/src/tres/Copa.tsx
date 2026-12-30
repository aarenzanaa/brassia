import { luzPara } from './color'
import { useFrame } from '@react-three/fiber'
import { use, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { avanzar, CAPACIDAD, servida, tirada, vasoVacio, type EstadoVaso, type Tirada, type Vaso, type Recipe, type Result } from '../../../engine/src/index'
import { ligero } from './calidad'
import { burbuja, clamp, G, Particles, useGeo, vidrio, Z, type Live } from './Equipos'
import { rnd } from './formas'
import { still } from './Lienzo'
import { liquido, mats } from './materiales'
import { PASO, type Mov } from './Taberna'
import { cargarGrifo } from './texturas'
import { crearU, matCanto, matCerveza, matChorro, matEncaje, matEspuma, matInterior, matLamina, matTecho, matSuperficie, matVaso, type U } from './fluidos'
import { cristal } from './cristal'
import { altura, angulo, BORDE, CANO, FONDO, GH, gr, GRAV, impacto, nivelInclinado, vueloChorro } from './vaso'

// Una sola gota crece en el caño cada vez. El mismo reloj dispara la onda al tocar.
const GOTEO = [0.32, 0.58, 1.15, 2.26, 4.15]

/** Disco con anillos suficientes para deformar la superficie de la espuma */
function disco() { const A = ligero ? 40 : 88, B = ligero ? 56 : 128, p = [0, 0, 0], ix: number[] = []; for (let i = 1; i <= A; i++) for (let j = 0; j < B; j++) { const r = (i / A) ** 0.85, a = j / B * 6.28318; p.push(Math.sin(a) * r, 0, Math.cos(a) * r) } for (let j = 0; j < B; j++) ix.push(0, 1 + j, 1 + (j + 1) % B); for (let i = 0; i < A - 1; i++) for (let j = 0; j < B; j++) { const a = 1 + i * B + j, b = 1 + i * B + (j + 1) % B; ix.push(a, a + B, b, b, a + B, b + B) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix); return g }

type Contexto = { barra: { mov: React.MutableRefObject<Mov>; activo: number }; receta?: never }
  | { receta: { live: Live; x: number; fin: EstadoVaso }; barra?: never }

export function Copa({ q, modo, estado, haze, barra, receta }: Contexto & {
  q: Tirada; modo: Vaso; estado: React.MutableRefObject<EstadoVaso>; haze: number
}) {
  const M = mats(), hex = q.hex, u = useMemo<U>(crearU, [])
  const m = useMemo(() => { const gota = liquido(hex, 0.08, haze); gota.attenuationDistance = 0.4; gota.emissiveIntensity = 0.08; gota.envMapIntensity = 1.4; const pompa = M.espuma.clone(); pompa.color.set('#fbf1dc'); pompa.roughness = 0.3; pompa.envMapIntensity = 0.7; return { pompa, cerveza: matCerveza(hex, haze, u), espuma: matEspuma(u), techo: matTecho(u), chorro: matChorro(hex, haze, u), lamina: matLamina(hex, haze, u), encaje: matEncaje(u), vaso: matVaso(u), canto: matCanto(u), fondo: vidrio(), interior: matInterior(u), sombra: M.sombra.clone(), gota, sup: matSuperficie(hex, u) } }, [hex, haze, u, M])
  useEffect(() => () => Object.values(m).forEach(x => x.dispose()), [m])
  useMemo(() => { const c = new THREE.Color(hex), l = c.getHSL({ h: 0, s: 0, l: 0 }).l; u.uCol.value.copy(c); u.uLuz.value.set(...luzPara(hex)); u.uCre.value.set('#fbf1dc').lerp(new THREE.Color('#c79a63'), clamp((0.30 - l) * 4.2, 0, 1)); u.uHaze.value = haze }, [hex, haze, u])
  u.uSubida.value = q.subida; u.uGas.value = q.burbujas; m.pompa.color.copy(u.uCre.value); u.uEnc.value = q.encaje
  const g = useGeo(() => ({ ...cristal(), chorro: new THREE.CylinderGeometry(1, 1, 1, ligero ? 14 : 24, ligero ? 48 : 110, true), techo: disco() }), [])
  const sombra = useRef<THREE.Mesh>(null)
  const todo = useRef<THREE.Group>(null), r = { vaso: useRef<THREE.Group>(null), body: useRef<THREE.Mesh>(null), esp: useRef<THREE.Mesh>(null), techo: useRef<THREE.Mesh>(null), sup: useRef<THREE.Mesh>(null), ch: useRef<THREE.Mesh>(null), lam: useRef<THREE.Mesh>(null), enc: useRef<THREE.Mesh>(null) }
  const L = useRef({ y: 0, yf: 0, golpe: 0, a: 0, va: 0, ab: 0, fr: CANO, cola: CANO, tc: 99, toca: 0, sx: 0, vx: 0, sz: 0, vz: 0, lleno: 0, dx: 0, xg: 0, acl: 0, tb: 0, edad: 0, antes: false, hb: FONDO, n: 0, ta: 99, prepara: 0, base: 0, pared: false })
  useFrame(({ clock }, dt0) => {
    const dt = Math.min(dt0, 0.10), l = L.current, v = r.vaso.current
    if (!v) return
    if (receta) {
      const k = clamp(receta.live.current.glass, 0, 1)
      estado.current.beer = k * receta.fin.beer
      estado.current.foam = k * receta.fin.foam
      estado.current.max = k * receta.fin.max
    }
    const previo = estado.current
    if (previo.beer === 0 && previo.foam === 0 && !l.antes) {
      l.acl = l.tb = l.edad = l.sx = l.vx = l.sz = l.vz = 0
      u.uGol.value.z = u.uLam.value.z = u.uAg.value = 0
    }
    if (previo.abierto && !l.antes) {
      l.prepara = modo === 'inclinado' && previo.incl < 0.4 ? 0.42 : 0.09
      l.fr = l.cola = CANO
      l.ab = 0
      l.tc = l.ta = 0
    }
    const velocidad = 10 * q.caudal / 56
    if (!still && barra) {
      // Primero presentar el vaso. Los centilitros empiezan a contar al llegar el frente.
      let espera = 0
      if (previo.abierto && l.fr > 0) {
        const ml = previo.beer + previo.foam
        const a = angulo(avanzar(previo, q, modo, dt).incl, ml / CAPACIDAD)
        const s = Math.sin(a), c = Math.cos(a)
        const objetivo = 0.102 + s * 0.57 + Math.max(impacto(s * 1.72, s, c).y, nivelInclinado(ml, s, c))
        espera = Math.min(dt, l.prepara + Math.max(0, vueloChorro(velocidad, objetivo) - l.ta))
      }
      const inicio = espera > 0 ? { ...previo, incl: avanzar(previo, q, modo, espera).incl } : previo
      estado.current = avanzar(inicio, q, modo, dt - espera)
    }
    l.n++
    const e = estado.current, t = clock.elapsedTime
    const lleno = (e.beer + e.foam) / CAPACIDAD
    const a = angulo(e.incl, lleno)
    const sin = Math.sin(a), cos = Math.cos(a)
    l.base = receta ? 0.044 : 0.102 + sin * 0.57
    if (sombra.current) {
      sombra.current.position.x = sin * 1.72
      m.sombra.opacity = 0.65 - sin * 0.65
      sombra.current.scale.setScalar(0.51 + sin * 0.44)
      sombra.current.position.y = receta ? 0.042 : 0.101
    }
    v.rotation.z = a; v.position.set(sin * 1.72, l.base, 0); v.updateMatrix()
    u.uInv.value.copy(v.matrix).invert()
    const X = barra ? (barra.activo - barra.mov.current.pos) * PASO : 0
    if (todo.current) todo.current.position.x = X
    u.uX.value = receta ? receta.x : X
    const va = (a - l.a) / Math.max(dt, 0.001), acc = (va - l.va) / Math.max(dt, 0.001); l.va = va; l.a = a
    if (e.beer === 0 && !e.abierto) { l.tc = 99; l.cola = -1 }
    // balanceo del líquido: un muelle amortiguado que empujan el giro del vaso y el chorro
    const pasos = Math.ceil(dt * 60) || 1, paso = dt / pasos; for (let i = 0; i < pasos; i++) { l.vx += (-95 * l.sx - 2.6 * l.vx - clamp(acc, -40, 40) * 0.05 + (l.toca ? Math.sin(t * 13) * 1.1 : 0)) * paso; l.sx = clamp(l.sx + l.vx * paso, -0.2, 0.2); l.vz += (-110 * l.sz - 2.8 * l.vz + (l.toca ? Math.sin(t * 17.3) * 0.9 : 0)) * paso; l.sz = clamp(l.sz + l.vz * paso, -0.15, 0.15) }
    // El cristal frío se empaña progresivamente y conserva el vaho al cerrar.
    if (!e.beer) u.uFrio.value = 0
    else if (still || receta) u.uFrio.value = q.condensa
    else u.uFrio.value += (q.condensa - u.uFrio.value) * (1 - Math.exp(-dt * .38))
    const hb = altura(e.beer), hf = altura(e.beer + e.foam)
    const y = l.base + nivelInclinado(e.beer, sin, cos)
    const yf = l.base + nivelInclinado(e.beer + e.foam, sin, cos)
    const xc = v.position.x - (yf - l.base) * sin / cos
    l.y = y; l.yf = yf; l.hb = hb; l.lleno = e.beer / CAPACIDAD; l.dx = v.position.x
    const { h: hp, y: contacto } = impacto(l.dx, sin, cos)
    const pared = l.base + contacto, hay = e.foam > 0.6
    l.pared = pared > yf && hp > FONDO + 0.01
    l.golpe = Math.max(pared, hay ? yf : y)
    // La lámina desemboca en la intersección de la pared baja y la espuma.
    let h = hp
    for (let i = 0; i < 4; i++) h = clamp((yf - l.base + sin * gr(h)) / cos, FONDO, BORDE)
    l.xg = l.pared ? Math.max(0, l.dx - sin * h - cos * gr(h)) : 0
    if (e.abierto) {
      l.ta += Math.max(0, dt - l.prepara)
      l.prepara = Math.max(0, l.prepara - dt)
      l.ab = 1 - Math.exp(-l.ta * 14)
      l.fr = Math.max(0, CANO - velocidad * l.ta - GRAV * l.ta * l.ta / 2)
      l.tc = 0
    } else if (l.tc < 5) {
      l.tc += dt
      const fin = Math.max(0, l.tc - 0.058)
      l.cola = CANO - velocidad * fin - GRAV * fin * fin / 2
      l.ab *= Math.exp(-dt * 6)
      l.ta += dt
      l.fr = Math.max(0, CANO - velocidad * l.ta - GRAV * l.ta * l.ta / 2)
    }
    l.antes = e.abierto
    const cae = !still && !!barra && l.cola > l.golpe && l.ab > 0.01 && l.fr < l.cola
    l.toca = cae && l.fr <= l.golpe ? 1 : 0
    if (r.ch.current) r.ch.current.visible = cae
    // Sumergir la punta en el cráter para que el cilindro no quede cortado al aire.
    const punta = l.golpe - (l.pared ? 0.028 : Math.min(0.14, Math.max(0, yf - y) + 0.015))
    u.uCh.value.set(l.cola, Math.max(punta, l.fr), l.ab, l.toca ? 0 : 1)
    u.uVel.value = velocidad
    const vuelo = Math.sqrt(2 * Math.max(0, CANO - 0.04 - l.golpe) / GRAV)
    let onda = -1
    if (!still && barra) for (const instante of GOTEO) {
      const trasImpacto = l.tc - instante - vuelo
      if (trasImpacto >= 0 && trasImpacto < .52) onda = trasImpacto
    }
    u.uOnda.value = onda
    const fz = u.uGol.value; fz.x = l.xg; fz.y = 0; fz.z += ((l.toca ? l.ab : 0) - fz.z) * (1 - Math.exp(-dt * (l.toca ? 12 : 3.2))); fz.w += ((l.toca ? Math.min(1.15, 0.3 + (hb - FONDO) * 0.62) * (1 - 0.45 * e.incl) : 0.12) - fz.w) * (1 - Math.exp(-dt * 2.5)); u.uPend.value = Math.tan(a) * 0.9
    // el fondo se va limpiando ya mientras cae; al cerrar sigue al mismo ritmo, sin saltos
    const meta = (0.16 + 0.42 * q.burbujas) * (1 - 0.35 * e.incl); if (e.abierto) { l.tb += (meta - l.tb) * (1 - Math.exp(-dt * 1.3)); l.acl += (0.62 - l.acl) * (1 - Math.exp(-dt / (1.5 + q.aclara * 0.5))); l.edad = Math.max(0, l.edad - dt) } else { l.acl = Math.min(1.45, l.acl + dt / (q.aclara * 2.4)); l.tb *= Math.exp(-dt / (q.aclara * 3.2)); l.edad = Math.min(1, l.edad + dt / (q.mitad * 0.9)) }
    if (still) { l.tb = 0.05; l.acl = 1.3; l.edad = 0.12; fz.z = 0 }
    u.uT.value = still ? 3 : t; u.uNiv.value.set(e.beer > 0.5 ? y : -9, l.sx, l.sz, xc); u.uYF.value = yf; u.uTurb.value = l.tb; u.uAcl.value = l.acl; u.uAlto.value = hb; u.uAg.value += ((l.toca ? 1 : Math.min(1, Math.abs(l.vx) * 0.8)) - u.uAg.value) * (1 - Math.exp(-dt * 4)); u.uEdad.value = l.edad; u.uMax.value = a < 0.05 && !e.abierto ? l.base + altura(e.max) : -9
    u.uLam.value.set(hp, Math.exp(-l.ta * 2.2) + (e.abierto ? 0 : 0.8), l.toca && l.pared ? 1 : u.uLam.value.z * Math.exp(-dt * 5), e.abierto ? 0 : 1)
    const ver = (x: THREE.Mesh | null, on: boolean) => { if (x) x.visible = on }; ver(r.body.current, e.beer > 1); ver(r.esp.current, hay); ver(r.lam.current, u.uLam.value.z > 0.03 && a > 0.03); ver(r.enc.current, !e.abierto && a < 0.05 && u.uMax.value > yf + 0.015)
    // El shader recorta el plano horizontal con el perfil interior del vaso.
    const plato = (x: THREE.Mesh | null, on: boolean, wy: number, h: number) => {
      if (!x) return
      x.visible = on
      const r = gr(h) + 0.022 + 0.115 * sin
      x.position.set(l.dx - (wy - l.base) * sin / cos, wy, 0)
      x.scale.set(r / cos, 1, r)
    }
    plato(r.techo.current, hay, yf, hf)
    u.uDomo.value = Math.min(0.023 + 0.042 * clamp((hf - BORDE + 0.09) / 0.09, 0, 1), (yf - y) * 0.6)
    plato(r.sup.current, e.beer > 1 && !hay, y, hb)
    // los primeros fotogramas, tapados por la foto, se dibuja todo para que nada dé un tirón después
    if (barra && l.n < 4 && !still) Object.values(r).forEach(x => { if (x.current) x.current.visible = true })
  })
  const localPompa = useMemo(() => new THREE.Vector3(), [])
  const enVaso = (h: number, d: number, ang: number, o: THREE.Object3D) => {
    const l = L.current, x = Math.sin(ang) * d, sin = Math.sin(l.a), cos = Math.cos(l.a)
    o.position.set(l.dx + x * cos - sin * h, l.base + h * cos + x * sin, Math.cos(ang) * d)
  }
  return <group ref={todo}><mesh ref={sombra} rotation-x={-Math.PI / 2} position-y={0.101} material={m.sombra}><circleGeometry args={[1, 48]} /></mesh>
    <mesh ref={r.ch} geometry={g.chorro} material={m.chorro} frustumCulled={false} castShadow={false} />
    <group ref={r.vaso}><mesh geometry={g.dentro} material={m.interior} renderOrder={-2} /><mesh geometry={g.fondo} material={m.fondo} /><mesh ref={r.body} geometry={g.dentro} material={m.cerveza} /><mesh ref={r.esp} geometry={g.dentro} material={m.espuma} /><mesh ref={r.lam} geometry={g.dentro} material={m.lamina} scale={[0.985, 1, 0.985]} renderOrder={3} /><mesh ref={r.enc} geometry={g.dentro} material={m.encaje} renderOrder={4} /><mesh geometry={g.fuera} material={m.canto} renderOrder={5} /><mesh geometry={g.fuera} material={m.vaso} renderOrder={6} /></group>
    <mesh ref={r.techo} geometry={g.techo} material={m.techo} frustumCulled={false} receiveShadow /><mesh ref={r.sup} geometry={g.techo} material={m.sup} />
    {/* hilos de burbujas que nacen en puntos fijos del cristal y se aceleran y crecen al subir */}
    <Particles n={420} geo={G.burbuja} mat={burbuja()} on={() => !still && L.current.n < 4 ? 0.1 : L.current.lleno > 0.05 ? clamp(q.burbujas * 1.1, 0.05, 1) : 0} move={(i, t, o) => { const hilo = i % 26, col = i % 5 > 0, s = col ? hilo : i, w0 = (t * q.subida * (0.10 + rnd(s, 4) * 0.12) + (col ? Math.floor(i / 26) / 16 + rnd(hilo, 9) : rnd(i, 1))) % 1, w = w0 * (0.55 + 0.45 * w0), hs = L.current.hb, nace = col ? rnd(hilo, 8) ** 2 * 0.45 : 0, h = FONDO + 0.02 + (nace + (1 - nace) * w) * Math.max(0, hs - FONDO - 0.05), a = (col ? rnd(hilo, 2) : rnd(i, 2)) * 6.28 + Math.sin(h * 7 + s) * 0.018, d = (col ? (rnd(hilo, 7) > 0.45 ? 0.955 : 0.2 + 0.6 * rnd(hilo, 3)) : 0.3 + 0.65 * rnd(i, 3)) * gr(h) * 0.985; enVaso(h, d, a, o); o.scale.setScalar(o.position.y > L.current.y - 0.015 ? 0.0001 : 0.0024 + w * 0.0062 * (0.7 + rnd(s, 5) * 0.6)) }} />
    {/* salpicaduras: saltan del punto de impacto; contra la pared inclinada salen hacia abajo */}
    <Particles n={130} geo={G.burbuja} mat={m.gota} on={() => !still && L.current.n < 4 ? 0.1 : L.current.toca ? (L.current.ta < 0.9 ? .64 : clamp(0.57 - estado.current.foam / 130, 0.14, 0.75)) : 0} move={(i, t, o) => {
      const l = L.current, T0 = 0.16 + rnd(i, 1) * 0.26, k = t / T0 + rnd(i, 2), c = Math.floor(k), s = (k - c) * T0, a = rnd(i + c * 7, 3) * 6.28, ch = rnd(i + c * 3, 4), fino = i % 4, choca = l.pared, vh = 0.35 + ch * (fino ? 2.1 : 1.1), vy = (choca ? 1.2 : 2.2) + rnd(i + c * 5, 5) ** 1.5 * (fino ? 5.6 : 3.2), vx = Math.sin(a) * vh + (choca ? 1.3 + ch * 1.6 : 0), vz = Math.cos(a) * vh, x = vx * s, y = l.golpe + 0.015 + vy * s - GRAV / 2 * s * s, z = vz * s, vyy = vy - GRAV * s
      const local = o.position.set(x, y, z).applyMatrix4(u.uInv.value)
      const fuera = Math.hypot(local.x, local.z) > gr(local.y) || y < l.yf - 0.008 || local.y < FONDO
      const g0 = fuera ? 0.0001 : fino ? 0.003 + rnd(i + c, 6) * 0.005 : 0.008 + rnd(i + c, 6) ** 2 * 0.012, st = 1 + Math.min(1.6, Math.hypot(vx, vyy, vz) * 0.09)
      o.position.set(x, y, z); o.rotation.set(Math.atan2(vz, vyy), 0, -Math.atan2(vx, vyy)); o.scale.set(g0 / Math.sqrt(st), g0 * st, g0 / Math.sqrt(st)) }} />
    {/* gotas que se quedan en el cristal por encima de la cerveza y resbalan */}
    <Particles n={90} geo={G.burbuja} mat={m.gota} on={() => !still && L.current.n < 4 ? 0.1 : estado.current.beer > 4 ? clamp(L.current.ta * 0.45, 0.05, 1) : 0} move={(i, t, o) => { const l = L.current, libre = GH - 0.05 - l.hb - 0.15, p = (t * (0.010 + rnd(i, 1) ** 3 * 0.10) + rnd(i, 2)) % 1, h = GH - 0.05 - p * 1.7, cerca = Math.exp(-((h - l.hb - 0.3) ** 2) / 0.22), a = (l.a > 0.05 ? -1.57 : 0) + (rnd(i, 3) - 0.5) * (l.a > 0.05 ? 3.6 : 6.28) + Math.sin(p * 21 + i) * 0.012, z = libre > 0.05 && h > l.hb + 0.06 + estado.current.foam / 480 ? (0.004 + rnd(i, 4) ** 2 * 0.012) * (0.35 + 0.65 * cerca) : 0.0001; enVaso(h, gr(h) * 0.985, a, o); o.rotation.y = a; o.scale.set(z, z * (1.25 + rnd(i, 1) * 1.1), z * 0.55) }} />
    {/* burbujas que el golpe aparta por la superficie */}
    <Particles n={110} geo={G.burbuja} mat={m.pompa} on={() => !still && L.current.n < 4 ? 0.1 : L.current.toca ? 1 : clamp(u.uGol.value.z * 1.5, 0, 1)} move={(i, t, o) => { const l = L.current, k = (t * (0.7 + rnd(i, 1) * 0.6) + rnd(i, 2)) % 1, a = rnd(i, 3) * 6.28 + k * 0.5, d = 0.05 + 0.30 * Math.sqrt(k) * (0.6 + 0.6 * rnd(i, 4)), x = l.xg + (l.a > 0.05 ? Math.abs(Math.sin(a)) * d * 1.3 + 0.02 : Math.sin(a) * d), z = Math.cos(a) * d, g0 = (0.006 + rnd(i, 5) ** 3 * 0.026) * Math.sin(Math.PI * Math.min(1, k * 1.15)) ** 0.5; o.position.set(x, (estado.current.foam > 6 ? l.yf - 0.13 * Math.exp(-d * d / 0.022) * u.uGol.value.z + 0.004 : l.y) + g0 * 0.25, z); const p = localPompa.copy(o.position).applyMatrix4(u.uInv.value)
      if (Math.hypot(p.x, p.z) > gr(p.y) - g0 || p.y < FONDO) o.scale.setScalar(0)
      else o.scale.set(g0, g0 * 0.7, g0) }} />
    {/* últimas gotas al cerrar: se hinchan en la boca, se sueltan y caen */}
    {barra && <Particles n={2} geo={G.burbuja} mat={m.gota}
      on={() => !still && L.current.tc > .12 && L.current.tc < 4.5 ? 1 : 0}
      move={(i, _t, o) => {
        const { tc, golpe } = L.current
        const siguiente = GOTEO.findIndex(t => t > tc)
        const j = (siguiente < 0 ? GOTEO.length : siguiente) - i
        if (j < 0 || j >= GOTEO.length) { o.scale.setScalar(0); return }
        const s = tc - GOTEO[j], radio = .034 - .0028 * j
        if (s < 0) {
          const desde = GOTEO[j - 1] ?? .12
          const k = Math.cbrt(clamp((tc - desde) / (GOTEO[j] - desde), 0, 1))
          o.position.set(0, CANO - .012 - k*k*.028, 0)
          o.scale.setScalar(radio*k)
          o.scale.y *= 1 + .5*k
        } else {
          const y = CANO - .04 - GRAV * s*s / 2
          const largo = 1.15 + Math.min(.54, s*4)
          o.position.set(0, y, 0)
          o.scale.setScalar(y < golpe ? 0 : radio / Math.sqrt(largo))
          o.scale.y *= largo ** 1.5
        }
      }} />}
  </group>
}

/** La vista de elaboración utiliza el mismo vaso y las propiedades de su receta. */
export function Glass({ r, s, live, x }: { r: Recipe; s: Result; live: Live; x: number }) {
  use(cargarGrifo())
  const estado = useRef(vasoVacio())
  const { q, fin } = useMemo(() => {
    const q = tirada({ abv: s.abv, ibu: s.ibu, ebc: s.ebc, fg: s.fg, vols: s.pack.vols,
      haze: s.sensory.haze, foam: s.sensory.foam }, r.pack.tempC, 'inclinado')
    return { q, fin: servida(q, 'inclinado', 4).e }
  }, [s, r.pack.tempC])
  return <>
    <Z g={G.cil} m={mats().corcho} position-y={0.02} scale={[0.62, 0.04, 0.62]} />
    <Copa q={q} estado={estado} modo="inclinado" haze={s.sensory.haze} receta={{ live, fin, x }} />
  </>
}
