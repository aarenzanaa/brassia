// Arranca la aplicación compilada en una carpeta temporal, con su base vacía. Con PGHOST usa ese PostgreSQL
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
export async function arrancar(port) {
  const dir = mkdtempSync(join(tmpdir(), 'brau-')), p = spawn(process.execPath, ['listo/server.cjs'], { env: { ...process.env, DATA_DIR: join(dir, 'base'), SEED_DIR: dir, WEB_DIR: join(process.cwd(), 'listo/web'), HOST: '127.0.0.1', PORT: String(port) }, stdio: ['ignore', 'inherit', 'inherit'] }), base = `http://127.0.0.1:${port}`
  for (let i = 0; ; i++) { try { if ((await fetch(base + '/api/health')).ok) break } catch { /* aún no */ } if (i > 80 || p.exitCode !== null) throw new Error('La aplicación no arranca'); await new Promise(r => setTimeout(r, 250)) }
  return { base, parar: () => new Promise(ok => { p.once('exit', () => { rmSync(dir, { recursive: true, force: true }); ok() }); p.kill('SIGTERM') }) }
}
