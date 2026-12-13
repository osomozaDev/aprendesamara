// Piezas comunes: iconos, aviso flotante, ventana modal, anillo de progreso.
import { $, esc } from './util.js';
import { resumen } from './estado.js';

const TRAZOS = {
  play: '<path d="M8 5.2v13.6L19.5 12z" fill="currentColor" stroke="none"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  casa: '<path d="M4 11.2 12 4l8 7.2V19a1.5 1.5 0 0 1-1.5 1.5H15V14H9v6.5H5.5A1.5 1.5 0 0 1 4 19z"/>',
  libro: '<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5z"/><path d="M5 20.5A2.5 2.5 0 0 0 7.5 21H19v-3"/>',
  lapiz: '<path d="M4 20l.9-4.4L16.6 3.9a2.1 2.1 0 0 1 3 3L7.9 18.6z"/><path d="M14.5 6l3 3"/>',
  grafico: '<path d="M5 20v-8M12 20V5M19 20v-5"/><path d="M3 20.5h18"/>',
  guia: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.8v.2"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  izq: '<path d="M14.5 6l-6 6 6 6"/>',
  der: '<path d="M9.5 6l6 6-6 6"/>',
  ext: '<path d="M14 5h5v5M19 5l-8 8"/><path d="M18 14v4a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 18V8a1.5 1.5 0 0 1 1.5-1.5H10"/>',
  reloj: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  nota: '<path d="M6 3.5h9l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-11.5A1.5 1.5 0 0 1 4.5 19V5A1.5 1.5 0 0 1 6 3.5z"/><path d="M8.5 12h7M8.5 15.5h5"/>',
  pausa: '<path d="M9 6v12M15 6v12"/>',
  descarga: '<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 19.5h14"/>',
  subir: '<path d="M12 16V5M7.5 9 12 4.5 16.5 9M5 19.5h14"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  ajustes: '<path d="M5 7h9M18 7h1M5 12h2M11 12h8M5 17h7M16 17h3"/><circle cx="16" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="14" cy="17" r="2"/>',
  alerta: '<path d="M12 4 3.5 19h17z"/><path d="M12 10v4M12 16.8v.2"/>',
  tel: '<path d="M6.5 4h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v3a1.5 1.5 0 0 1-1.5 1.5A14.5 14.5 0 0 1 5 5.5 1.5 1.5 0 0 1 6.5 4z"/>',
  lista: '<path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.2M4.5 12h.2M4.5 17.5h.2"/>',
  rejilla: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2"/>',
  papelera: '<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12a1.5 1.5 0 0 0 1.5 1.5h5.4a1.5 1.5 0 0 0 1.5-1.5L17 7"/>',
  flecha: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  nube: '<path d="M7.2 18.5a4 4 0 0 1-.7-7.9 5.6 5.6 0 0 1 10.8-1.3 4.6 4.6 0 0 1-.3 9.2z"/>',
  sincro: '<path d="M19 5v4.5h-4.5"/><path d="M5 19v-4.5h4.5"/><path d="M18.4 9.5A7 7 0 0 0 6 8.2M5.6 14.5A7 7 0 0 0 18 15.8"/>',
  copiar: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 5.5V5A1.5 1.5 0 0 0 14 3.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h.5"/>',
  movil: '<rect x="7" y="3" width="10" height="18" rx="2.2"/><path d="M11 17.8h2"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
};

export const ico = (nombre, clase = '') =>
  `<svg class="ico ${clase}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRAZOS[nombre] || ''}</svg>`;

export const icoTipo = (lec) => ico(lec.tipo === 'evaluacion' ? 'lapiz' : lec.tipo === 'lectura' ? 'libro' : 'play');

// Anillo de progreso (0–100)
export const anillo = (pct, tam = 34, grosor = 3.5) => {
  const r = (tam - grosor) / 2;
  const c = 2 * Math.PI * r;
  return `<svg class="anillo" width="${tam}" height="${tam}" viewBox="0 0 ${tam} ${tam}" aria-hidden="true">
    <circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="currentColor" stroke-opacity=".22" stroke-width="${grosor}"/>
    <circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="currentColor" stroke-width="${grosor}" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct / 100)}" transform="rotate(-90 ${tam / 2} ${tam / 2})"/>
  </svg>`;
};

export const actualizarCabecera = () => {
  const r = resumen();
  const el = $('#cabProg');
  if (el) {
    el.innerHTML = `${anillo(r.pct)}<span class="cab-prog-txt"><b>${r.hechas}</b> de ${r.total}<small>jornadas</small></span>`;
    el.setAttribute('aria-label', `Tu progreso: ${r.hechas} de ${r.total} jornadas completadas`);
  }
};

let temporizador;
export const aviso = (texto) => {
  const el = $('#aviso');
  el.textContent = texto;
  el.classList.add('visible');
  clearTimeout(temporizador);
  temporizador = setTimeout(() => el.classList.remove('visible'), 3200);
};

// Abre una ventana modal. «montar» recibe el nodo y la función de cierre.
export const modal = (titulo, html, montar) => {
  const capa = $('#capa');
  const cerrar = () => {
    capa.innerHTML = '';
    capa.classList.remove('abierta');
    document.removeEventListener('keydown', tecla);
  };
  const tecla = (e) => e.key === 'Escape' && cerrar();
  capa.innerHTML = `<div class="modal-fondo" data-cerrar></div>
    <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
      <div class="modal-cab"><h2>${esc(titulo)}</h2><button class="btn-ico" data-cerrar aria-label="Cerrar">${ico('x')}</button></div>
      <div class="modal-cuerpo">${html}</div>
    </div>`;
  capa.classList.add('abierta');
  capa.onclick = (e) => e.target.closest('[data-cerrar]') && cerrar();
  document.addEventListener('keydown', tecla);
  montar?.($('.modal', capa), cerrar);
  return cerrar;
};

// Las vistas piden un repintado completo sin importar el enrutador.
let repintar = () => {};
export const alRefrescar = (fn) => (repintar = fn);
export const refrescar = () => repintar();
