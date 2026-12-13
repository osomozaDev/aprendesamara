// Calendario: vista de mes y agenda, semanas de descanso, exportar a .ics.
import { CURSO, SEMANAS, LECCIONES, esFestivo } from '../datos.js';
import { E, guardar, calendario, hecha, estadoDe, marcarHecha, alternarPausa, fijarInicio, reajustarDesdeHoy } from '../estado.js';
import { $, esc, fmt, hoyISO, sumar, lunesDe, diaSemana, aFecha, aISO, mayus, dos, descargar } from '../util.js';
import { ico, icoTipo, aviso, modal, refrescar, actualizarCabecera } from '../ui.js';
import { citaDe, tramoTxt, bloqueDia, montarComunes, pie } from './inicio.js';

let mes = null; // «AAAA-MM» que se está viendo
let sel = null; // día seleccionado

const ETIQUETA = { hecha: 'Hecha', hoy: 'Hoy', atrasada: 'Atrasada', pendiente: 'Pendiente' };

const entre = (a, b) => `${a.slice(0, 7) === b.slice(0, 7) ? aFecha(a).getDate() : fmt.diaMes(a)} – ${fmt.diaMes(b)}`;
const rango = (lunes) => entre(lunes, sumar(lunes, 4));
// Una semana del plan puede partirse por un festivo: va de su primera a su última jornada.
const rangoSemana = (s, cal) => entre(cal.porLeccion[s.lecciones[0].id], cal.porLeccion[s.lecciones[4].id]);

// Festivos de lunes a viernes que quedan entre dos fechas (sin contarlas).
const festivosEntre = (a, b) => {
  const dias = [];
  for (let f = sumar(a, 1); f < b; f = sumar(f, 1)) if (diaSemana(f) < 5 && esFestivo(f)) dias.push(f);
  return dias;
};
// «24, 25 y 31 dic y 1 ene»: los días de un mismo mes comparten el nombre del mes.
const listaDias = (dias) => {
  const y = (t) => (t.length > 1 ? `${t.slice(0, -1).join(', ')} y ${t[t.length - 1]}` : t[0]);
  const meses = [];
  for (const f of dias) {
    const ultimo = meses[meses.length - 1];
    if (ultimo && ultimo.mes === f.slice(0, 7)) ultimo.dias.push(f);
    else meses.push({ mes: f.slice(0, 7), dias: [f] });
  }
  return meses.map((m) => `${y(m.dias.map((f) => aFecha(f).getDate()))} ${fmt.diaMes(m.dias[0]).split(' ')[1]}`).join(' y ');
};
const notaFestivos = (dias) => `${dias.length > 1 ? 'Festivos' : 'Festivo'} · ${listaDias(dias)} · sin clase`;

const vistaActiva = () => E.vistaCal || (window.innerWidth < 760 ? 'agenda' : 'mes');

// ---------- Mes ----------
const detalle = (fecha, cal, hoy) => {
  const lec = cal.porFecha[fecha];
  if (!lec) {
    const sig = LECCIONES.find((l) => cal.porLeccion[l.id] > fecha);
    const descanso = cal.pausasActivas.includes(lunesDe(fecha));
    return `<p class="sobre">${mayus(fmt.larga(fecha))}</p>
      <h3>${esFestivo(fecha) ? 'Festivo, sin clase' : descanso ? 'Semana de descanso' : 'Sin clase'}</h3>
      <p class="apagado">${
        sig
          ? `La siguiente jornada es el ${fmt.media(cal.porLeccion[sig.id])}: «${esc(sig.titulo)}».`
          : 'El plan ya ha terminado en esta fecha.'
      }</p>
      ${sig ? `<a class="btn secundario ancho" href="#/curso/${sig.id}">Ver esa clase</a>` : ''}`;
  }
  const est = estadoDe(lec, cal, hoy);
  const s = SEMANAS[lec.semana - 1];
  return `<p class="sobre">${mayus(fmt.larga(fecha))}</p>
    <span class="estado est-${est}">${ETIQUETA[est]}</span>
    <h3>${lec.n}. ${esc(lec.titulo)}</h3>
    <p class="det-semana">Semana ${dos(s.n)} · ${esc(s.titulo)}</p>
    <dl class="det-datos">
      <div><dt>${lec.tipo === 'evaluacion' ? 'Jornada' : 'Recurso'}</dt><dd>${esc(citaDe(lec))}</dd></div>
      ${lec.tipo === 'video' ? `<div><dt>Vídeo</dt><dd>${esc(tramoTxt(lec))}</dd></div>` : ''}
      <div><dt>${lec.tipo === 'evaluacion' ? 'Tarea' : 'Ejercicio'}</dt><dd>${esc(lec.tarea || lec.ejercicio)}</dd></div>
    </dl>
    <a class="btn primario ancho" href="#/curso/${lec.id}">Abrir la clase ${ico('flecha')}</a>
    <button class="btn secundario ancho" data-accion="hecha" data-id="${lec.id}">${
      hecha(lec.id) ? 'Quitar la marca de hecha' : `${ico('check')} Marcar como hecha`
    }</button>`;
};

