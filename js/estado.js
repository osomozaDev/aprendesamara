// Progreso de la alumna. Vive en el navegador (localStorage); si se activa la sincronización,
// «nube.js» sube además una copia cifrada para verlo igual en otros dispositivos.
import { SEMANAS, LECCIONES, POR_ID, RUBRICA, VIDEOS, pasosDe, NOTA_MINIMA, esFestivo } from './datos.js';
import { sumar, lunesDe, diaSemana, hoyISO } from './util.js';

const CLAVE = 'aprendesamara:v1';
const base = () => ({
  v: 1,
  inicio: null, // lunes en que empieza el plan
  pausas: [], // lunes de las semanas de descanso
  hechas: {}, // { s1d1: fecha en que se completó }
  pasos: {}, // { s1d1: { video: true, apuntes: true … } }
  respuestas: {}, // { s1d1: 'texto del ejercicio' }
  notas: {}, // { s1d1: [{ id, t, texto, creada }] }
  pos: {}, // { s1d1: segundo por el que va el vídeo }
  entregas: {}, // { s1: { respuesta, conceptos, ejemplos, dudas, fuentes } }
  rubrica: {}, // { s1: { comprension: 8, …, seguridad: true } }
  observaciones: {}, // { s1: 'mis notas y observaciones de la semana' }
  balance: '', // mi balance final
  distingue: false, // criterio final: acompañamiento educativo ≠ intervención sanitaria
  ultima: null, // última clase abierta
  vistaCal: null, // 'mes' | 'agenda' (preferencia de este dispositivo: no se sincroniza)
  mod: 0, // cuándo cambió por última vez (ms)
});

const leer = () => {
  try {
    const j = JSON.parse(localStorage.getItem(CLAVE) || 'null');
    return j && typeof j === 'object' ? { ...base(), ...j } : base();
  } catch {
    return base();
  }
};

export let E = leer();

const escribir = () => {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(E));
  } catch {
    /* almacenamiento lleno o bloqueado: se sigue en memoria */
  }
};
// Lo que viaja a la nube: todo menos las preferencias propias de cada dispositivo.
export const paraNube = () => ({ ...E, vistaCal: null });
const huella = () => JSON.stringify({ ...E, mod: 0 });
const huellaNube = () => JSON.stringify({ ...paraNube(), mod: 0 });
let guardado = huella();
let compartido = huellaNube();
const oyentes = [];
// Avisa cada vez que cambia algo de lo que se sincroniza.
export const alGuardar = (fn) => oyentes.push(fn);

export const guardar = () => {
  const ahora = huella();
  if (ahora === guardado) return; // nada nuevo: no se reescribe
  guardado = ahora;
  const nube = huellaNube();
  const cambia = nube !== compartido;
  compartido = nube;
  if (cambia) E.mod = Date.now();
  escribir();
  if (cambia) oyentes.forEach((fn) => fn());
};

// Otra pestaña ha guardado: se adopta su estado para no pisarlo al guardar desde esta.
export const recargar = (clave) => {
  if (clave && clave !== CLAVE) return false;
  E = leer();
  guardado = huella();
  compartido = huellaNube();
  return true;
};

// ---- Sincronización entre dispositivos ----
// Sustituye el progreso por el que llega de la nube, sin avisar de vuelta a la sincronización.
export const adoptar = (datos) => {
  E = { ...base(), ...datos, vistaCal: E.vistaCal };
  guardado = huella();
  compartido = huellaNube();
  escribir();
};

export const tieneAvance = (e = E) =>
  [e.hechas, e.respuestas, e.notas, e.entregas, e.rubrica, e.observaciones].some((o) => o && Object.keys(o).length > 0) || !!(e.balance || '').trim();

