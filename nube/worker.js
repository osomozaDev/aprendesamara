// Cuentas y avance de Aprende Samara.
// Cada persona entra con su usuario y su contraseña, y su avance se guarda en la base (D1) para
// verlo igual en cualquier dispositivo. La contraseña no llega nunca al servicio: el navegador
// la convierte en una «prueba» (PBKDF2, 200 000 vueltas) y aquí solo se guarda un resumen con
// sal de esa prueba. Quien administra crea usuarios y ve cuánto lleva cada uno, pero el
// servicio no le entrega lo que escriben (respuestas, notas, balance).

const ORIGENES = ['https://osomozadev.github.io', 'http://localhost:8472', 'http://127.0.0.1:8472'];
const MAX_DATOS = 300_000; // caracteres del avance
const MAX_USUARIOS = 50;
const DIAS_SESION = 180; // sin usarse
const DIAS_ALTA = 7; // validez del enlace para elegir contraseña
const VENTANA_INTENTOS = 15 * 60 * 1000;
const DIA = 864e5;
const HEX64 = /^[a-f0-9]{64}$/;
const USUARIO = /^[a-z0-9][a-z0-9._-]{2,29}$/;
const ROLES = ['alumna', 'admin'];

const cabeceras = (origen) => ({
  'Access-Control-Allow-Origin': ORIGENES.includes(origen) ? origen : ORIGENES[0],
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
  Vary: 'Origin',
  'Cache-Control': 'no-store',
});

const json = (cuerpo, estado, origen) =>
  new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...cabeceras(origen) },
  });

// Respuesta de error que corta la petición desde cualquier punto.
class Fallo extends Error {
  constructor(estado, error, extra = {}) {
    super(error);
    this.estado = estado;
    this.extra = extra;
  }
}

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (texto) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)));
const azar = (bytes = 32) => hex(crypto.getRandomValues(new Uint8Array(bytes)));
const ahoraISO = () => new Date().toISOString();
const haceMs = (ms) => new Date(Date.now() - ms).toISOString();
// Comparación que tarda lo mismo acierte o no.
const igual = (a, b) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};

const cuerpoDe = async (peticion) => {
  try {
    const j = await peticion.json();
    if (j && typeof j === 'object') return j;
  } catch {
    /* cae abajo */
  }
  throw new Fallo(400, 'json');
};

const publico = (u) => ({ id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol });

// ---- Sesiones ----
const abrirSesion = async (env, u) => {
  const token = azar();
  const ahora = ahoraISO();
  await env.DB.prepare('INSERT INTO sesiones (token_hash, usuario_id, creado, visto) VALUES (?, ?, ?, ?)')
    .bind(await sha(token), u.id, ahora, ahora)
    .run();
  return { token, usuario: publico(u) };
};

const sesionDe = async (peticion, env) => {
  const m = (peticion.headers.get('Authorization') || '').match(/^Bearer ([a-f0-9]{64})$/);
  if (!m) throw new Fallo(401, 'sesion');
  const tokenHash = await sha(m[1]);
  const f = await env.DB.prepare(
    'SELECT s.visto, u.id, u.usuario, u.nombre, u.rol FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id WHERE s.token_hash = ?',
  )
    .bind(tokenHash)
    .first();
  if (!f) throw new Fallo(401, 'sesion');
  const sinUso = Date.now() - Date.parse(f.visto);
  if (sinUso > DIAS_SESION * DIA) {
    await env.DB.prepare('DELETE FROM sesiones WHERE token_hash = ?').bind(tokenHash).run();
    throw new Fallo(401, 'sesion');
  }
  if (sinUso > DIA / 2) await env.DB.prepare('UPDATE sesiones SET visto = ? WHERE token_hash = ?').bind(ahoraISO(), tokenHash).run();
  return { ...publico(f), tokenHash };
};