const vistaMes = (cal, hoy) => {
  const [a, m] = mes.split('-').map(Number);
  const ultimo = aISO(new Date(a, m, 0, 12));
  let lunes = lunesDe(`${mes}-01`);
  if (!sel || sel.slice(0, 7) !== mes) {
    const delMes = LECCIONES.map((l) => cal.porLeccion[l.id]).filter((f) => f.slice(0, 7) === mes);
    sel = hoy.slice(0, 7) === mes ? hoy : delMes[0] || `${mes}-01`;
  }
  let filas = '';
  while (lunes <= ultimo) {
    const s = cal.semanaPorLunes[lunes];
    const pausa = cal.pausasActivas.includes(lunes);
    let banda = '<div class="cal-banda vacia"></div>';
    if (s) {
      const completa = s.lecciones.every((l) => hecha(l.id));
      banda = `<div class="cal-banda">
        <span class="cal-banda-txt"><b>Semana ${dos(s.n)}</b> ${esc(s.titulo)}${cal.lunesSemana[s.n] !== lunes ? ' (continúa)' : ''}</span>
        ${completa ? `<span class="cal-banda-ok">${ico('check')} Completa</span>` : `<button class="enlace" data-accion="pausa" data-lunes="${lunes}" title="Mueve esta semana y las siguientes siete días">Descansar<span class="solo-ancho"> esta semana</span></button>`}
      </div>`;
    } else if (pausa) {
      banda = `<div class="cal-banda pausa">
        <span class="cal-banda-txt">${ico('pausa')} <b>Semana de descanso</b></span>
        <button class="enlace" data-accion="pausa" data-lunes="${lunes}">Quitar descanso</button>
      </div>`;
    }
    let celdas = '';
    for (let i = 0; i < 7; i++) {
      const f = sumar(lunes, i);
      const lec = cal.porFecha[f];
      const est = lec ? estadoDe(lec, cal, hoy) : '';
      const festivo = i < 5 && esFestivo(f);
      const clases = ['cal-dia', i > 4 && 'finde', festivo && 'festivo', f.slice(0, 7) !== mes && 'fuera', f === hoy && 'es-hoy', f === sel && 'sel', lec && `est-${est}`, lec && 'con-clase']
        .filter(Boolean)
        .join(' ');
      celdas += `<button class="${clases}" data-accion="dia" data-fecha="${f}" aria-label="${esc(fmt.larga(f))}${lec ? `: ${esc(lec.titulo)} (${ETIQUETA[est].toLowerCase()})` : festivo ? ': festivo, sin clase' : ''}" ${f === sel ? 'aria-current="date"' : ''}>
        <span class="cal-num">${aFecha(f).getDate()}</span>
        ${lec ? `<span class="cal-clase">${est === 'hecha' ? ico('check') : icoTipo(lec)}<span>${esc(lec.titulo)}</span></span>` : festivo ? '<span class="cal-festivo">Festivo</span>' : ''}
      </button>`;
    }
    filas += `<div class="cal-sem ${s ? 'lectiva' : pausa ? 'pausa' : ''}">${banda}<div class="cal-fila">${celdas}</div></div>`;
    lunes = sumar(lunes, 7);
  }
  return `<div class="cal-marco">
    <div class="cal">
      <div class="cal-nav">
        <button class="btn-ico" data-accion="mes" data-paso="-1" aria-label="Mes anterior">${ico('izq')}</button>
        <h2>${mayus(fmt.mes(mes))}</h2>
        <button class="btn-ico" data-accion="mes" data-paso="1" aria-label="Mes siguiente">${ico('der')}</button>
        <button class="btn mini" data-accion="ir-hoy">Hoy</button>
      </div>
      <div class="cal-cabdias"><span>Lun</span><span>Mar</span><span>Mié</span><span>Jue</span><span>Vie</span><span class="finde">Sáb</span><span class="finde">Dom</span></div>
      ${filas}
      <p class="cal-leyenda">
        <span><i class="ley hecha"></i>Hecha</span><span><i class="ley hoy"></i>Hoy</span>
        <span><i class="ley atrasada"></i>Atrasada</span><span><i class="ley pendiente"></i>Pendiente</span>
        <span><i class="ley festivo"></i>Festivo</span>
      </p>
    </div>
    <aside class="cal-detalle" id="calDetalle">${detalle(sel, cal, hoy)}</aside>
  </div>`;
};

