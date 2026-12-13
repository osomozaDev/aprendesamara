// Sincronización opcional entre dispositivos.
// El avance se cifra en el navegador con un código que solo tienen los dispositivos vinculados;
// el servicio (carpeta «nube/») guarda un texto que no puede leer. Si no hay conexión, todo
// sigue funcionando en local y los cambios se suben cuando vuelve.
import { alGuardar, adoptar, fusionar, paraNube, tieneAvance } from './estado.js';

const SERVICIO = 'https://aprendesamara-nube.osomozadev.workers.dev';
// En local se puede apuntar a otro servicio para hacer pruebas: «?nube=http://127.0.0.1:8787».
const prueba = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('nube');
const API = `${prueba || SERVICIO}/v1/avance/`;

const CLAVE = 'aprendesamara:nube';
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin I, O, 0 ni 1, que se confunden al copiar
const LARGO = 20;
const vacio = () => ({ codigo: null, rev: 0, sucio: false, ultima: null, fallo: false });

const leer = () => {
  try {
    const j = JSON.parse(localStorage.getItem(CLAVE) || 'null');
    return j && typeof j === 'object' ? { ...vacio(), ...j } : vacio();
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

// ---- Código ----
export const formato = (codigo) => codigo.match(/.{1,5}/g).join('-');
export const normalizar = (texto) => {
  const c = String(texto || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === LARGO && [...c].every((x) => ALFABETO.includes(x)) ? c : null;
};
const nuevoCodigo = () => [...crypto.getRandomValues(new Uint8Array(LARGO))].map((b) => ALFABETO[b % ALFABETO.length]).join('');

// ---- Cifrado ----
const aBytes = (s) => new TextEncoder().encode(s);
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const aB64 = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

let llaves = null;
const llavesDe = async (codigo) => {
  if (llaves?.codigo === codigo) return llaves;
  const id = hex(await crypto.subtle.digest('SHA-256', aBytes(`aprendesamara/id/${codigo}`)));
  const material = await crypto.subtle.importKey('raw', aBytes(codigo), 'PBKDF2', false, ['deriveKey']);
  const clave = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: aBytes('aprendesamara/clave/v1'), iterations: 150000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  llaves = { codigo, id, clave };
  return llaves;
};
const cifrar = async (clave, objeto) => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, clave, aBytes(JSON.stringify(objeto))));
  const todo = new Uint8Array(iv.length + cifrado.length);
  todo.set(iv);
  todo.set(cifrado, iv.length);
  return `v1.${aB64(todo)}`;
};
const descifrar = async (clave, texto) => {
  const todo = deB64(texto.replace(/^v1\./, ''));
  const claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: todo.subarray(0, 12) }, clave, todo.subarray(12));
  return JSON.parse(new TextDecoder().decode(claro));
};

// ---- Servicio ----
// Hay redes que cortan el paso al servicio sin contestar: mejor avisar pronto que dejar a la persona esperando.
const ESPERA = 12000;
const pedir = async (metodo, id, cuerpo, deprisa = false) => {
  const texto = cuerpo ? JSON.stringify(cuerpo) : undefined;
  // La subida al cerrar la página no lleva corte: tiene que poder terminar sola.
  const corte = deprisa ? null : new AbortController();
  const reloj = corte && setTimeout(() => corte.abort(), ESPERA);
  let r;
  let j = null;
  try {
    r = await fetch(API + id, {
      method: metodo,
      headers: texto ? { 'Content-Type': 'application/json' } : undefined,
      body: texto,
      cache: 'no-store',
      signal: corte?.signal,
      // Al cerrar la página la subida debe sobrevivir; el navegador solo lo permite con envíos pequeños.
      keepalive: deprisa && (!texto || texto.length < 60000),
    });
    try {
      j = await r.json();
    } catch (e) {
      if (corte?.signal.aborted) throw e;
      /* respuesta sin cuerpo */
    }
  } finally {
    clearTimeout(reloj);
  }
  // «No existe» solo si lo dice el propio servicio: un 404 de otra cosa es un fallo, no un borrado.
  return { estado: r.status, j, noExiste: r.status === 404 && j?.error === 'no-existe' };
};

// ---- Avisos a la interfaz ----
const oyentes = [];
// fn({ remoto }) : «remoto» es true cuando el progreso de este dispositivo ha cambiado desde la nube.
export const alCambiar = (fn) => oyentes.push(fn);
const avisar = (detalle = {}) => oyentes.forEach((fn) => fn(detalle));

let enCurso = null;
let otraVuelta = false;
let cambios = 0;
let temporizador = null;
let ultimoEnvio = 0;

export const estado = () => ({
  disponible,
  activa: !!N.codigo,
  codigo: N.codigo ? formato(N.codigo) : null,
  ultima: N.ultima,
  pendiente: N.sucio,
  fallo: N.fallo,
  ocupada: !!enCurso,
});

export const enlace = () => `${location.origin}${location.pathname}#/vincular/${formato(N.codigo)}`;

