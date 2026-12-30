import { expect, test } from '@playwright/test'
import { arrancar } from './servidor.mjs'
let s, fallos
test.beforeAll(async () => { s = await arrancar(8198) }); test.afterAll(() => s.parar())
// si una prueba falla, el servidor se reinicia vacío: las demás vuelven a cargar el ejemplo
test.beforeEach(async ({ page }, t) => { if (!t.title.startsWith('se estrena') && !(await (await fetch(s.base + '/api/todo')).json()).datos.recetas.length) await fetch(s.base + '/api/inicio', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"conEjemplo":true}' }); fallos = []; page.on('pageerror', e => fallos.push(String(e))); page.on('console', m => m.type() === 'error' && fallos.push(m.text())) })
test.afterEach(() => expect(fallos).toEqual([]))
const ir = async (page, h) => { await page.goto(`${s.base}/#${h}`); await page.reload() }

test('se estrena con el ejemplo', async ({ page }) => {
  await ir(page, 'inicio'); const ya = await page.getByText('cervecería de ejemplo').count()
  if (!ya) await page.getByRole('button', { name: /Con un ejemplo/ }).click()
  await expect(page.getByRole('heading', { name: 'Tu cervecería' })).toBeVisible(); await expect(page.getByText('fermentando').first()).toBeVisible()
  await page.getByRole('button', { name: /Hacer cerveza/ }).click(); await page.getByRole('button', { name: /Citra a secas/ }).click(); await expect(page.locator('.title input')).toHaveValue('Citra a secas')
  await page.locator('.partes').getByRole('button', { name: /^Maltas/ }).click(); await page.getByLabel('Kilos', { exact: true }).first().fill('5'); await expect(page.getByRole('button', { name: 'Guardar receta' })).toBeVisible(); await page.locator('.pasos').getByRole('button', { name: /Resumen/ }).click(); await expect(page.getByText('Se parece a una')).toBeVisible()
})
test('una receta nueva se hace paso a paso', async ({ page }) => {
  await ir(page, 'elegir'); await page.getByRole('button', { name: /paso a paso/ }).click(); const h = page.locator('.pregunta'), sigue = () => page.getByRole('button', { name: /^Siguiente/ }).click()
  await expect(h).toHaveText('¿Qué cerveza quieres hacer?'); await page.getByLabel('Estilo').selectOption({ label: 'American IPA' }); await sigue()
  await expect(h).toHaveText('¿Qué maltas lleva?'); await page.getByLabel('Kilos', { exact: true }).first().fill('1'); await expect(page.getByText('Alcohol: te quedas corto')).toBeVisible(); await page.getByRole('button', { name: 'Ajustar los kilos' }).click(); await expect(page.getByText('Alcohol: vas bien')).toBeVisible(); await sigue()
  await expect(h).toHaveText(/maceras/); await sigue(); await expect(h).toHaveText(/lúpulos/); await page.getByRole('button', { name: 'Atrás' }).click(); await expect(h).toHaveText(/maceras/); await sigue(); await sigue()
  await expect(h).toHaveText(/levadura/); await sigue(); await expect(h).toHaveText(/gas/); await sigue(); await expect(h).toHaveText('Tu receta está lista'); await expect(page.getByRole('button', { name: 'Empezar a elaborar' })).toBeVisible()
})
test('todas las pantallas caben a lo ancho', async ({ page }) => {
  for (const h of ['inicio', 'elegir', 'hacer', 'disenar', 'probar', 'grifo', 'cervezas', 'almacen', 'calculadoras', 'equipo', 'copias', 'tablas', 'mas']) { await ir(page, h); await expect(page.locator('h1').first()).toBeVisible(); await page.waitForTimeout(400); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), h).toBeLessThanOrEqual(0) }
})
test('de la receta a medida al día de elaboración y a la fermentación', async ({ page }) => {
  await ir(page, 'disenar'); await page.getByLabel('Estilo').selectOption({ label: 'American IPA' }); await page.locator('.opcion').first().getByRole('button', { name: 'Usar esta receta' }).click(); await expect(page.locator('.title input')).toHaveValue(/American IPA/)
  await page.clock.install(); await page.getByRole('button', { name: 'Empezar a elaborar' }).click()
  const h = page.locator('.ahora h2'), sigue = async () => { await page.locator('.ahora .nextprev .blue').click(); await page.clock.runFor(600) }
  await expect(h).toHaveText(/muele/); await sigue(); await sigue(); await expect(h).toHaveText(/Macera/); await page.getByRole('button', { name: 'Empezar la cuenta' }).click(); await page.clock.runFor(61 * 60000); await expect(page.locator('.reloj')).toHaveClass(/fin/)
  await sigue(); const m = page.locator('.medir input'); await m.nth(0).fill('24'); await m.nth(1).fill('1030'); await page.clock.runFor(500); await expect(page.locator('.consejo')).toContainText('Vas corto')
  await sigue(); await sigue(); await expect(h).toHaveText(/Hierve/); await page.getByRole('button', { name: 'Empezar la cuenta' }).click(); await page.clock.runFor(55 * 60000); expect(await page.locator('.toques .toca').count()).toBeGreaterThan(0)
  await page.locator('.toques button').first().click(); await expect(page.locator('.toques .ya')).toHaveCount(1); await page.evaluate(() => { location.hash = 'almacen' }); await page.clock.runFor(600); await expect(page.locator('.pastilla')).toBeVisible(); await page.locator('.pastilla').click(); await page.clock.runFor(600)
  await sigue(); await page.locator('.medir input').nth(1).fill('1058'); await sigue(); await page.getByRole('button', { name: 'Terminar y apuntarla' }).click(); await page.clock.runFor(1500)
  await expect(page.getByText(/Fermentando: día/)).toBeVisible(); await page.locator('.lectura input').first().fill('1050'); await page.getByRole('button', { name: 'Apuntar lectura' }).click(); await page.clock.runFor(800); await expect(page.getByText('1 lectura')).toBeVisible()
})
test('se cata una cerveza y la receta cambia', async ({ page }) => {
  await ir(page, 'cervezas'); await page.getByRole('button', { name: /Tripel de domingo/ }).first().click(); await page.getByRole('button', { name: '4 de 5' }).click(); await page.getByRole('group', { name: 'Amargor' }).getByRole('button', { name: 'Sobra' }).click(); await page.getByRole('button', { name: 'Guardar cata' }).click(); await page.getByRole('button', { name: 'Repetirla con estos cambios' }).click(); await expect(page.getByRole('status').filter({ hasText: 'menos amargor' })).toBeVisible()
})