// ---- Freno a quien prueba contraseñas ----
const frenos = (usuario, ip) => [
  [`u:${usuario}|${ip}`, 6],
  [`u:${usuario}`, 30],
];
const comprobarFreno = async (env, lista) => {
  for (const [clave, max] of lista) {
    const f = await env.DB.prepare('SELECT n, desde FROM intentos WHERE clave = ?').bind(clave).first();
    const queda = f ? Date.parse(f.desde) + VENTANA_INTENTOS - Date.now() : 0;
    if (f && f.n >= max && queda > 0) throw new Fallo(429, 'espera', { segundos: Math.ceil(queda / 1000) });
  }
};
const anotarFallo = async (env, lista) => {
  const ahora = ahoraISO();
  const limite = haceMs(VENTANA_INTENTOS);
  for (const [clave] of lista) {
    await env.DB.prepare(
      `INSERT INTO intentos (clave, n, desde) VALUES (?1, 1, ?2)
       ON CONFLICT(clave) DO UPDATE SET
         n = CASE WHEN desde < ?3 THEN 1 ELSE n + 1 END,
         desde = CASE WHEN desde < ?3 THEN ?2 ELSE desde END`,
    )
      .bind(clave, ahora, limite)
      .run();
  }
  await env.DB.prepare('DELETE FROM intentos WHERE desde < ?').bind(haceMs(DIA)).run();
};

// ---- Contraseñas ----
const guardarClave = async (env, id, prueba) => {
  const sal = azar(16);
  await env.DB.prepare('UPDATE usuarios SET sal = ?, hash = ?, alta_hash = NULL, alta_caduca = NULL WHERE id = ?')
    .bind(sal, await sha(`${sal}:${prueba}`), id)
    .run();
};
const claveCorrecta = async (u, prueba) => !!u?.hash && HEX64.test(prueba || '') && igual(await sha(`${u.sal}:${prueba}`), u.hash);

const nuevaAlta = async (env, id) => {
  const token = azar();
  await env.DB.prepare('UPDATE usuarios SET alta_hash = ?, alta_caduca = ? WHERE id = ?')
    .bind(await sha(token), new Date(Date.now() + DIAS_ALTA * DIA).toISOString(), id)
    .run();
  return token;
};

// Lo que ve quien administra: fechas y notas, nunca los textos.
const resumir = (datos) => {
  try {
    const d = JSON.parse(datos);
    const rubrica = Object.fromEntries(
      Object.entries(d.rubrica || {}).map(([semana, r]) => [
        semana,
        Object.fromEntries(Object.entries(r || {}).filter(([, v]) => typeof v === 'number' || typeof v === 'boolean')),
      ]),
    );
    const hechas = Object.fromEntries(Object.entries(d.hechas || {}).filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, v.slice(0, 30)]));
    return { inicio: typeof d.inicio === 'string' ? d.inicio : null, hechas, rubrica, distingue: !!d.distingue };
  } catch {
    return null;
  }
};

