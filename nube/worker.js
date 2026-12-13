// Guarda el avance de Aprende Samara para verlo igual en varios dispositivos.
// Solo almacena un texto cifrado por cada código de sincronización: sin el código no se puede
// leer. Cada escritura dice sobre qué versión parte, y si otro dispositivo guardó antes se
// devuelve lo que hay para que la web lo junte y lo vuelva a intentar.

const ORIGENES = ['https://osomozadev.github.io', 'http://localhost:8472', 'http://127.0.0.1:8472'];
const MAX_DATOS = 300_000; // caracteres del avance cifrado
const MAX_FILAS = 500; // tope de códigos distintos, para que nadie llene la base

const cabeceras = (origen) => ({
  'Access-Control-Allow-Origin': ORIGENES.includes(origen) ? origen : ORIGENES[0],
  'Access-Control-Allow-Methods': 'GET, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
  Vary: 'Origin',
  'Cache-Control': 'no-store',
});

const json = (cuerpo, estado, origen) =>
  new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...cabeceras(origen) },
  });

export default {
  async fetch(peticion, env) {
    const origen = peticion.headers.get('Origin') || '';
    if (peticion.method === 'OPTIONS') return new Response(null, { status: 204, headers: cabeceras(origen) });

    const ruta = new URL(peticion.url).pathname.match(/^\/v1\/avance\/([a-f0-9]{64})$/);
    if (!ruta) return json({ error: 'ruta' }, 404, origen);
    if (origen && !ORIGENES.includes(origen)) return json({ error: 'origen' }, 403, origen);

    const id = ruta[1];
    const leer = () => env.DB.prepare('SELECT rev, datos, actualizado FROM avance WHERE id = ?').bind(id).first();

    if (peticion.method === 'GET') {
      const fila = await leer();
      return fila ? json(fila, 200, origen) : json({ error: 'no-existe' }, 404, origen);
    }

    if (peticion.method === 'PUT') {
      let cuerpo;
      try {
        cuerpo = await peticion.json();
      } catch {
        return json({ error: 'json' }, 400, origen);
      }
      const { rev, datos } = cuerpo || {};
      if (!Number.isInteger(rev) || rev < 0 || typeof datos !== 'string' || !datos || datos.length > MAX_DATOS) {
        return json({ error: 'datos' }, 400, origen);
      }
      const ahora = new Date().toISOString();
      let hecho;
      if (rev === 0) {
        const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM avance').first();
        if (n >= MAX_FILAS) return json({ error: 'lleno' }, 507, origen);
        hecho = await env.DB.prepare('INSERT INTO avance (id, datos, rev, actualizado) VALUES (?, ?, 1, ?) ON CONFLICT(id) DO NOTHING')
          .bind(id, datos, ahora)
          .run();
      } else {
        hecho = await env.DB.prepare('UPDATE avance SET datos = ?, rev = rev + 1, actualizado = ? WHERE id = ? AND rev = ?')
          .bind(datos, ahora, id, rev)
          .run();
      }
      if (hecho.meta.changes === 1) return json({ rev: rev + 1, actualizado: ahora }, 200, origen);
      // Otro dispositivo guardó antes: se devuelve lo que hay.
      const fila = await leer();
      return fila ? json({ error: 'conflicto', ...fila }, 409, origen) : json({ error: 'no-existe' }, 404, origen);
    }

    if (peticion.method === 'DELETE') {
      await env.DB.prepare('DELETE FROM avance WHERE id = ?').bind(id).run();
      return json({ ok: true }, 200, origen);
    }

    return json({ error: 'metodo' }, 405, origen);
  },
};
