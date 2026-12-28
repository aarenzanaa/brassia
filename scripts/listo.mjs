// Prepara la carpeta «listo» para arrancar sin Docker
import { cpSync, mkdirSync, rmSync } from 'node:fs'
rmSync('listo', { recursive: true, force: true }); mkdirSync('listo/node_modules/@electric-sql/pglite/dist', { recursive: true })
cpSync('api/dist/server.cjs', 'listo/server.cjs'); cpSync('web/dist', 'listo/web', { recursive: true })
const src = 'node_modules/@electric-sql/pglite/'
cpSync(src + 'package.json', 'listo/' + src + 'package.json')
cpSync(src + 'dist', 'listo/' + src + 'dist', { recursive: true, filter: f => !/\.(map|tar\.gz|d\.c?ts)$/.test(f) })
