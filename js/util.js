export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

const MAPA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => MAPA[c]);

// ---- Fechas: siempre texto «AAAA-MM-DD» en hora local ----
export const aFecha = (iso) => {
  const [a, mes, d] = iso.split('-').map(Number);
  return new Date(a, mes - 1, d, 12);
};
export const aISO = (f) =>
  `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
export const sumar = (iso, dias) => {
  const f = aFecha(iso);
  f.setDate(f.getDate() + dias);
  return aISO(f);
};
// 0 = lunes … 6 = domingo
export const diaSemana = (iso) => (aFecha(iso).getDay() + 6) % 7;
export const lunesDe = (iso) => sumar(iso, -diaSemana(iso));

// «?hoy=AAAA-MM-DD» permite simular otra fecha para probar el calendario.
const simulada = new URLSearchParams(location.search).get('hoy');
export const hoyISO = () => (/^\d{4}-\d{2}-\d{2}$/.test(simulada || '') ? simulada : aISO(new Date()));

const DIAS_C = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const DIAS_L = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export const fmt = {
  // «lun 14 dic»
  corta: (iso) => `${DIAS_C[diaSemana(iso)]} ${aFecha(iso).getDate()} ${MESES_C[aFecha(iso).getMonth()]}`,
  // «Lunes»
  dia: (iso) => mayus(DIAS_L[diaSemana(iso)]),
  // «14 dic»
  diaMes: (iso) => `${aFecha(iso).getDate()} ${MESES_C[aFecha(iso).getMonth()]}`,
  // «lunes, 14 de diciembre»
  larga: (iso) => `${DIAS_L[diaSemana(iso)]}, ${aFecha(iso).getDate()} de ${MESES_L[aFecha(iso).getMonth()]}`,
  // «lunes 14 de diciembre»
  media: (iso) => `${DIAS_L[diaSemana(iso)]} ${aFecha(iso).getDate()} de ${MESES_L[aFecha(iso).getMonth()]}`,
  // «diciembre de 2026» a partir de «AAAA-MM»
  mes: (am) => {
    const [a, mes] = am.split('-').map(Number);
    return `${MESES_L[mes - 1]} de ${a}`;
  },
  diaLargo: (iso) => DIAS_L[diaSemana(iso)],
};
export const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const dos = (n) => String(n).padStart(2, '0');

// 3973 → «1:06:13» · 141 → «2:21»
export const reloj = (seg) => {
  seg = Math.max(0, Math.floor(seg));
  const hh = Math.floor(seg / 3600);
  const mm = Math.floor((seg % 3600) / 60);
  const ss = seg % 60;
  return hh ? `${hh}:${dos(mm)}:${dos(ss)}` : `${mm}:${dos(ss)}`;
};
export const minutos = (seg) => Math.max(1, Math.round(seg / 60));
export const decimal = (n) => n.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

export const retardo = (fn, ms = 400) => {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
};

export const descargar = (nombre, texto, tipo) => {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
