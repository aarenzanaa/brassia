import * as THREE from 'three'
import { ligero } from './calidad'
// Las imágenes se generan con «python3 web/texturas/generar.py» y aquí solo se cargan
const urls = import.meta.glob('../assets/t/*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>
const lista: Record<string, THREE.Texture> = {}
async function una(k: string, url: string) {
  // el navegador descomprime fuera del hilo principal
  const b = await createImageBitmap(await (await fetch(url)).blob(), { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(b)
  t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ligero ? 2 : 8; if (k.endsWith('-c')) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; lista[k] = t
}
let pedida: Promise<unknown> | undefined, pedida2: Promise<unknown> | undefined
const grifo = /^(burbujas|gotas)/, pedir = (si: (n: string) => boolean) => Promise.all(Object.entries(urls).flatMap(([p, u]) => { const n = p.split('/').pop()!.slice(0, -5), m = n.endsWith('@m'); return m === ligero && si(n) ? [una(m ? n.slice(0, -2) : n, u)] : [] }))
/** La copa comparte las texturas de burbujas y condensación en ambas escenas */
export const cargarGrifo = () => (pedida2 ??= pedir(n => grifo.test(n)))
export const cargarTexturas = () => (pedida ??= pedir(n => !grifo.test(n)))
const t = (k: string) => lista[k]
export const cepillado = () => ({ normal: t('cepillado-n'), rough: t('cepillado-r') }), martillado = () => ({ normal: t('martillado-n'), rough: t('martillado-r'), color: t('martillado-c') }), azulejo = () => ({ normal: t('azulejo-n'), rough: t('azulejo-r'), color: t('azulejo-c') }), roble = () => ({ normal: t('roble-n'), rough: t('roble-r'), color: t('roble-c') })
export const pared = () => t('pared-n'), ondas = () => t('ondas-n'), burbujas = () => ({ normal: t('burbujas-n'), alto: t('burbujas-g') }), gotas = () => ({ normal: t('gotas-n'), alto: t('gotas-g') }), moleteado = () => t('moleteado-n'), vapor = () => t('vapor'), contacto = () => t('contacto'), espuma = () => ({ normal: t('espuma-n'), color: t('espuma-g') }), grano = () => ({ color: t('grano-c'), bump: t('grano-b') })
/** Esfera del termómetro con la aguja en su sitio */
export function termometro(temp: number, max: number) {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d')!; g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, n, n); g.translate(n / 2, n / 2)
  const ang = (t: number) => (-225 + 270 * t / max) * Math.PI / 180, step = max > 60 ? 20 : 10
  g.strokeStyle = g.fillStyle = '#1a2436'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 21px sans-serif'
  for (let t = 0; t <= max; t += step / 5) { const a = ang(t), big = t % step === 0; g.lineWidth = big ? 4 : 1.6; g.beginPath(); g.moveTo(Math.cos(a) * 112, Math.sin(a) * 112); g.lineTo(Math.cos(a) * (big ? 95 : 103), Math.sin(a) * (big ? 95 : 103)); g.stroke(); if (big) g.fillText(String(t), Math.cos(a) * 74, Math.sin(a) * 74) }
  g.font = '600 20px sans-serif'; g.fillText('°C', 0, 48); g.save(); g.rotate(ang(Math.min(max, Math.max(0, temp)))); g.fillStyle = '#c4261d'; g.beginPath(); g.moveTo(-20, -5); g.lineTo(98, -1.4); g.lineTo(98, 1.4); g.lineTo(-20, 5); g.fill(); g.restore(); g.fillStyle = '#1a2436'; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