test('desde la ficha de Inicio se puede cortar, continuar y vaciar el mismo vaso', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await ir(page, 'inicio')
  const boton = name => page.getByRole('button', { name, exact: true })
  const ultima = page.locator('.vasos button').first()
  const nombre = await ultima.locator('b').innerText()
  await ultima.click()
  await boton('Tirarla del grifo').click()
  await expect(page.locator('.grifo h1')).toHaveText(nombre)
  await expect(page.locator('.barra .foto.fuera')).toBeAttached({ timeout: 30000 })
  const cerveza = page.locator('.strip b').first()
  await boton('Tirar la cerveza').click()
  await expect(cerveza).not.toHaveText('0 cl', { timeout: 15000 })
  await boton('Cerrar el grifo').click()
  await expect(boton('Seguir tirando')).toBeVisible()
  const inicial = parseInt(await cerveza.innerText())
  await boton('Seguir tirando').click()
  await expect.poll(async () => parseInt(await cerveza.innerText()), { timeout: 15000 }).toBeGreaterThan(inicial)
  await boton('Cerrar el grifo').click()
  await boton('Vaciar').click()
  await expect(cerveza).toHaveText('0 cl')
  await expect(boton('Tirar la cerveza')).toBeVisible()
})

test('desde la receta se sirve al instante con movimiento reducido y se puede cambiar de grifo', async ({ page }) => {
  await ir(page, 'hacer')
  const boton = name => page.getByRole('button', { name, exact: true })
  await page.locator('.scene').scrollIntoViewIfNeeded(); await expect(page.locator('.scene .foto.fuera')).toBeAttached({ timeout: 30000 })
  const nombre = await page.getByLabel('Nombre de la receta').inputValue()
  await boton('Verla en el grifo').click()
  await expect(page.locator('.grifo h1')).toHaveText(nombre)
  await expect(page.locator('.barra .foto.fuera')).toBeAttached({ timeout: 30000 })
  await page.getByText('Por qué se comporta así', { exact: true }).click()
  await expect(page.locator('.efectos')).toBeVisible()
  await boton('Recto').click()
  await boton('Tirar la cerveza').click()
  await expect(boton('Tirar otra')).toBeVisible()
  await expect(boton('Acercar')).toBeVisible()
  const cerveza = page.locator('.strip b').first()
  await expect(cerveza).not.toHaveText('0 cl')
  await page.getByRole('button', { name: /Grifo siguiente/ }).click()
  await expect(cerveza).toHaveText('0 cl')
  await expect(boton('Tirar la cerveza')).toBeVisible()
})
test('el menú lateral se recoge y se recuerda', async ({ page, isMobile }) => {
  await ir(page, 'inicio'); const b = page.getByRole('button', { name: /el menú$/ })
  if (isMobile) return expect(b).toBeHidden()
  const ancho = () => page.locator('aside').evaluate(e => e.getBoundingClientRect().width), antes = await ancho()
  await b.click(); await expect.poll(ancho).toBeLessThan(100); await page.reload(); await expect.poll(ancho).toBeLessThan(100); await page.getByRole('link', { name: 'Almacén' }).first().click(); await expect(page.getByRole('heading', { name: 'Almacén', exact: true })).toBeVisible()
  await b.click(); await expect.poll(ancho).toBe(antes)
})
