// Cuenta y sincronización.
// Cada persona entra con su usuario y su contraseña, y su avance se guarda en su cuenta
// (servicio de la carpeta «nube/») para verlo igual en cualquier dispositivo. El avance sigue
// viviendo también en el navegador: si no hay conexión todo funciona y los cambios se suben
// cuando vuelve.
import { alGuardar, adoptar, fusionar, paraNube, tieneAvance } from './estado.js';

// Direcciones del servicio: la principal y un relevo en otro proveedor («relevo/») que solo le
// reenvía las peticiones. Hay operadoras que cortan la principal a ratos, así que se pregunta a
// las dos y se usa la primera que contesta.
const SERVICIOS = ['https://aprendesamara-nube.osomozadev.workers.dev', 'https://aprendesamara-relevo.vercel.app'];
// En local se puede apuntar a otro servicio para hacer pruebas: «?nube=http://127.0.0.1:8787»
// (o a varios, separados por comas).
const prueba = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('nube');
const DIRECCIONES = prueba ? prueba.split(',').map((d) => d.trim()).filter(Boolean) : SERVICIOS;

const CLAVE = 'aprendesamara:nube';
// «duenio» es de quién es el avance que hay en este dispositivo: se conserva aunque la sesión
// caduque, para no mezclarlo con el de otra persona que entre después.
const vacio = () => ({ token: null, usuario: null, duenio: null, rev: 0, sucio: false, ultima: null, fallo: false, omitida: false });

const leer = () => {
  try {
    const j = JSON.parse(localStorage.getItem(CLAVE) || 'null');
    if (!j || typeof j !== 'object') return vacio();
    const n = Object.fromEntries(Object.keys(vacio()).map((k) => [k, j[k] ?? vacio()[k]]));
    return n.token && n.usuario ? n : { ...n, token: null, usuario: null, rev: 0, sucio: false };
  } catch {
    return vacio();
  }
};
let N = leer();
const guardarN = () => {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(N));
  } catch {
    /* sin almacenamiento: se sigue en memoria */
  }
};

export const disponible = !!globalThis.crypto?.subtle;
export const MIN_CLAVE = 8;

// ---- Contraseña ----
const aBytes = (s) => new TextEncoder().encode(s);
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const normalizarUsuario = (texto) => String(texto || '').trim().toLowerCase();
// La contraseña no sale del navegador: lo que viaja es esta «prueba», lenta de calcular a propósito.
const derivar = async (usuario, clave) => {
  const material = await crypto.subtle.importKey('raw', aBytes(clave.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  return hex(
    await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: aBytes(`aprendesamara/acceso/v1/${usuario}`), iterations: 200000, hash: 'SHA-256' }, material, 256),
  );
};

// ---- Avisos a la interfaz ----
const oyentes = [];
// fn({ remoto, propio, sesion, caducada }): «remoto» es true cuando el avance de este dispositivo
// ha cambiado desde la nube; «sesion», cuando se ha entrado o salido; «caducada», cuando el
// servicio ya no reconoce la sesión y hay que volver a entrar.
export const alCambiar = (fn) => oyentes.push(fn);
const avisar = (detalle = {}) => oyentes.forEach((fn) => fn(detalle));

// ---- Servicio ----
// Hay redes que cortan el paso al servicio sin contestar: mejor avisar pronto que dejar a la persona esperando.
const ESPERA = 12000;

// La dirección en uso. Con más de una, se pregunta a todas a la vez y se queda la primera que
// contesta; si después deja de responder, se vuelve a preguntar.
let via = DIRECCIONES.length === 1 ? DIRECCIONES[0] : null;
let eligiendo = null;
const elegir = () => {
  if (via) return Promise.resolve(via);
  return (eligiendo ||= (async () => {
    const corte = new AbortController();
    const reloj = setTimeout(() => corte.abort(), ESPERA);
    try {
      via = await Promise.any(
        DIRECCIONES.map(async (d) => {
          const r = await fetch(`${d}/v2/hola`, { cache: 'no-store', signal: corte.signal });
          if (!r.ok) throw new Error('hola');
          return d;
        }),
      );
      return via;
    } finally {
      clearTimeout(reloj);
      corte.abort(); // las que aún no han contestado ya no hacen falta
      eligiendo = null;
    }
  })());
};

