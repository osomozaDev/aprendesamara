// Relevo del servicio de Aprende Samara.
//
// Hay operadoras que, a ratos, cortan las direcciones de Cloudflare donde vive el servicio
// («nube/»). Este relevo está en otro proveedor y solo reenvía las peticiones: la web prueba
// las dos direcciones y usa la primera que contesta. No guarda nada.
//
// Ojo: el servicio ve todas las peticiones del relevo como llegadas desde la misma dirección,
// así que su freno de contraseñas falladas cuenta junta a toda la gente que entra por aquí.

const DESTINO = process.env.DESTINO || 'https://aprendesamara-nube.osomozadev.workers.dev';
const METODOS = ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'];
const MAX_CUERPO = 400_000;
const ESPERA = 10_000;
// Solo viaja lo que el servicio necesita, en un sentido y en el otro.
const SUBEN = ['origin', 'authorization', 'content-type', 'access-control-request-method', 'access-control-request-headers'];
const BAJAN = [
  'content-type',
  'cache-control',
  'vary',
  'retry-after',
  'access-control-allow-origin',
  'access-control-allow-methods',
  'access-control-allow-headers',
  'access-control-max-age',
];

const fallo = (estado, error) =>
  new Response(JSON.stringify({ error }), { status: estado, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

// La ruta pedida. Según cómo llegue la petición a la función, viene tal cual en la dirección
// o en el parámetro «ruta» que añade la regla de «vercel.json».
const rutaDe = (peticion) => {
  const url = new URL(peticion.url, 'http://relevo');
  if (url.pathname.startsWith('/v2/')) return url.pathname;
  const ruta = url.searchParams.getAll('ruta').join('/');
  return ruta ? `/v2/${ruta}` : '';
};

export const atender = async (peticion) => {
  const ruta = rutaDe(peticion);
  if (!/^\/v2\/[A-Za-z0-9/_-]+$/.test(ruta) || !METODOS.includes(peticion.method)) return fallo(404, 'ruta');

  const cabeceras = new Headers();
  for (const c of SUBEN) {
    const v = peticion.headers.get(c);
    if (v) cabeceras.set(c, v);
  }
  let cuerpo;
  if (peticion.method === 'POST' || peticion.method === 'PUT') {
    if (Number(peticion.headers.get('content-length') ?? 0) > MAX_CUERPO) return fallo(413, 'datos');
    cuerpo = await peticion.arrayBuffer();
    if (cuerpo.byteLength > MAX_CUERPO) return fallo(413, 'datos');
  }

  let r;
  try {
    r = await fetch(DESTINO + ruta, { method: peticion.method, headers: cabeceras, body: cuerpo, redirect: 'manual', signal: AbortSignal.timeout(ESPERA) });
  } catch {
    // Sin cabeceras de permiso: el navegador lo ve como «sin conexión» y la web prueba otra dirección.
    return fallo(502, 'relevo');
  }
  const salida = new Headers();
  for (const c of BAJAN) {
    const v = r.headers.get(c);
    if (v) salida.set(c, v);
  }
  const sinCuerpo = r.status === 204 || r.status === 304;
  return new Response(sinCuerpo ? null : await r.arrayBuffer(), { status: r.status, headers: salida });
};
