// Inicio: qué toca hoy, la semana en curso, el recorrido y el progreso.
// También exporta las piezas que comparten varias pantallas.
import { CURSO, SEMANAS, LECCIONES, VIDEOS, TELEFONOS, miniatura as urlMini } from '../datos.js';
import { E, guardar, calendario, hecha, estadoDe, empezada, resumen, segundosDe, notaSemana, marcarHecha, marcarModulo, moduloHecho, reajustarDesdeHoy } from '../estado.js';
import { esc, fmt, hoyISO, mayus, dos, minutos, decimal, plural, reloj, retardo } from '../util.js';
import { ico, icoTipo, aviso, refrescar } from '../ui.js';

// ---------- Textos de una jornada ----------
export const citaDe = (lec) => {
  if (lec.tipo === 'evaluacion') return 'Repaso, entrega y autoevaluación';
  const v = VIDEOS[lec.video];
  return `${v.autor} · ${v.titulo}`;
};

export const duracionTxt = (lec) => {
  if (lec.tipo === 'evaluacion') return 'Entrega';
  if (lec.tipo === 'lectura') return 'Lectura';
  if (lec.repaso) return 'Repaso';
  return `${minutos(segundosDe(lec))} min`;
};

export const tramoTxt = (lec) => {
  if (lec.tipo !== 'video') return '';
  if (lec.repaso) return 'Repaso del fragmento sobre el estrés';
  const v = VIDEOS[lec.video];
  if (lec.desde === undefined && lec.hasta === undefined) return `Vídeo completo · ${minutos(v.dur)} min`;
  return `Del ${reloj(lec.desde ?? 0)} ${lec.hasta ? `al ${reloj(lec.hasta)}` : 'al final'} · ${minutos(segundosDe(lec))} min`;
};

const enlaceTxt = (lec) =>
  lec.tipo === 'evaluacion' ? 'Abrir la evaluación' : lec.tipo === 'lectura' ? 'Abrir lectura' : 'Ver vídeo / recurso';

// ---------- Piezas compartidas ----------
// Bloque de un día, como en las hojas semanales del plan: etiqueta, recurso, ejercicio y casilla.
export const bloqueDia = (l, cal, hoy, { compacto = false } = {}) => {
  const f = cal.porLeccion[l.id];
  const est = estadoDe(l, cal, hoy);
  const nota = l.tipo === 'evaluacion' ? notaSemana(l.semana) : null;
  const chip = est === 'hoy' ? '<b class="hoy-chip">Hoy</b>' : est === 'atrasada' ? '<b class="hoy-chip rojo">Atrasada</b>' : '';
  return `<li class="dia-b est-${est} ${l.tipo === 'evaluacion' ? 'viernes' : ''}">
    <div class="dia-cuerpo">
      <p class="dia-etq"><span class="dia-nombre">■ ${fmt.dia(f)} ${fmt.diaMes(f)}</span> · ${esc(l.titulo)} ${chip}</p>
      <p class="dia-cita">${l.tipo === 'evaluacion' ? esc(l.tarea) : `${esc(citaDe(l))} <span class="dia-dur">(${esc(duracionTxt(l).toLowerCase())})</span>`}</p>
      <a class="dia-enlace" href="#/curso/${l.id}">${enlaceTxt(l)}</a>
      ${
        compacto
          ? ''
          : `<p class="dia-ej">${
              l.tipo === 'evaluacion'
                ? `Entrega: ficha de conceptos, ejemplos, dudas y fuentes. Autoevaluación: ${nota === null ? '____' : `<b>${decimal(nota)}</b>`} / 10.`
                : `Ejercicio: ${esc(l.ejercicio)}`
            }</p>`
      }
    </div>
    <label class="chk grande" title="Marcar la jornada como completada"><input type="checkbox" data-accion="hecha" data-id="${l.id}" ${hecha(l.id) ? 'checked' : ''} aria-label="Completada: ${l.dia}, ${esc(l.titulo)}"><span>${ico('check')}</span></label>
  </li>`;
};

