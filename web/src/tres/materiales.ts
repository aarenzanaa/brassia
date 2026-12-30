import * as THREE from 'three'
import { ligero } from './calidad'
import * as T from './texturas'
const rep = (t: THREE.Texture, x: number, y = x) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c }
const v2 = (x: number) => new THREE.Vector2(x, x)
let cache: ReturnType<typeof crear> | undefined
function crear() {
  const b = T.cepillado(), m = T.martillado(), a = T.azulejo(), w = T.roble(), f = T.espuma(), g = T.grano()
  const acero = new THREE.MeshPhysicalMaterial({ color: '#abb1b5', metalness: 1, roughness: 0.42, roughnessMap: b.rough, normalMap: b.normal, normalScale: v2(0.105), anisotropy: 0.24 })
  const cobre = new THREE.MeshPhysicalMaterial({ color: '#d28156', metalness: 1, roughness: 0.37, map: rep(m.color, 2), roughnessMap: rep(m.rough, 2), normalMap: rep(m.normal, 2), normalScale: v2(0.125), clearcoat: 0.12, clearcoatRoughness: 0.15 })
  const cristal = new THREE.MeshPhysicalMaterial({ color: '#000000', metalness: 0, roughness: 0.02, envMapIntensity: 0.12, specularIntensity: 0.66, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  const vaso = cristal.clone(); vaso.envMapIntensity = 0.075; vaso.side = THREE.FrontSide
  const cono = acero.clone(); cono.anisotropy = 0; cono.roughness = 0.51; cono.color.set('#bec7cf'); cono.metalness = 0.94
  const lejos = new THREE.MeshPhysicalMaterial({ map: a.color, roughness: 0.85, envMapIntensity: 0.55, color: '#b4c9de' }); lejos.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor*=texture2D(map,vMapUv*vec2(1.,4.),5.4);') }; lejos.customProgramCacheKey = () => 'lejos'
  return {
    azulejoLejos: lejos, acero, cobre, cristal, vaso, cono,
    aceroDentro: new THREE.MeshStandardMaterial({ color: '#c9cdd1', metalness: 0.55, roughness: 0.42, side: THREE.BackSide }),
    cobreDentro: new THREE.MeshStandardMaterial({ color: '#d98d61', metalness: 0.55, roughness: 0.42, side: THREE.BackSide }),
    pulido: new THREE.MeshStandardMaterial({ color: '#ccd1d4', metalness: 1, roughness: 0.185, roughnessMap: b.rough }),
    pulido2: new THREE.MeshStandardMaterial({ color: '#a3acb4', metalness: 1, roughness: 0.27, roughnessMap: b.rough, side: THREE.DoubleSide }),
    cobreLiso: new THREE.MeshStandardMaterial({ color: '#e8a078', metalness: 1, roughness: 0.2 }),
    laton: new THREE.MeshStandardMaterial({ color: '#d5ab63', metalness: 1, roughness: 0.34, roughnessMap: b.rough, normalMap: b.normal, normalScale: v2(0.047) }),
    rodillo: new THREE.MeshStandardMaterial({ color: '#b9bdc2', metalness: 1, roughness: 0.32, normalMap: rep(T.moleteado(), 2, 1), normalScale: v2(0.9) }),
    esmalte: new THREE.MeshPhysicalMaterial({ color: '#16396b', metalness: 0.15, roughness: 0.31, clearcoat: 0.7, clearcoatRoughness: 0.2, normalMap: rep(T.pared(), 2), normalScale: v2(0.12) }),
    negro: new THREE.MeshStandardMaterial({ color: '#1d2126', metalness: 0.1, roughness: 0.55 }),
    goma: new THREE.MeshStandardMaterial({ color: '#23272b', roughness: 0.9 }),
    rojo: new THREE.MeshPhysicalMaterial({ color: '#c23a2b', roughness: 0.38, clearcoat: 0.5 }),
    azul: new THREE.MeshPhysicalMaterial({ color: '#2a6fc4', roughness: 0.38, clearcoat: 0.5 }),
    corcho: new THREE.MeshStandardMaterial({ color: '#b98a58', roughness: 0.95, bumpMap: f.color, bumpScale: 1.5 }),
    ambar: new THREE.MeshPhysicalMaterial({ color: '#301102', roughness: 0.09, clearcoat: 0.55, metalness: 0 }),
    espuma: new THREE.MeshPhysicalMaterial({ color: '#e2d2b0', roughness: 0.95, envMapIntensity: 0.55, normalMap: rep(f.normal, 3, 1), normalScale: v2(1.1), map: rep(f.color, 3, 1) }),
    grano: new THREE.MeshStandardMaterial({ map: rep(g.color, 2), bumpMap: rep(g.bump, 2), bumpScale: 4, roughness: 0.88 }),
    lupulo: new THREE.MeshStandardMaterial({ color: '#93b552', roughness: 0.78, side: THREE.DoubleSide }),
    azulejo: new THREE.MeshPhysicalMaterial({ map: a.color, normalMap: a.normal, normalScale: v2(0.55), roughnessMap: a.rough, roughness: 1, envMapIntensity: 0.8, color: '#f1f1ee' }),
    pared: new THREE.MeshStandardMaterial({ color: '#cfe0f3', roughness: 0.93, normalMap: rep(T.pared(), 12, 4), normalScale: v2(0.25) }),
    roble: new THREE.MeshPhysicalMaterial({ map: w.color, normalMap: w.normal, normalScale: v2(0.5), roughnessMap: w.rough, roughness: 1, clearcoat: 0.18, clearcoatRoughness: 0.35 }),
    mueble: new THREE.MeshStandardMaterial({ color: '#a9c4e2', roughness: 0.6 }),
    sombra: new THREE.MeshBasicMaterial({ map: T.contacto(), color: '#1c130a', transparent: true, opacity: 0.6, depthWrite: false })
  }
}
export const mats = () => (cache ??= ligero ? aligerar(crear()) : crear())
/** Sin capas de barniz ni efectos caros en móviles */
function aligerar<X extends Record<string, THREE.Material>>(m: X) { for (const x of Object.values(m)) if (x instanceof THREE.MeshPhysicalMaterial) { x.clearcoat = 0; x.anisotropy = 0; x.sheen = 0 } return m }
/** Líquido con refracción: el color se intensifica con el espesor */
export function liquido(hex: string, grosor: number, turbio: number) { if (ligero) { const c = new THREE.Color(hex), hondo = c.clone().multiply(new THREE.Color(c.r ** 0.5, c.g ** 0.5, c.b ** 0.5)); return new THREE.MeshPhysicalMaterial({ color: hondo, transparent: true, opacity: Math.min(0.96, 0.84 + turbio * 0.02), roughness: 0.12, emissive: hondo, emissiveIntensity: 0.16, specularIntensity: 0.4, envMapIntensity: 0.3 }) } return new THREE.MeshPhysicalMaterial({ color: '#ffffff', transmission: 1, thickness: grosor, ior: 1.33, attenuationColor: new THREE.Color(hex), attenuationDistance: grosor * 0.62, roughness: 0.03 + turbio * 0.035, emissive: new THREE.Color(hex), emissiveIntensity: 0.05, specularIntensity: 0.6, envMapIntensity: 0.4 }) }