// ---------- Agenda ----------
// Una hoja por semana, igual que en el plan: cinco días con su casilla y las notas de la semana.
const vistaAgenda = (cal, hoy) => {
  let html = '';
  let anterior = null; // última jornada pintada, para avisar de los festivos que quedan en medio
  for (let lunes = cal.inicio; lunes <= lunesDe(cal.fin); lunes = sumar(lunes, 7)) {
    if (cal.pausasActivas.includes(lunes)) {
      html += `<div class="ag-pausa">${ico('pausa')}<span><b>Semana de descanso</b> · ${rango(lunes)}</span>
        <button class="enlace" data-accion="pausa" data-lunes="${lunes}">Quitar descanso</button></div>`;
      continue;
    }
    const s = cal.semanaPorLunes[lunes];
    // Sin clase, o segunda mitad de una semana partida por un festivo (ya pintada en su hoja).
    if (!s || cal.lunesSemana[s.n] !== lunes) continue;
    const hechas = s.lecciones.filter((l) => hecha(l.id)).length;
    const primera = cal.porLeccion[s.lecciones[0].id];
    const antes = anterior ? festivosEntre(anterior, primera) : [];
    if (antes.length) html += `<div class="ag-pausa festivos">${ico('pausa')}<span><b>${notaFestivos(antes)}</b></span></div>`;
    const dias = s.lecciones
      .map((l) => {
        const f = cal.porLeccion[l.id];
        const medio = anterior && l !== s.lecciones[0] ? festivosEntre(anterior, f) : [];
        anterior = f;
        return `${medio.length ? `<li class="dia-festivo">${notaFestivos(medio)}</li>` : ''}${bloqueDia(l, cal, hoy)}`;
      })
      .join('');
    html += `<section class="hoja" id="semana-${s.n}">
      <header class="hoja-cab">
        <div>
          <p class="sobre">Semana ${dos(s.n)} / 10 horas / ${rangoSemana(s, cal)}</p>
          <h2>${esc(s.titulo)}</h2>
          <p class="apagado">${esc(s.objetivo)}</p>
        </div>
        <div class="ag-lado">
          <span class="cuenta"><b>${hechas}</b> / 5</span>
          ${hechas < 5 ? `<button class="enlace" data-accion="pausa" data-lunes="${lunes}" title="Mueve esta semana y las siguientes siete días">Descansar esta semana</button>` : ''}
        </div>
      </header>
      <ul class="dias">${dias}</ul>
      <label class="campo obs"><span>Mis notas y observaciones</span><small>${esc(CURSO.observaciones)}</small>
        <textarea rows="4" data-obs="s${s.n}">${esc(E.observaciones[`s${s.n}`] || '')}</textarea></label>
    </section>`;
  }
  return `<div class="agenda">${html}</div>`;
};