// «Tu recorrido»: los ocho módulos con su casilla.
export const recorrido = (cal) => {
  const completos = SEMANAS.filter((s) => moduloHecho(s.n)).length;
  return `<section class="bloque">
    <div class="bloque-cab">
      <div><p class="sobre">Tu recorrido</p><h2>Ocho módulos, uno por semana</h2></div>
      <a class="cuenta" href="#/progreso" aria-label="${completos} de 8 módulos completos. Ver el progreso"><b>${completos}</b> / 8</a>
    </div>
    <ol class="reco">
      ${SEMANAS.map((s) => {
        const hechas = s.lecciones.filter((l) => hecha(l.id)).length;
        const abre = s.lecciones.find((l) => !hecha(l.id)) || s.lecciones[0];
        return `<li class="${hechas === 5 ? 'hecho' : ''}">
          <a href="#/curso/${abre.id}">
            <span class="reco-n">${dos(s.n)}</span>
            <span class="reco-t">${esc(s.titulo)}</span>
            <span class="reco-m">${hechas} / 5 · ${fmt.diaMes(cal.lunesSemana[s.n])}</span>
          </a>
          <label class="chk grande" title="Marcar el módulo como completado"><input type="checkbox" data-accion="modulo" data-n="${s.n}" ${hechas === 5 ? 'checked' : ''} aria-label="Módulo completado: ${esc(s.titulo)}"><span>${ico('check')}</span></label>
        </li>`;
      }).join('')}
    </ol>
    <p class="apagado">${esc(CURSO.recorrido)}</p>
  </section>`;
};

export const tejas = () => {
  const r = resumen();
  return `<section class="tejas">
    <a class="teja" href="#/calendario">
      <span class="teja-n">${r.hechas}<small> / ${r.total}</small></span>
      <span class="teja-t">Jornadas completadas</span>
      <span class="barra"><i style="width:${r.pct}%"></i></span>
    </a>
    <a class="teja" href="#/progreso">
      <span class="teja-n">${r.horas}<small> / 80 h</small></span>
      <span class="teja-t">Horas de estudio</span>
      <span class="barra"><i style="width:${r.pct}%"></i></span>
    </a>
    <a class="teja" href="#/progreso">
      <span class="teja-n">${r.entregas}<small> / 8</small></span>
      <span class="teja-t">Entregas de los viernes</span>
      <span class="barra"><i style="width:${(r.entregas / 8) * 100}%"></i></span>
    </a>
    <a class="teja" href="#/progreso">
      <span class="teja-n">${r.notaMedia === null ? '—' : decimal(r.notaMedia)}<small> / 10</small></span>
      <span class="teja-t">${r.evaluadas ? `Nota media (${plural(r.evaluadas, 'módulo', 'módulos')})` : 'Nota media'}</span>
      <span class="barra"><i style="width:${r.notaMedia === null ? 0 : r.notaMedia * 10}%"></i></span>
    </a>
  </section>`;
};

export const seguridad = () => `<aside class="seguridad">
    <div class="seguridad-txt">
      <b>Seguridad</b>
      <p>${esc(CURSO.limite)} ${esc(CURSO.seguridad)}</p>
    </div>
    <div class="seguridad-tel">
      ${TELEFONOS.map((t) => `<a href="tel:${t.tel}"><b>${t.tel}</b><span>${esc(t.txt)}</span></a>`).join('')}
    </div>
  </aside>`;

export const pie = () => `<footer class="pie-doc"><span>${esc(CURSO.alumna)} / ${esc(CURSO.titulo)}</span><span>Fase 1</span></footer>`;

// Casillas de jornada y de módulo, y campos de texto que se guardan solos.
export const montarComunes = (raiz) => {
  const guardarSuave = retardo(guardar, 500);
  raiz.addEventListener('change', (e) => {
    const c = e.target;
    if (c.dataset.accion === 'hecha') {
      marcarHecha(c.dataset.id, c.checked);
      if (c.checked) aviso('Jornada completada');
      refrescar();
    } else if (c.dataset.accion === 'modulo') {
      const n = Number(c.dataset.n);
      const s = SEMANAS[n - 1];
      const pendientes = s.lecciones.filter((l) => !hecha(l.id)).length;
      const pregunta = c.checked
        ? `Se marcarán como completadas ${pendientes === 1 ? 'la jornada pendiente' : `las ${pendientes} jornadas pendientes`} de «${s.titulo}».`
        : `Se quitará la marca de completadas a las cinco jornadas de «${s.titulo}». Tus respuestas y notas no se borran.`;
      if (confirm(pregunta)) {
        marcarModulo(n, c.checked);
        aviso(c.checked ? `Módulo ${dos(n)} completado` : `Módulo ${dos(n)} sin marcar`);
      }
      refrescar();
    }
  });
  raiz.addEventListener('input', (e) => {
    const c = e.target;
    if (c.dataset.obs) E.observaciones[c.dataset.obs] = c.value;
    else if ('balance' in c.dataset) E.balance = c.value;
    else return;
    guardarSuave();
  });
};

