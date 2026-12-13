// Progreso: módulos, notas, requisitos de la evaluación final y copia de seguridad.
import { CURSO, SEMANAS, RUBRICA, NOTA_MINIMA } from '../datos.js';
import { E, guardar, calendario, hecha, estadoDe, resumen, exportar, importar, borrarTodo } from '../estado.js';
import * as cuenta from '../cuenta.js';
import { estado as estadoNube } from '../nube.js';
import { $, esc, fmt, hoyISO, dos, decimal, descargar } from '../util.js';
import { ico, icoTipo, aviso, refrescar, actualizarCabecera } from '../ui.js';
import { tejas, duracionTxt, montarComunes, pie } from './inicio.js';

const abiertos = new Set();
const ETIQUETA = { hecha: 'Hecha', hoy: 'Hoy', atrasada: 'Atrasada', pendiente: 'Pendiente' };

const modulo = (s, datos, cal, hoy) => {
  const ab = abiertos.has(s.n);
  return `<details class="mod" data-n="${s.n}" ${ab ? 'open' : ''}>
    <summary>
      <span class="mod-n">${dos(s.n)}</span>
      <span class="mod-info">
        <b>${esc(s.titulo)}</b>
        <span class="barra"><i style="width:${datos.hechas * 20}%"></i></span>
        <small>${datos.hechas} de 5 jornadas · ${datos.hechas * 2} de 10 h · ${datos.entrega ? 'entrega hecha' : 'entrega pendiente'}</small>
      </span>
      <span class="mod-nota ${datos.nota === null ? '' : datos.supera ? 'ok' : 'baja'}">${datos.nota === null ? '—' : decimal(datos.nota)}<small>/ 10</small></span>
      ${ico('chev', 'mod-chev')}
    </summary>
    <ul class="mod-lista">
      ${s.lecciones
        .map((l) => {
          const est = estadoDe(l, cal, hoy);
          return `<li><a href="#/curso/${l.id}">
            <span class="mod-dia">${fmt.corta(cal.porLeccion[l.id])}</span>
            <span class="mod-tit">${l.n}. ${esc(l.titulo)}</span>
            <span class="ag-meta">${icoTipo(l)} ${esc(duracionTxt(l))}</span>
            <span class="estado est-${est}">${est === 'hecha' ? ico('check') : ''}${ETIQUETA[est]}</span>
          </a></li>`;
        })
        .join('')}
    </ul>
    <p class="mod-pie">
      ${
        datos.nota === null
          ? `Sin autoevaluar. <a href="#/curso/s${s.n}d5">Abrir la evaluación del viernes</a>`
          : `${RUBRICA.map((c) => `${c.nombre} ${decimal(E.rubrica[`s${s.n}`][c.id])}`).join(' · ')}. <a href="#/curso/s${s.n}d5">Revisar</a>`
      }
      ${datos.nota !== null && !datos.seguridad ? '<br>Falta confirmar la corrección de los errores de seguridad y derivación.' : ''}
    </p>
  </details>`;
};

const requisito = (ok, titulo, detalle, enlace = '') => `<li class="${ok ? 'ok' : ''}">
    <span class="req-ico">${ok ? ico('check') : ''}</span>
    <div><b>${titulo}</b><small>${detalle}</small>${enlace}</div>
  </li>`;