// Junta dos copias que han cambiado por separado sin perder nada hecho: gana lo completado en
// cualquiera de las dos y, en los textos y ajustes, la copia que se tocó más tarde.
export const fusionar = (a, b) => {
  const [viejo, nuevo] = (a.mod || 0) >= (b.mod || 0) ? [b, a] : [a, b];
  const lleno = (v) => (typeof v === 'string' ? v.trim() !== '' : v != null);
  const elegir = (n, v) => (lleno(n) ? n : v);
  const porClave = (campo, juntar) => {
    const v = viejo[campo] || {};
    const n = nuevo[campo] || {};
    return Object.fromEntries([...new Set([...Object.keys(v), ...Object.keys(n)])].map((k) => [k, juntar(n[k], v[k])]));
  };
  return {
    ...base(),
    ...viejo,
    ...nuevo,
    hechas: porClave('hechas', (n, v) => [n, v].filter(Boolean).sort()[0]),
    pasos: porClave('pasos', (n = {}, v = {}) => Object.fromEntries([...new Set([...Object.keys(v), ...Object.keys(n)])].map((p) => [p, !!(n[p] || v[p])]))),
    respuestas: porClave('respuestas', elegir),
    observaciones: porClave('observaciones', elegir),
    notas: porClave('notas', (n = [], v = []) => [...v.filter((x) => !n.some((y) => y.id === x.id)), ...n]),
    pos: porClave('pos', (n = 0, v = 0) => Math.max(n, v)),
    entregas: porClave('entregas', (n = {}, v = {}) => Object.fromEntries([...new Set([...Object.keys(v), ...Object.keys(n)])].map((c) => [c, elegir(n[c], v[c])]))),
    rubrica: porClave('rubrica', (n = {}, v = {}) => ({ ...v, ...n })),
    balance: elegir(nuevo.balance, viejo.balance) || '',
    distingue: !!(a.distingue || b.distingue),
    mod: Date.now(),
  };
};

export const exportar = () => JSON.stringify({ app: 'aprendesamara', exportado: new Date().toISOString(), datos: E }, null, 2);

export const importar = (texto) => {
  const j = JSON.parse(texto);
  const datos = j && j.app === 'aprendesamara' ? j.datos : null;
  if (!datos || typeof datos !== 'object' || typeof datos.hechas !== 'object') throw new Error('formato');
  E = { ...base(), ...datos };
  guardar();
};

export const borrarTodo = () => {
  E = base();
  asegurarInicio();
};

// ---- Calendario ----
export const proximoLunes = (iso) => (diaSemana(iso) === 0 ? iso : sumar(lunesDe(iso), 7));

export const asegurarInicio = () => {
  if (!E.inicio) {
    E.inicio = proximoLunes(hoyISO());
    guardar();
  }
};

export const fijarInicio = (iso) => {
  E.inicio = lunesDe(iso);
  guardar();
};

export const alternarPausa = (lunes) => {
  E.pausas = E.pausas.includes(lunes) ? E.pausas.filter((p) => p !== lunes) : [...E.pausas, lunes].sort();
  guardar();
};

// Reparte las 40 jornadas a partir del lunes de inicio. Los festivos y las semanas de descanso
// no tienen clase: la jornada que caería ahí pasa al siguiente día lectivo, y la semana siguiente
// del plan empieza el lunes posterior, para que el resto siga yendo de lunes a viernes.
export const calendario = (inicio = E.inicio, listaPausas = E.pausas) => {
  const porLeccion = {};
  const porFecha = {};
  const lunesSemana = {}; // lunes en que empieza cada semana del plan
  const semanaPorLunes = {}; // semana del plan que tiene clase en cada semana natural
  const pausasActivas = [];
  const pausas = new Set(listaPausas);
  const lectivo = (f) => {
    for (;;) {
      const lunes = lunesDe(f);
      if (pausas.has(lunes)) {
        if (!pausasActivas.includes(lunes)) pausasActivas.push(lunes);
        f = sumar(lunes, 7);
      } else if (diaSemana(f) > 4) f = sumar(lunes, 7);
      else if (esFestivo(f)) f = sumar(f, 1);
      else return f;
    }
  };
  let f = inicio;
  for (const s of SEMANAS) {
    for (const l of s.lecciones) {
      f = lectivo(f);
      const lunes = lunesDe(f);
      if (!lunesSemana[s.n]) lunesSemana[s.n] = lunes;
      semanaPorLunes[lunes] = s;
      porLeccion[l.id] = f;
      porFecha[f] = l;
      f = sumar(f, 1);
    }
    f = sumar(lunesDe(sumar(f, -1)), 7);
  }
  return { porLeccion, porFecha, lunesSemana, semanaPorLunes, pausasActivas, inicio, primera: porLeccion.s1d1, fin: porLeccion.s8d5 };
};