// Una pasada: sube lo pendiente o baja lo nuevo. Devuelve si el progreso local ha cambiado.
const pasada = async (deprisa) => {
  const { id, clave } = await llavesDe(N.codigo);
  let cambiado = false;
  for (let vuelta = 0; vuelta < 4; vuelta++) {
    if (!N.sucio) {
      const g = await pedir('GET', id);
      if (g.noExiste) {
        if (N.rev > 0) return { borrada: true };
        N.sucio = true; // activada pero aún sin subir nada
        continue;
      }
      if (g.estado !== 200) throw new Error(`nube ${g.estado}`);
      if (g.j.rev === N.rev) return { cambiado };
      const remoto = await descifrar(clave, g.j.datos);
      // Si se ha tocado algo mientras llegaba la respuesta, se junta y se sube en la vuelta siguiente.
      adoptar(N.sucio ? fusionar(paraNube(), remoto) : remoto);
      N.rev = g.j.rev;
      cambiado = true;
      if (!N.sucio) return { cambiado };
      continue;
    }
    const marca = cambios;
    const p = await pedir('PUT', id, { rev: N.rev, datos: await cifrar(clave, paraNube()) }, deprisa);
    if (p.estado === 200) {
      N.rev = p.j.rev;
      N.sucio = cambios !== marca;
      return { cambiado };
    }
    if (p.noExiste && N.rev > 0) return { borrada: true };
    if (p.estado !== 409) throw new Error(`nube ${p.estado}`);
    // Otro dispositivo guardó antes: se juntan las dos copias y se vuelve a subir.
    adoptar(fusionar(paraNube(), await descifrar(clave, p.j.datos)));
    N.rev = p.j.rev;
    cambiado = true;
  }
  throw new Error('nube conflicto');
};

export const sincronizar = (deprisa = false) => {
  if (!N.codigo || !disponible) return Promise.resolve();
  if (enCurso) {
    otraVuelta = true;
    return enCurso;
  }
  enCurso = (async () => {
    let detalle = {};
    try {
      const r = await pasada(deprisa);
      if (r.borrada) {
        // La copia de la nube se borró desde otro dispositivo: este deja de sincronizar.
        N = vacio();
        llaves = null;
        detalle = { desvinculada: true };
      } else {
        N.ultima = new Date().toISOString();
        N.fallo = false;
        detalle = { remoto: r.cambiado };
      }
    } catch {
      N.fallo = true;
    }
    guardarN();
    enCurso = null;
    avisar(detalle);
    if (N.codigo && !N.fallo && (otraVuelta || N.sucio)) programar();
    otraVuelta = false;
  })();
  return enCurso;
};

// Los cambios se suben a los 2 s; si son continuos (un vídeo en marcha), como mucho cada 15 s.
const programar = () => {
  if (temporizador || !N.codigo) return;
  temporizador = setTimeout(() => {
    temporizador = null;
    ultimoEnvio = Date.now();
    sincronizar();
  }, Math.max(2000, ultimoEnvio + 15000 - Date.now()));
};

// ---- Activar, vincular y dejar de sincronizar ----
export const activar = async () => {
  N = { ...vacio(), codigo: nuevoCodigo(), sucio: true };
  guardarN();
  await sincronizar();
  return estado();
};

// Une este dispositivo al avance guardado con ese código. Lo hecho aquí se conserva y se junta.
export const vincular = async (texto) => {
  const codigo = normalizar(texto);
  if (!codigo) throw new Error('codigo');
  const { id, clave } = await llavesDe(codigo);
  let g;
  try {
    g = await pedir('GET', id);
  } catch {
    throw new Error('red');
  }
  if (g.noExiste) throw new Error('no-existe');
  if (g.estado !== 200) throw new Error('red');
  const remoto = await descifrar(clave, g.j.datos);
  const juntar = tieneAvance();
  adoptar(juntar ? fusionar(paraNube(), remoto) : remoto);
  N = { ...vacio(), codigo, rev: g.j.rev, sucio: juntar, ultima: new Date().toISOString() };
  guardarN();
  avisar({ remoto: true, propio: true });
  if (juntar) await sincronizar();
};

export const desvincular = async ({ borrarNube = false } = {}) => {
  if (borrarNube && N.codigo) {
    const { id } = await llavesDe(N.codigo);
    const r = await pedir('DELETE', id);
    if (r.estado !== 200) throw new Error('red');
  }
  clearTimeout(temporizador);
  temporizador = null;
  N = vacio();
  llaves = null;
  guardarN();
  avisar({});
};

// ---- Arranque ----
export const iniciar = () => {
  alGuardar(() => {
    if (!N.codigo) return;
    cambios++;
    if (!N.sucio) {
      N.sucio = true;
      guardarN();
    }
    programar();
  });
  // Otra pestaña ha activado, vinculado o sincronizado: se adopta su estado.
  window.addEventListener('storage', (e) => {
    if (e.key !== CLAVE) return;
    N = leer();
    avisar({});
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