// ---------- Tarjeta principal ----------
const miniatura = (lec) => {
  const v = lec.video && VIDEOS[lec.video];
  if (v && v.tipo === 'youtube') {
    return `<img src="${urlMini(v)}" alt="">`;
  }
  return `<div class="mini-plana">${icoTipo(lec)}</div>`;
};

const tarjetaClase = (lec, cal, { sobre, titular, texto, boton, extra = '' }) => {
  const s = SEMANAS[lec.semana - 1];
  return `<article class="hoy">
    <a class="hoy-img" href="#/curso/${lec.id}" tabindex="-1" aria-hidden="true">
      ${miniatura(lec)}<span class="hoy-play">${icoTipo(lec)}</span>
    </a>
    <div class="hoy-cuerpo">
      <p class="sobre">${sobre}</p>
      <h2>${titular}</h2>
      <p class="hoy-clase"><b>${lec.n}. ${esc(lec.titulo)}</b> · Semana ${dos(s.n)}, ${fmt.dia(cal.porLeccion[lec.id]).toLowerCase()} ${fmt.diaMes(cal.porLeccion[lec.id])}</p>
      <p class="hoy-cita">${esc(citaDe(lec))}${lec.tipo === 'video' ? ` <span class="pastilla">${esc(duracionTxt(lec))}</span>` : ''}</p>
      <p class="hoy-ej"><span>${lec.tipo === 'evaluacion' ? 'Tarea' : 'Ejercicio'}</span>${esc(lec.tarea || lec.ejercicio)}</p>
      ${texto ? `<p class="hoy-texto">${texto}</p>` : ''}
      <div class="hoy-botones">
        <a class="btn primario grande" href="#/curso/${lec.id}">${boton} ${ico('flecha')}</a>
        ${extra}
      </div>
    </div>
  </article>`;
};

const cabecera = (hoy) => `<header class="saludo">
    <p class="sobre">${fmt.larga(hoy)}</p>
    <h1>Hola, ${esc(CURSO.alumna)}</h1>
    <p class="saludo-sub">${esc(CURSO.titulo)} <i>(${esc(CURSO.subtitulo)})</i> · ${esc(CURSO.fase)}</p>
  </header>`;

