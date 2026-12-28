// Prepara la carpeta «listo» para arrancar sin Docker
import { cpSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
rmSync('listo', { recursive: true, force: true }); mkdirSync('listo/node_modules/@electric-sql/pglite/dist', { recursive: true })
cpSync('api/dist/server.cjs', 'listo/server.cjs'); cpSync('web/dist', 'listo/web', { recursive: true })
const src = 'node_modules/@electric-sql/pglite/'
cpSync(src + 'package.json', 'listo/' + src + 'package.json')
for (const f of readdirSync(src + 'dist', { withFileTypes: true })) if (f.isFile() && !/\.(map|tar\.gz|d\.c?ts)$/.test(f.name)) cpSync(src + 'dist/' + f.name, 'listo/' + src + 'dist/' + f.name)
