"""Genera las texturas de la escena 3D a partir de generar.ts. Solo hace falta si lo cambias.
Uso, desde la raíz: python3 web/texturas/generar.py   (necesita Playwright para Python con Chromium)"""
import base64, pathlib, subprocess
from playwright.sync_api import sync_playwright
js = subprocess.run(['npx', 'esbuild', 'web/texturas/generar.ts', '--bundle', '--format=iife', '--global-name=T'], capture_output=True, text=True, check=True).stdout
JS = """async () => {
  const xs = {}; for (const k of ['cepillado', 'martillado', 'azulejo', 'roble']) { const v = T[k](); xs[k + '-n'] = v.normal; xs[k + '-r'] = v.rough; if (v.color) xs[k + '-c'] = v.color }
  xs['pared-n'] = T.pared(); xs['moleteado-n'] = T.moleteado(); xs['ondas-n'] = T.ondas(); xs.vapor = T.vapor(); xs.contacto = T.contacto(); const e = T.espuma(), h = T.grano(); xs['espuma-n'] = e.normal; xs['espuma-g'] = e.color; xs['grano-c'] = h.color; xs['grano-b'] = h.bump; const f = T.espumaReal(), w = T.gotas(); xs['burbujas-n'] = f.normal; xs['burbujas-g'] = f.alto; xs['gotas-n'] = w.normal; xs['gotas-g'] = w.alto
  const res = {}
  for (const [k, t] of Object.entries(xs)) {
    let c = t.image; if (!(c instanceof HTMLCanvasElement)) { const { data, width, height } = t.image; c = document.createElement('canvas'); c.width = width; c.height = height; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0) }
    const q = k.endsWith('-n') ? 0.88 : 0.84; res[k] = c.toDataURL('image/webp', q)
    const m = document.createElement('canvas'); m.width = m.height = c.width > 256 ? c.width / 2 : c.width; m.getContext('2d').drawImage(c, 0, 0, m.width, m.height); res[k + '@m'] = m.toDataURL('image/webp', q - 0.06)
  }
  return res }"""
with sync_playwright() as p:
    g = p.chromium.launch().new_page(); g.set_content('<p>'); g.add_script_tag(content=js)
    for k, v in g.evaluate(JS).items(): pathlib.Path(f'web/src/assets/t/{k}.webp').write_bytes(base64.b64decode(v.split(',')[1]))
