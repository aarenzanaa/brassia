import { defineConfig, devices } from '@playwright/test'
// En macOS, forzar SwiftShader puede cerrar Chrome al recrear la escena 3D.
// En Linux sin GPU se mantiene el renderizado por software de las pruebas.
const render = process.platform === 'darwin' ? [] : ['--use-gl=angle', '--use-angle=swiftshader']
const launchOptions = { args: [...render, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], executablePath: process.env.CHROMIUM || undefined }
export default defineConfig({ testDir: '.', testMatch: '*.web.mjs', workers: 1, timeout: 60000, retries: process.env.CI ? 1 : 0, reporter: 'list', use: { locale: 'es-ES', timezoneId: 'Europe/Madrid', reducedMotion: 'reduce', launchOptions, screenshot: 'only-on-failure' }, outputDir: '../resultados', projects: [{ name: 'ordenador', use: { viewport: { width: 1280, height: 860 } } }, { name: 'movil', use: { ...devices['Pixel 7'], launchOptions } }] })