export const pintar = () => {
  const hoy = hoyISO();
  const cal = calendario();
  const r = resumen();
  const superan = r.semanas.filter((s) => s.supera).length;
  const seguras = r.semanas.filter((s) => s.seguridad).length;
  const listo = r.entregas === 8 && superan === 8 && E.distingue && seguras === 8;
  return `<div class="pagina progreso">
    <header class="pag-cab">
      <div>
        <p class="sobre">${esc(CURSO.alumna)} / ${esc(CURSO.titulo)}</p>
        <h1>Tu progreso</h1>
      </div>
    </header>
    ${tejas()}

    <section class="bloque">
      <div class="bloque-cab"><div><h2>Módulos</h2><p class="apagado">Abre un módulo para ver sus cinco jornadas y la nota de su autoevaluación.</p></div></div>
      <div class="mods">${SEMANAS.map((s) => modulo(s, r.semanas[s.n - 1], cal, hoy)).join('')}</div>
    </section>

    <section class="bloque">
      <div class="bloque-cab"><div>
        <p class="sobre">Cierre / Fase 1</p>
        <h2>Evaluación final</h2>
        <p class="apagado">${esc(CURSO.evaluacionFinal)}</p>
      </div>
      <span class="estado ${listo ? 'est-hecha' : 'est-pendiente'}">${listo ? `${ico('check')} Lista para la fase 2` : 'En curso'}</span></div>
      <ul class="requisitos">
        ${requisito(r.entregas === 8, 'Completar las ocho entregas', `${r.entregas} de 8 entregas de los viernes hechas.`)}
        ${requisito(superan === 8, `Alcanzar al menos ${NOTA_MINIMA}/10 en cada módulo`, `${superan} de 8 módulos con ${NOTA_MINIMA} o más${r.evaluadas < 8 ? ` (${8 - r.evaluadas} sin autoevaluar)` : ''}.`)}
        ${requisito(seguras === 8, 'Corregir los errores de seguridad y derivación', `${seguras} de 8 módulos confirmados. ${esc(CURSO.notaRubrica)}`)}
        <li class="${E.distingue ? 'ok' : ''}">
          <label class="casilla"><input type="checkbox" id="distingue" ${E.distingue ? 'checked' : ''}>
            <span><b>Distingo acompañamiento educativo de intervención sanitaria</b>
            <small>Márcalo cuando puedas explicarlo con tus palabras y sepas cuándo derivar.</small></span></label>
        </li>
      </ul>
      <div class="rubrica-pesos">
        <b>Rúbrica</b>
        ${RUBRICA.map((c) => `<span>${c.nombre} <i>${c.peso} %</i></span>`).join('')}
      </div>
    </section>

    <section class="bloque">
      <div class="bloque-cab"><div>
        <p class="sobre">Cierre / Fase 1</p>
        <h2>Mi balance final</h2>
      </div></div>
      <label class="campo obs"><small>${esc(CURSO.balance)}</small>
        <textarea rows="8" data-balance aria-label="Mi balance final">${esc(E.balance || '')}</textarea></label>
    </section>

    ${cuenta.bloque()}

    <section class="bloque">
      <div class="bloque-cab"><div>
        <h2>Tus datos</h2>
        <p class="apagado">${estadoNube().sesion ? 'El progreso, las respuestas y las notas se guardan en tu cuenta y en este dispositivo. Aquí puedes llevarte además una copia en un archivo.' : 'El progreso, las respuestas y las notas se guardan en este dispositivo y navegador. Si no entras con tu usuario, haz una copia antes de cambiar de móvil u ordenador.'}</p>
      </div></div>
      <div class="fila-botones">
        <button class="btn secundario" data-accion="exportar">${ico('descarga')} Guardar una copia</button>
        <button class="btn secundario" data-accion="importar">${ico('subir')} Recuperar una copia</button>
        <button class="btn peligro" data-accion="borrar">${ico('papelera')} Empezar de cero</button>
        <input type="file" id="archivo" accept="application/json,.json" hidden>
      </div>
    </section>
    ${pie()}
  </div>`;
};

export const montar = (raiz) => {
  montarComunes(raiz);
  cuenta.montar(raiz);
  raiz.addEventListener('toggle', (e) => {
    const d = e.target.closest?.('details.mod');
    if (d) d.open ? abiertos.add(Number(d.dataset.n)) : abiertos.delete(Number(d.dataset.n));
  }, true);

  raiz.addEventListener('change', (e) => {
    if (e.target.id === 'distingue') {
      E.distingue = e.target.checked;
      guardar();
      refrescar();
    } else if (e.target.id === 'archivo' && e.target.files[0]) {
      e.target.files[0].text().then((texto) => {
        try {
          importar(texto);
          aviso('Copia recuperada');
          actualizarCabecera();
          refrescar();
        } catch {
          aviso('Ese archivo no es una copia de Aprende Samara');
        }
      });
    }
  });

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-accion]');
    if (!b) return;
    if (b.dataset.accion === 'exportar') {
      descargar(`aprendesamara-copia-${hoyISO()}.json`, exportar(), 'application/json');
      aviso('Copia descargada');
    } else if (b.dataset.accion === 'importar') {
      $('#archivo', raiz).click();
    } else if (b.dataset.accion === 'borrar') {
      const donde = estadoNube().sesion ? 'de tu cuenta, en todos tus dispositivos' : 'de este dispositivo';
      if (confirm(`Se borrará todo el progreso, las respuestas y las notas ${donde}. ¿Empezar de cero?`)) {
        borrarTodo();
        actualizarCabecera();
        aviso('Progreso borrado');
        refrescar();
      }
    }
  });
};
