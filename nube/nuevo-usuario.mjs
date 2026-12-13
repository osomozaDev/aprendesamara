// Crea un usuario directamente en la base y escribe su enlace de alta (el enlace con el que
// esa persona elige su contraseña). Hace falta para el primer administrador, cuando todavía no
// hay nadie que pueda entrar al panel; después los usuarios se crean desde «Admin» en la web.
//
//   node nuevo-usuario.mjs <usuario> "<Nombre>" <alumna|admin> [--local] [--web=URL]
//
// Sin «--local» escribe en la base publicada (hace falta «npx wrangler login»).
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opciones = args.filter((a) => a.startsWith('--'));
const [usuarioBruto, nombreBruto, rol = 'alumna'] = args.filter((a) => !a.startsWith('--'));
const usuario = String(usuarioBruto || '').trim().toLowerCase();
const nombre = String(nombreBruto || '').trim().slice(0, 60);
const local = opciones.includes('--local');
const web = (opciones.find((o) => o.startsWith('--web=')) || '--web=https://osomozadev.github.io/aprendesamara/').slice(6);

if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(usuario) || !nombre || !['alumna', 'admin'].includes(rol)) {
  console.error('Uso: node nuevo-usuario.mjs <usuario> "<Nombre>" <alumna|admin> [--local] [--web=URL]');
  process.exit(1);
}

const token = randomBytes(32).toString('hex');
const resumen = createHash('sha256').update(token).digest('hex');
const ahora = new Date();
const caduca = new Date(ahora.getTime() + 7 * 864e5);
const texto = (s) => `'${s.replace(/'/g, "''")}'`;
// Si el usuario ya existe, solo se le renueva el enlace de alta.
const sql = `INSERT INTO usuarios (usuario, nombre, rol, alta_hash, alta_caduca, creado)
  VALUES (${texto(usuario)}, ${texto(nombre)}, ${texto(rol)}, '${resumen}', '${caduca.toISOString()}', '${ahora.toISOString()}')
  ON CONFLICT(usuario) DO UPDATE SET alta_hash = excluded.alta_hash, alta_caduca = excluded.alta_caduca;`;

execFileSync('npx', ['--yes', 'wrangler@4', 'd1', 'execute', 'aprendesamara', local ? '--local' : '--remote', '--yes', '--command', sql], {
  cwd: dirname(fileURLToPath(import.meta.url)),
  stdio: ['ignore', 'ignore', 'inherit'],
  env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' },
});

console.log(`${nombre} (${usuario}, ${rol}) — enlace para elegir contraseña, válido 7 días y un solo uso:`);
console.log(`${web}#/alta/${token}`);