// Un envío a una dirección concreta. Falla (sin respuesta) si no contesta a tiempo.
const enviar = async (base, metodo, ruta, texto, token, deprisa) => {
  // La subida al cerrar la página no lleva corte: tiene que poder terminar sola.
  const corte = deprisa ? null : new AbortController();
  const reloj = corte && setTimeout(() => corte.abort(), ESPERA);
  try {
    const r = await fetch(`${base}/v2/${ruta}`, {
      method: metodo,
      headers: { ...(texto ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: texto,
      cache: 'no-store',
      signal: corte?.signal,
      // Al cerrar la página la subida debe sobrevivir; el navegador solo lo permite con envíos pequeños.
      keepalive: deprisa && (!texto || texto.length < 60000),
    });
    let j = null;
    try {
      j = await r.json();
    } catch (e) {
      if (corte?.signal.aborted) throw e;
      /* respuesta sin cuerpo */
    }
    return { r, j };
  } finally {
    clearTimeout(reloj);
  }
};

const pedir = async (metodo, ruta, cuerpo, { deprisa = false, anonima = false } = {}) => {
  const texto = cuerpo ? JSON.stringify(cuerpo) : undefined;
  const token = anonima ? null : N.token;
  let r;
  let j;
  if (deprisa) {
    // Al cerrar la página no hay tiempo de preguntar: se usa la que ya respondía.
    ({ r, j } = await enviar(via || DIRECCIONES[0], metodo, ruta, texto, token, true));
  } else {
    // Si la dirección en uso deja de contestar (un corte que empieza o termina con la página
    // abierta), se vuelve a preguntar a todas y se repite el envío una vez por la que responda.
    const yaElegida = !!via;
    for (let vuelta = 0; ; vuelta++) {
      const base = await elegir();
      try {
        ({ r, j } = await enviar(base, metodo, ruta, texto, token, false));
        break;
      } catch (e) {
        if (DIRECCIONES.length === 1) throw e;
        if (via === base) via = null;
        if (vuelta > 0 || !yaElegida) throw e;
      }
    }
  }
  // El servicio ya no reconoce esta sesión (contraseña cambiada, usuario eliminado, caducada).
  if (r.status === 401 && j?.error === 'sesion' && token) {
    if (token === N.token) sesionPerdida();
    throw new Error('sesion');
  }
  // «No existe» solo si lo dice el propio servicio: un 404 de otra cosa es un fallo.
  return { estado: r.status, j, noExiste: r.status === 404 && j?.error === 'no-existe' };
};

let enCurso = null;
let siguiente = null;
let cambios = 0;
let temporizador = null;
let ultimoEnvio = 0;
let callado = false; // la bajada que sigue a entrar no es «otro dispositivo»

const sesionPerdida = () => {
  clearTimeout(temporizador);
  temporizador = null;
  // El avance se queda en el dispositivo; al volver a entrar se junta con el de la cuenta.
  N = { ...vacio(), duenio: N.duenio };
  guardarN();
  avisar({ sesion: true, caducada: true });
};

export const estado = () => ({
  disponible,
  sesion: !!N.token,
  usuario: N.usuario,
  admin: N.usuario?.rol === 'admin',
  omitida: N.omitida,
  ultima: N.ultima,
  pendiente: N.sucio,
  fallo: N.fallo,
  ocupada: !!enCurso,
});

// Una pasada: sube lo pendiente o baja lo nuevo. Devuelve si el avance local ha cambiado.
const pasada = async (deprisa) => {
  let cambiado = false;
  for (let vuelta = 0; vuelta < 4; vuelta++) {
    if (!N.sucio) {
      const g = await pedir('GET', 'progreso');
      if (g.noExiste) return { cambiado }; // la cuenta aún no tiene nada guardado
      if (g.estado !== 200) throw new Error(`nube ${g.estado}`);
      if (g.j.rev === N.rev) return { cambiado };
      const remoto = JSON.parse(g.j.datos);
      // Si se ha tocado algo mientras llegaba la respuesta, se junta y se sube en la vuelta siguiente.
      adoptar(N.sucio ? fusionar(paraNube(), remoto) : remoto);
      N.rev = g.j.rev;
      cambiado = true;
      if (!N.sucio) return { cambiado };
      continue;
    }
    const marca = cambios;
    const p = await pedir('PUT', 'progreso', { rev: N.rev, datos: JSON.stringify(paraNube()) }, { deprisa });
    if (p.estado === 200) {
      N.rev = p.j.rev;
      N.sucio = cambios !== marca;
      return { cambiado };
    }
    if (p.noExiste) {
      N.rev = 0; // la cuenta se quedó sin copia: se vuelve a crear
      continue;
    }
    if (p.estado !== 409) throw new Error(`nube ${p.estado}`);
    // Otro dispositivo guardó antes: se juntan las dos copias y se vuelve a subir.
    adoptar(fusionar(paraNube(), JSON.parse(p.j.datos)));
    N.rev = p.j.rev;
    cambiado = true;
  }
  throw new Error('nube conflicto');
};

export const sincronizar = (deprisa = false) => {
  if (!N.token || !disponible) return Promise.resolve();
  if (enCurso) {
    // Hay una pasada en marcha: al acabar se da otra, y quien espera, espera a las dos.
    return (siguiente ||= enCurso.then(() => {
      siguiente = null;
      return N.fallo ? undefined : sincronizar(deprisa);
    }));
  }
  enCurso = (async () => {
    let detalle = null;
    try {
      const r = await pasada(deprisa);
      N.ultima = new Date().toISOString();
      N.fallo = false;
      detalle = { remoto: r.cambiado, propio: callado };
    } catch (e) {
      if (e.message !== 'sesion') {
        N.fallo = true;
        detalle = {};
      }
    }
    enCurso = null;
    if (detalle) {
      guardarN();
      avisar(detalle);
    }
    if (N.token && !N.fallo && N.sucio) programar();
  })();
  return enCurso;
};

// Los cambios se suben a los 2 s; si son continuos (un vídeo en marcha), como mucho cada 15 s.
const programar = () => {
  if (temporizador || !N.token) return;
  temporizador = setTimeout(() => {
    temporizador = null;
    ultimoEnvio = Date.now();
    sincronizar();
  }, Math.max(2000, ultimoEnvio + 15000 - Date.now()));
};

// ---- Entrar y salir ----
const abrirSesion = async ({ token, usuario }) => {
  if (enCurso) await enCurso;
  // Lo que hubiera aquí de otra persona no se mezcla con esta cuenta.
  if (N.duenio && N.duenio !== usuario.id) adoptar({});
  // Lo hecho en este dispositivo sin entrar (o antes de que caducara la sesión) se junta con la cuenta.
  N = { ...vacio(), token, usuario, duenio: usuario.id, sucio: tieneAvance() };
  guardarN();
  callado = true;
  await sincronizar();
  callado = false;
  avisar({ sesion: true, remoto: true, propio: true });
  return estado();
};

// Errores: «credenciales», «espera» (con .segundos) y «red».
export const entrar = async (usuario, clave) => {
  const u = normalizarUsuario(usuario);
  if (!u || !clave) throw new Error('credenciales');
  let r;
  try {
    r = await pedir('POST', 'entrar', { usuario: u, prueba: await derivar(u, clave) }, { anonima: true });
  } catch {
    throw new Error('red');
  }
  if (r.estado === 200) return abrirSesion(r.j);
  if (r.estado === 401) throw new Error('credenciales');
  if (r.estado === 429) throw Object.assign(new Error('espera'), { segundos: r.j?.segundos || 900 });
  throw new Error('red');
};

// Cierra la sesión y quita el avance de este dispositivo (queda en la cuenta). Si hay cambios
// que no se han podido subir, falla con «pendiente» salvo que se fuerce.
export const salir = async ({ forzar = false } = {}) => {
  if (N.token && N.sucio) {
    await sincronizar();
    if (N.token && N.sucio && !forzar) throw new Error('pendiente');
  }
  if (N.token) {
    try {
      await pedir('POST', 'salir');
    } catch {
      /* sin conexión: la sesión se queda huérfana en el servicio y caduca sola */
    }
  }
  clearTimeout(temporizador);
  temporizador = null;
  adoptar({});
  N = vacio();
  guardarN();
  avisar({ sesion: true, remoto: true, propio: true });
};

// «Seguir sin entrar»: el avance se queda solo en este dispositivo hasta que se entre.
export const omitir = () => {
  N.omitida = true;
  guardarN();
};
export const pedirEntrada = () => {
  N.omitida = false;
  guardarN();
};

// ---- Enlace de alta: elegir la contraseña ----
export const enlaceAlta = (token) => `${location.origin}${location.pathname}#/alta/${token}`;

// Devuelve { usuario, nombre } de a quién pertenece el enlace. Errores: «alta» (no vale) y «red».
export const verAlta = async (token) => {
  let r;
  try {
    r = await pedir('GET', `alta/${token}`, null, { anonima: true });
  } catch {
    throw new Error('red');
  }
  if (r.estado === 200) return r.j;
  throw new Error(r.estado === 404 ? 'alta' : 'red');
};

export const darDeAlta = async (token, usuario, clave) => {
  let r;
  try {
    r = await pedir('POST', 'alta', { token, prueba: await derivar(normalizarUsuario(usuario), clave) }, { anonima: true });
  } catch {
    throw new Error('red');
  }
  if (r.estado !== 200) throw new Error(r.estado === 404 ? 'alta' : 'red');
  // Si en este dispositivo había otra sesión, se cierra antes de abrir la nueva.
  if (N.token && N.usuario?.id !== r.j.usuario.id) await salir({ forzar: true });
  return abrirSesion(r.j);
};

// Errores: «credenciales» (la actual no es), «espera» y «red».
export const cambiarClave = async (actual, nueva) => {
  const u = N.usuario?.usuario;
  let r;
  try {
    r = await pedir('POST', 'clave', { actual: await derivar(u, actual), nueva: await derivar(u, nueva) });
  } catch (e) {
    throw new Error(e.message === 'sesion' ? 'sesion' : 'red');
  }
  if (r.estado === 200) return;
  if (r.estado === 401) throw new Error('credenciales');
  if (r.estado === 429) throw Object.assign(new Error('espera'), { segundos: r.j?.segundos || 900 });
  throw new Error('red');
};

// ---- Administración ----
const pedirAdmin = async (metodo, ruta, cuerpo) => {
  let r;
  try {
    r = await pedir(metodo, `admin/${ruta}`, cuerpo);
  } catch (e) {
    throw new Error(e.message === 'sesion' ? 'sesion' : 'red');
  }
  if (r.estado === 200) return r.j;
  throw new Error(r.j?.error || 'red');
};
export const admin = {
  listar: async () => (await pedirAdmin('GET', 'usuarios')).usuarios,
  crear: (datos) => pedirAdmin('POST', 'usuarios', datos),
  nuevaAlta: (id) => pedirAdmin('POST', `usuarios/${id}/alta`),
  eliminar: (id) => pedirAdmin('DELETE', `usuarios/${id}`),
};

// ---- Arranque ----
export const iniciar = () => {
  alGuardar(() => {
    if (!N.token) return;
    cambios++;
    if (!N.sucio) {
      N.sucio = true;
      guardarN();
    }
    programar();
  });
  // Otra pestaña ha entrado, salido o sincronizado: se adopta su estado.
  window.addEventListener('storage', (e) => {
    if (e.key !== CLAVE) return;
    const antes = N.token;
    N = leer();
    avisar({ sesion: antes !== N.token });
  });
  if (!disponible) return;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') sincronizar();
    else if (N.sucio) sincronizar(true); // al salir, lo pendiente se sube ya
  });
  window.addEventListener('online', () => sincronizar());
  setInterval(() => document.visibilityState === 'visible' && sincronizar(), 60000);
  sincronizar();
};