// Mueve el plan para que la primera jornada pendiente caiga de hoy en adelante.
export const reajustarDesdeHoy = () => {
  const pendiente = LECCIONES.find((l) => !E.hechas[l.id]);
  if (!pendiente) return;
  const hoy = hoyISO();
  // El lunes de inicio más temprano con el que esa jornada no queda en el pasado.
  let inicio = sumar(lunesDe(hoy), -7 * (pendiente.semana + 4));
  while (calendario(inicio, []).porLeccion[pendiente.id] < hoy) inicio = sumar(inicio, 7);
  E.inicio = inicio;
  E.pausas = [];
  guardar();
};

// ---- Jornadas ----
export const hecha = (id) => !!E.hechas[id];

export const marcarHecha = (id, valor) => {
  if (valor) {
    E.hechas[id] = new Date().toISOString();
    E.pasos[id] = Object.fromEntries(pasosDe(POR_ID[id]).map((p) => [p, true]));
  } else {
    delete E.hechas[id];
    delete E.pasos[id];
  }
  guardar();
};

// Marca o desmarca las cinco jornadas de un módulo.
export const moduloHecho = (n) => SEMANAS[n - 1].lecciones.every((l) => hecha(l.id));
export const marcarModulo = (n, valor) => {
  for (const l of SEMANAS[n - 1].lecciones) if (hecha(l.id) !== valor) marcarHecha(l.id, valor);
};

export const pasoHecho = (id, paso) => !!(E.pasos[id] && E.pasos[id][paso]);

// Devuelve true si con este paso la jornada queda completa.
export const fijarPaso = (id, paso, valor) => {
  const p = (E.pasos[id] ||= {});
  p[paso] = valor;
  const completa = pasosDe(POR_ID[id]).every((x) => p[x]);
  if (completa) E.hechas[id] ||= new Date().toISOString();
  else delete E.hechas[id];
  guardar();
  return completa;
};

// 'hecha' | 'hoy' | 'atrasada' | 'pendiente'
export const estadoDe = (lec, cal, hoy) => {
  if (hecha(lec.id)) return 'hecha';
  const f = cal.porLeccion[lec.id];
  if (f === hoy) return 'hoy';
  return f < hoy ? 'atrasada' : 'pendiente';
};

export const empezada = (id) =>
  !!E.pos[id] || !!E.respuestas[id] || !!(E.notas[id] && E.notas[id].length) || Object.values(E.pasos[id] || {}).some(Boolean);

// Segundos de vídeo que tocan en la jornada (null si no hay vídeo que medir).
export const segundosDe = (lec) => {
  if (lec.tipo !== 'video' || lec.repaso) return null;
  const v = VIDEOS[lec.video];
  return (lec.hasta ?? v.dur) - (lec.desde ?? 0);
};

// ---- Evaluación ----
export const notaSemana = (n) => {
  const r = E.rubrica[`s${n}`];
  if (!r || RUBRICA.some((c) => typeof r[c.id] !== 'number')) return null;
  return RUBRICA.reduce((t, c) => t + (r[c.id] * c.peso) / 100, 0);
};

export const resumen = () => {
  const hechas = LECCIONES.filter((l) => hecha(l.id)).length;
  const semanas = SEMANAS.map((s) => {
    const nota = notaSemana(s.n);
    return {
      n: s.n,
      hechas: s.lecciones.filter((l) => hecha(l.id)).length,
      entrega: hecha(`s${s.n}d5`),
      nota,
      supera: nota !== null && nota >= NOTA_MINIMA,
      seguridad: !!(E.rubrica[`s${s.n}`] && E.rubrica[`s${s.n}`].seguridad),
    };
  });
  const notas = semanas.map((s) => s.nota).filter((x) => x !== null);
  return {
    hechas,
    total: LECCIONES.length,
    pct: Math.round((hechas / LECCIONES.length) * 100),
    horas: hechas * 2,
    entregas: semanas.filter((s) => s.entrega).length,
    notaMedia: notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : null,
    evaluadas: notas.length,
    semanas,
  };
};