const atender = async ({ peticion, env, ruta, metodo, responder }) => {
  const db = env.DB;

  // La web pregunta aquí qué dirección del servicio le responde antes de usarla.
  if (ruta === '/v2/hola' && metodo === 'GET') return responder({ ok: true });

  // ---- Entrar y salir ----
  if (ruta === '/v2/entrar' && metodo === 'POST') {
    const { usuario: bruto, prueba } = await cuerpoDe(peticion);
    const usuario = String(bruto || '').trim().toLowerCase();
    if (!USUARIO.test(usuario)) throw new Fallo(401, 'credenciales');
    const lista = frenos(usuario, peticion.headers.get('CF-Connecting-IP') || '-');
    await comprobarFreno(env, lista);
    const u = await db.prepare('SELECT * FROM usuarios WHERE usuario = ?').bind(usuario).first();
    if (!(await claveCorrecta(u, prueba))) {
      await anotarFallo(env, lista);
      throw new Fallo(401, 'credenciales');
    }
    await db.prepare('DELETE FROM intentos WHERE clave = ?').bind(lista[0][0]).run();
    return responder(await abrirSesion(env, u));
  }

  // ---- Enlace de alta: elegir la contraseña ----
  const alta = ruta.match(/^\/v2\/alta\/([a-f0-9]{64})$/);
  if (alta && metodo === 'GET') {
    const u = await db.prepare('SELECT usuario, nombre, alta_caduca FROM usuarios WHERE alta_hash = ?').bind(await sha(alta[1])).first();
    if (!u || u.alta_caduca < ahoraISO()) throw new Fallo(404, 'alta');
    return responder({ usuario: u.usuario, nombre: u.nombre });
  }
  if (ruta === '/v2/alta' && metodo === 'POST') {
    const { token, prueba } = await cuerpoDe(peticion);
    if (!HEX64.test(token || '') || !HEX64.test(prueba || '')) throw new Fallo(400, 'datos');
    const u = await db.prepare('SELECT * FROM usuarios WHERE alta_hash = ?').bind(await sha(token)).first();
    if (!u || u.alta_caduca < ahoraISO()) throw new Fallo(404, 'alta');
    await guardarClave(env, u.id, prueba);
    // Contraseña nueva: se cierran las sesiones que hubiera y se levanta el freno.
    await db.prepare('DELETE FROM sesiones WHERE usuario_id = ?').bind(u.id).run();
    await db.prepare("DELETE FROM intentos WHERE clave = ?1 OR clave LIKE ?1 || '|%'").bind(`u:${u.usuario}`).run();
    return responder(await abrirSesion(env, u));
  }

  if (!ruta.startsWith('/v2/')) throw new Fallo(404, 'ruta');
  const yo = await sesionDe(peticion, env);

  if (ruta === '/v2/yo' && metodo === 'GET') return responder({ usuario: publico(yo) });

  if (ruta === '/v2/salir' && metodo === 'POST') {
    await db.prepare('DELETE FROM sesiones WHERE token_hash = ?').bind(yo.tokenHash).run();
    return responder({ ok: true });
  }

  if (ruta === '/v2/clave' && metodo === 'POST') {
    const { actual, nueva } = await cuerpoDe(peticion);
    if (!HEX64.test(nueva || '')) throw new Fallo(400, 'datos');
    const lista = frenos(yo.usuario, peticion.headers.get('CF-Connecting-IP') || '-');
    await comprobarFreno(env, lista);
    const u = await db.prepare('SELECT * FROM usuarios WHERE id = ?').bind(yo.id).first();
    if (!(await claveCorrecta(u, actual))) {
      await anotarFallo(env, lista);
      throw new Fallo(401, 'credenciales');
    }
    await guardarClave(env, yo.id, nueva);
    await db.prepare('DELETE FROM sesiones WHERE usuario_id = ? AND token_hash != ?').bind(yo.id, yo.tokenHash).run();
    return responder({ ok: true });
  }

  // ---- Avance ----
  if (ruta === '/v2/progreso') {
    const leer = () => db.prepare('SELECT rev, datos, actualizado FROM progreso WHERE usuario_id = ?').bind(yo.id).first();
    if (metodo === 'GET') {
      const fila = await leer();
      return fila ? responder(fila) : responder({ error: 'no-existe' }, 404);
    }
    if (metodo === 'PUT') {
      const { rev, datos } = await cuerpoDe(peticion);
      if (!Number.isInteger(rev) || rev < 0 || typeof datos !== 'string' || !datos || datos.length > MAX_DATOS) throw new Fallo(400, 'datos');
      const ahora = ahoraISO();
      const hecho =
        rev === 0
          ? await db.prepare('INSERT INTO progreso (usuario_id, datos, rev, actualizado) VALUES (?, ?, 1, ?) ON CONFLICT(usuario_id) DO NOTHING').bind(yo.id, datos, ahora).run()
          : await db.prepare('UPDATE progreso SET datos = ?, rev = rev + 1, actualizado = ? WHERE usuario_id = ? AND rev = ?').bind(datos, ahora, yo.id, rev).run();
      if (hecho.meta.changes === 1) return responder({ rev: rev + 1, actualizado: ahora });
      // Otro dispositivo guardó antes: se devuelve lo que hay para que la web lo junte.
      const fila = await leer();
      return fila ? responder({ error: 'conflicto', ...fila }, 409) : responder({ error: 'no-existe' }, 404);
    }
  }

  // ---- Administración ----
  if (ruta.startsWith('/v2/admin/')) {
    if (yo.rol !== 'admin') throw new Fallo(403, 'permiso');

    if (ruta === '/v2/admin/usuarios' && metodo === 'GET') {
      const { results } = await db
        .prepare(
          `SELECT u.id, u.usuario, u.nombre, u.rol, u.creado, u.hash IS NOT NULL AS activa, u.alta_caduca,
                  p.datos, p.actualizado,
                  (SELECT COUNT(*) FROM sesiones s WHERE s.usuario_id = u.id) AS sesiones
           FROM usuarios u LEFT JOIN progreso p ON p.usuario_id = u.id
           ORDER BY (u.rol = 'admin'), u.creado, u.id`,
        )
        .all();
      const ahora = ahoraISO();
      return responder({
        usuarios: results.map((u) => ({
          ...publico(u),
          creado: u.creado,
          estado: u.activa ? 'activa' : u.alta_caduca && u.alta_caduca > ahora ? 'pendiente' : 'caducada',
          altaPendiente: !!(u.alta_caduca && u.alta_caduca > ahora),
          sesiones: u.sesiones,
          actualizado: u.actualizado || null,
          resumen: u.datos ? resumir(u.datos) : null,
        })),
      });
    }

    if (ruta === '/v2/admin/usuarios' && metodo === 'POST') {
      const c = await cuerpoDe(peticion);
      const usuario = String(c.usuario || '').trim().toLowerCase();
      const nombre = String(c.nombre || '').trim().slice(0, 60);
      const rol = ROLES.includes(c.rol) ? c.rol : 'alumna';
      if (!USUARIO.test(usuario) || !nombre) throw new Fallo(400, 'datos');
      const { n } = await db.prepare('SELECT COUNT(*) AS n FROM usuarios').first();
      if (n >= MAX_USUARIOS) throw new Fallo(507, 'lleno');
      const hecho = await db
        .prepare('INSERT INTO usuarios (usuario, nombre, rol, creado) VALUES (?, ?, ?, ?) ON CONFLICT(usuario) DO NOTHING')
        .bind(usuario, nombre, rol, ahoraISO())
        .run();
      if (hecho.meta.changes !== 1) throw new Fallo(409, 'existe');
      const u = await db.prepare('SELECT * FROM usuarios WHERE usuario = ?').bind(usuario).first();
      return responder({ usuario: publico(u), alta: await nuevaAlta(env, u.id) });
    }

    const uno = ruta.match(/^\/v2\/admin\/usuarios\/(\d+)(\/alta)?$/);
    if (uno) {
      const id = Number(uno[1]);
      const u = await db.prepare('SELECT * FROM usuarios WHERE id = ?').bind(id).first();
      if (!u) throw new Fallo(404, 'no-existe');
      // Enlace nuevo para que elija contraseña (alta o contraseña olvidada). La anterior vale hasta que lo use.
      if (uno[2] && metodo === 'POST') return responder({ usuario: publico(u), alta: await nuevaAlta(env, id) });
      if (!uno[2] && metodo === 'DELETE') {
        if (id === yo.id) throw new Fallo(400, 'propio');
        await db.batch([
          db.prepare('DELETE FROM sesiones WHERE usuario_id = ?').bind(id),
          db.prepare('DELETE FROM progreso WHERE usuario_id = ?').bind(id),
          db.prepare('DELETE FROM usuarios WHERE id = ?').bind(id),
        ]);
        return responder({ ok: true });
      }
    }
  }

  throw new Fallo(404, 'ruta');
};

export default {
  async fetch(peticion, env) {
    const origen = peticion.headers.get('Origin') || '';
    if (peticion.method === 'OPTIONS') return new Response(null, { status: 204, headers: cabeceras(origen) });
    const responder = (cuerpo, estado = 200) => json(cuerpo, estado, origen);
    if (origen && !ORIGENES.includes(origen)) return responder({ error: 'origen' }, 403);
    try {
      return await atender({ peticion, env, ruta: new URL(peticion.url).pathname, metodo: peticion.method, responder });
    } catch (e) {
      if (e instanceof Fallo) return responder({ error: e.message, ...e.extra }, e.estado);
      throw e;
    }
  },
};