// ---------- .ics ----------
const aICS = (cal) => {
  const t = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const plegar = (l) => {
    const trozos = [];
    for (let i = 0; i < l.length; i += 60) trozos.push(l.slice(i, i + 60));
    return trozos.join('\r\n ');
  };
  const compacta = (iso) => iso.replace(/-/g, '');
  const sello = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const base = location.origin + location.pathname;
  const lineas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//aprendesamara//Fase 1//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Aprende Samara · Fase 1'];
  for (const l of LECCIONES) {
    const f = cal.porLeccion[l.id];
    const desc = [citaDe(l), tramoTxt(l), `${l.tipo === 'evaluacion' ? 'Tarea' : 'Ejercicio'}: ${l.tarea || l.ejercicio}`, `${base}#/curso/${l.id}`]
      .filter(Boolean)
      .join('\n');
    lineas.push(
      'BEGIN:VEVENT',
      `UID:${l.id}@aprendesamara`,
      `DTSTAMP:${sello}`,
      `DTSTART;VALUE=DATE:${compacta(f)}`,
      `DTEND;VALUE=DATE:${compacta(sumar(f, 1))}`,
      `SUMMARY:${t(`S${dos(l.semana)} · ${l.titulo}`)}`,
      `DESCRIPTION:${t(desc)}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    );
  }
  lineas.push('END:VCALENDAR');
  return lineas.map(plegar).join('\r\n') + '\r\n';
};

// ---------- Fechas del plan ----------
const abrirFechas = () => {
  const cal = calendario();
  const pausas = cal.pausasActivas;
  modal(
    'Fechas del plan',
    `<label class="campo"><span>Lunes en que empieza</span>
        <input type="date" id="fInicio" value="${cal.inicio}"></label>
      <p class="apagado">Si eliges otro día de la semana, se ajusta a su lunes. Con la fecha actual el plan termina el ${fmt.media(cal.fin)}.</p>
      <h3>Semanas de descanso</h3>
      ${
        pausas.length
          ? `<ul class="lista-pausas">${pausas
              .map((p) => `<li><span>${rango(p)} de ${aFecha(p).getFullYear()}</span><button class="enlace" data-quitar="${p}">Quitar</button></li>`)
              .join('')}</ul>`
          : '<p class="apagado">Ninguna. Puedes añadirlas desde el calendario con «Descansar esta semana»: esa semana y las siguientes se mueven siete días.</p>'
      }
      <div class="modal-pie">
        <button class="btn secundario" data-mover>Mover el plan a hoy</button>
        <button class="btn primario" data-guardar>Guardar</button>
      </div>`,
    (nodo, cerrar) => {
      nodo.addEventListener('click', (e) => {
        const quitar = e.target.closest('[data-quitar]');
        if (quitar) {
          alternarPausa(quitar.dataset.quitar);
          cerrar();
          refrescar();
          abrirFechas();
        } else if (e.target.closest('[data-guardar]')) {
          const v = $('#fInicio', nodo).value;
          if (v) {
            fijarInicio(v);
            mes = null;
            sel = null;
            aviso(`El plan empieza el ${fmt.media(lunesDe(v))}`);
          }
          cerrar();
          refrescar();
        } else if (e.target.closest('[data-mover]')) {
          reajustarDesdeHoy();
          mes = null;
          sel = null;
          aviso('Calendario movido: el plan sigue desde hoy');
          cerrar();
          refrescar();
        }
      });
    },
  );
};

// ---------- Vista ----------
export const pintar = () => {
  const hoy = hoyISO();
  const cal = calendario();
  const vista = vistaActiva();
  if (!mes) mes = (hoy < cal.inicio ? cal.inicio : hoy > cal.fin ? cal.fin : hoy).slice(0, 7);
  return `<div class="pagina calendario">
    <header class="pag-cab">
      <div>
        <p class="sobre">Del ${fmt.diaMes(cal.primera)} al ${fmt.diaMes(cal.fin)} · 8 semanas · 40 jornadas${festivosEntre(cal.primera, cal.fin).length ? ` · sin clase el ${listaDias(festivosEntre(cal.primera, cal.fin))}` : ''}</p>
        <h1>Calendario</h1>
      </div>
      <div class="pag-acciones">
        <div class="conmutador" role="group" aria-label="Vista">
          <button class="${vista === 'mes' ? 'activo' : ''}" data-accion="vista" data-vista="mes" aria-pressed="${vista === 'mes'}">${ico('rejilla')} Mes</button>
          <button class="${vista === 'agenda' ? 'activo' : ''}" data-accion="vista" data-vista="agenda" aria-pressed="${vista === 'agenda'}">${ico('lista')} Agenda</button>
        </div>
        <button class="btn secundario" data-accion="fechas">${ico('ajustes')} Fechas</button>
        <button class="btn secundario" data-accion="ics">${ico('descarga')} A mi calendario</button>
      </div>
    </header>
    ${vista === 'mes' ? vistaMes(cal, hoy) : vistaAgenda(cal, hoy)}
    ${pie()}
  </div>`;
};

export const montar = (raiz) => {
  montarComunes(raiz);
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-accion]');
    if (!b || b.tagName === 'INPUT') return;
    const { accion } = b.dataset;
    if (accion === 'vista') {
      E.vistaCal = b.dataset.vista;
      guardar();
      refrescar();
    } else if (accion === 'mes') {
      const [a, m] = mes.split('-').map(Number);
      mes = aISO(new Date(a, m - 1 + Number(b.dataset.paso), 1, 12)).slice(0, 7);
      sel = null;
      refrescar();
    } else if (accion === 'ir-hoy') {
      mes = hoyISO().slice(0, 7);
      sel = hoyISO();
      refrescar();
    } else if (accion === 'dia') {
      sel = b.dataset.fecha;
      if (sel.slice(0, 7) !== mes) mes = sel.slice(0, 7);
      refrescar();
      if (window.innerWidth < 1000) $('#calDetalle')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else if (accion === 'hecha') {
      marcarHecha(b.dataset.id, !hecha(b.dataset.id));
      actualizarCabecera();
      refrescar();
    } else if (accion === 'pausa') {
      const lunes = b.dataset.lunes;
      const era = E.pausas.includes(lunes);
      alternarPausa(lunes);
      aviso(era ? 'Descanso quitado: el plan se adelanta una semana' : 'Semana de descanso: el plan se mueve siete días');
      refrescar();
    } else if (accion === 'fechas') {
      abrirFechas();
    } else if (accion === 'ics') {
      descargar('aprendesamara.ics', aICS(calendario()), 'text/calendar;charset=utf-8');
      aviso('Descargado: ábrelo para añadir las 40 jornadas a tu calendario');
    }
  });
};