const heroe = (hoy, cal) => {
  const pendiente = LECCIONES.find((l) => !hecha(l.id));
  if (!pendiente) {
    return `<article class="hoy hoy-fin">
      <div class="hoy-cuerpo">
        <p class="sobre">Cierre / Fase 1</p>
        <h2>Has terminado las 40 jornadas</h2>
        <p class="hoy-texto">Revisa tus ocho autoevaluaciones, los criterios para pasar a la fase 2 y escribe tu balance final.</p>
        <div class="hoy-botones"><a class="btn primario grande" href="#/progreso">Ver mi evaluación final ${ico('flecha')}</a></div>
      </div>
    </article>`;
  }
  const lecHoy = cal.porFecha[hoy];
  const atrasadas = LECCIONES.filter((l) => !hecha(l.id) && cal.porLeccion[l.id] < hoy);
  const seguir = empezada(pendiente.id) ? 'Continuar la clase' : 'Empezar la clase';

  if (hoy < cal.primera) {
    return tarjetaClase(pendiente, cal, {
      sobre: 'Tu plan está listo',
      titular: `Empiezas el ${fmt.media(cal.primera)}`,
      texto: `Ocho semanas, de lunes a viernes y sin clase en los festivos de Navidad, hasta el ${fmt.media(cal.fin)}. Si prefieres otra fecha, cámbiala en el calendario.`,
      boton: 'Ver la primera clase',
      extra: `<a class="btn secundario" href="#/calendario">Ver el calendario</a>`,
    });
  }
  if (atrasadas.length) {
    return tarjetaClase(atrasadas[0], cal, {
      sobre: `<span class="punto rojo"></span>${plural(atrasadas.length, 'jornada', 'jornadas')} por recuperar`,
      titular: 'Retoma por donde lo dejaste',
      texto:
        lecHoy && !hecha(lecHoy.id) && lecHoy.id !== atrasadas[0].id
          ? `Hoy tocaba «${esc(lecHoy.titulo)}». Puedes ponerte al día o mover el calendario para que el plan siga desde hoy.`
          : 'Puedes ponerte al día o mover el calendario para que el plan siga desde hoy.',
      boton: empezada(atrasadas[0].id) ? 'Continuar la clase' : 'Empezar la clase',
      extra: `<button class="btn secundario" data-accion="reajustar">Mover el plan a hoy</button>`,
    });
  }
  if (lecHoy && !hecha(lecHoy.id)) {
    return tarjetaClase(lecHoy, cal, {
      sobre: '<span class="punto"></span>Hoy toca',
      titular: esc(lecHoy.titulo),
      texto: lecHoy.tipo === 'evaluacion' ? 'Viernes: repaso, entrega y evaluación.' : '120 minutos: vídeo, apuntes, contraste de fuentes y ejercicio.',
      boton: empezada(lecHoy.id) ? 'Continuar la clase' : 'Empezar la clase',
    });
  }
  const fechaSig = cal.porLeccion[pendiente.id];
  return tarjetaClase(pendiente, cal, {
    sobre: lecHoy ? `${ico('check')} Jornada de hoy completada` : 'Hoy no hay clase',
    titular: `Lo siguiente: ${fmt.media(fechaSig)}`,
    texto: lecHoy ? 'Buen trabajo. Si te apetece, puedes adelantar la siguiente.' : 'Descansa. Si te apetece, puedes adelantar la siguiente.',
    boton: lecHoy ? 'Adelantar la siguiente' : seguir,
  });
};

const semanaActual = (hoy, cal) => {
  // Se enseña la semana de hoy; si hoy no hay clase, la de la primera jornada pendiente.
  const ref = cal.porFecha[hoy] || LECCIONES.find((l) => !hecha(l.id)) || LECCIONES[LECCIONES.length - 1];
  const s = SEMANAS[ref.semana - 1];
  const hechas = s.lecciones.filter((l) => hecha(l.id)).length;
  return `<section class="bloque">
    <div class="bloque-cab">
      <div>
        <p class="sobre">Semana ${dos(s.n)} / 10 horas</p>
        <h2>${esc(s.titulo)}</h2>
        <p class="apagado">${esc(s.objetivo)}</p>
      </div>
      <a class="cuenta" href="#/calendario" aria-label="${hechas} de 5 jornadas hechas esta semana. Ver el calendario"><b>${hechas}</b> / 5</a>
    </div>
    <ul class="dias">${s.lecciones.map((l) => bloqueDia(l, cal, hoy, { compacto: true })).join('')}</ul>
  </section>`;
};

export const pintar = () => {
  const hoy = hoyISO();
  const cal = calendario();
  const continuar = E.ultima && !hecha(E.ultima) ? LECCIONES.find((l) => l.id === E.ultima) : null;
  return `<div class="pagina inicio">
    ${cabecera(hoy)}
    ${heroe(hoy, cal)}
    ${tejas()}
    ${semanaActual(hoy, cal)}
    ${
      continuar
        ? `<a class="retomar" href="#/curso/${continuar.id}">${ico('play')}<span>Última clase abierta: <b>${continuar.n}. ${esc(continuar.titulo)}</b></span>${ico('der')}</a>`
        : ''
    }
    ${recorrido(cal)}
    ${seguridad()}
    ${pie()}
  </div>`;
};

export const montar = (raiz) => {
  montarComunes(raiz);
  raiz.addEventListener('click', (e) => {
    if (e.target.closest('[data-accion="reajustar"]')) {
      reajustarDesdeHoy();
      aviso('Calendario movido: el plan sigue desde hoy');
      refrescar();
    }
  });
};
