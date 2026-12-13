// Reproductor del curso: vídeo a la izquierda, temario a la derecha, pestañas debajo.
import { SEMANAS, LECCIONES, POR_ID, VIDEOS, RUBRICA, FICHA, CURSO, NOTA_MINIMA, pasosDe } from '../datos.js';
import { E, guardar, calendario, hecha, estadoDe, marcarHecha, pasoHecho, fijarPaso, segundosDe, notaSemana, resumen } from '../estado.js';
import { $, esc, fmt, hoyISO, dos, reloj, minutos, decimal, retardo } from '../util.js';
import { ico, icoTipo, aviso, actualizarCabecera } from '../ui.js';
import { citaDe, duracionTxt, tramoTxt } from './inicio.js';

let lec = null; // jornada abierta
let tab = 'descripcion'; // pestaña visible
let tabReal = 'descripcion'; // última pestaña con contenido propio (no «contenido»)
let raiz = null;
const abiertas = new Set(); // secciones desplegadas del temario
let reproductor = null;
let sondeo = null;
let finAvisado = false;
let scrollTemario = 0;

const semanaDe = (l) => SEMANAS[l.semana - 1];
const anterior = (l) => LECCIONES[l.n - 2];
const siguiente = (l) => LECCIONES[l.n];
const guardarSuave = retardo(guardar, 500);

// ---------- Vídeo ----------
const urlExterna = (l) => {
  const v = VIDEOS[l.video];
  if (v.tipo === 'uned') return `https://canal.uned.es/video/${v.id}`;
  if (v.tipo === 'lectura') return v.url;
  return `https://www.youtube.com/watch?v=${v.id}${l.desde ? `&t=${l.desde}s` : ''}`;
};

// Segundo por el que retomar: lo guardado, si cae dentro del tramo de hoy.
const posicion = (l) => {
  const ini = l.desde ?? 0;
  const fin = l.hasta ?? VIDEOS[l.video].dur;
  const p = E.pos[l.id];
  return typeof p === 'number' && p > ini + 5 && p < fin - 10 ? p : ini;
};

const escenario = (l) => {
  const s = semanaDe(l);
  if (l.tipo === 'evaluacion') {
    return `<div class="esc-plano">
      <span class="esc-etq">${ico('lapiz')} Evaluación / Semana ${dos(s.n)} / ${esc(s.titulo)}</span>
      <h2>${esc(l.tarea)}</h2>
      <p>Entrega: ficha de conceptos, ejemplos, dudas y fuentes. Después, autoevalúate sobre 10.</p>
      <div class="esc-botones">
        <button class="btn claro" data-accion="tab" data-tab="entrega">Empezar la entrega</button>
        <button class="btn hueco" data-accion="tab" data-tab="repaso">Repasar la semana</button>
      </div>
    </div>`;
  }
  const v = VIDEOS[l.video];
  if (v.tipo === 'lectura') {
    return `<div class="esc-plano">
      <span class="esc-etq">${ico('libro')} Lectura, no vídeo</span>
      <h2>${esc(v.titulo)}</h2>
      <p>${esc(v.canal)}. Léelo con calma y toma apuntes antes del ejercicio.</p>
      <div class="esc-botones">
        <a class="btn claro" href="${v.url}" target="_blank" rel="noopener">Abrir la lectura ${ico('ext')}</a>
        <button class="btn hueco" data-accion="tab" data-tab="ejercicio">Ir al ejercicio</button>
      </div>
    </div>`;
  }
  const img =
    v.tipo === 'youtube'
      ? `<img class="poster-img" src="https://i.ytimg.com/vi/${v.id}/${{ sd: 'sddefault', hq: 'hqdefault' }[v.mini] || 'maxresdefault'}.jpg" data-alt="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt="">`
      : '';
  const pie = `<div class="poster-pie">
      <span class="esc-etq">${esc(v.canal)}</span>
      <b>${esc(v.titulo)}</b>
      <span>${esc(tramoTxt(l))}</span>
    </div>`;
  if (!v.incrustable) {
    return `<div class="poster externo">${img}<div class="poster-velo"></div>
      <div class="poster-centro">
        <p>Este vídeo solo se puede ver en YouTube: el canal no permite reproducirlo fuera.</p>
        <a class="btn claro grande" href="${urlExterna(l)}" target="_blank" rel="noopener" data-accion="externo">${ico('play')} Ver en YouTube${l.desde ? ` desde ${reloj(l.desde)}` : ''} ${ico('ext')}</a>
        ${l.hasta ? `<p class="poster-nota">Se abre en el minuto exacto. Para al llegar a <b>${reloj(l.hasta)}</b> y vuelve aquí para el ejercicio.</p>` : ''}
      </div>${pie}
    </div>`;
  }
  const p = posicion(l);
  const retoma = p > (l.desde ?? 0);
  return `<div class="poster ${v.tipo}">${img}<div class="poster-velo"></div>
    <button class="poster-play" data-accion="reproducir" aria-label="Reproducir el vídeo">
      <span class="poster-boton">${ico('play')}</span>
      <span class="poster-txt">${retoma ? `Continuar desde ${reloj(p)}` : l.repaso ? 'Abrir la masterclass' : 'Reproducir'}</span>
    </button>${pie}
  </div>`;
};

const cargarYT = () => {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  cargarYT.promesa ||= new Promise((ok, mal) => {
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => mal(new Error('sin api'));
    const previo = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previo?.();
      ok(window.YT);
    };
    document.head.appendChild(s);
    setTimeout(() => mal(new Error('tiempo')), 7000);
  }).catch((e) => {
    cargarYT.promesa = null;
    throw e;
  });
  return cargarYT.promesa;
};

const pararVideo = () => {
  clearInterval(sondeo);
  sondeo = null;
  try {
    reproductor?.destroy?.();
  } catch {
    /* el iframe ya no existe */
  }
  reproductor = null;
  finAvisado = false;
};

const finVideo = () => {
  if (finAvisado || !lec) return;
  finAvisado = true;
  if (!pasoHecho(lec.id, 'video')) {
    const completa = fijarPaso(lec.id, 'video', true);
    if (completa) aviso('Jornada completada');
    repintarEstado();
  }
  const esc0 = $('#escenario', raiz);
  if (!esc0 || $('.fin-capa', esc0)) return;
  const capa = document.createElement('div');
  capa.className = 'fin-capa';
  capa.innerHTML = `<div class="fin-caja">
      <span class="fin-ok">${ico('check')}</span>
      <h3>Has terminado el vídeo de hoy</h3>
      <p>Ahora tocan los apuntes, el contraste de fuentes y el ejercicio.</p>
      <div class="esc-botones">
        <button class="btn claro" data-accion="tab" data-tab="ejercicio">Ir al ejercicio</button>
        <button class="btn hueco" data-accion="seguir-viendo">Seguir viendo</button>
      </div>
    </div>`;
  esc0.appendChild(capa);
};

const reproducir = async (desde) => {
  const l = lec;
  const v = VIDEOS[l.video];
  const cont = $('#escenario', raiz);
  const ini = Math.floor(desde ?? posicion(l));
  pararVideo();
  if (v.tipo === 'uned') {
    cont.innerHTML = `<iframe src="https://canal.uned.es/iframe/${v.id}?autostart=true" title="${esc(v.titulo)}" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
    return;
  }
  cont.innerHTML = '<div id="yt"></div><div class="cargando">Cargando el vídeo…</div>';
  const plano = () => {
    cont.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&start=${ini}${l.hasta ? `&end=${l.hasta}` : ''}&rel=0&playsinline=1&hl=es" title="${esc(v.titulo)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
  };
  try {
    const YT = await cargarYT();
    if (lec !== l || !$('#yt', cont)) return; // se cambió de clase mientras cargaba
    reproductor = new YT.Player('yt', {
      host: 'https://www.youtube-nocookie.com',
      videoId: v.id,
      width: '100%',
      height: '100%',
      playerVars: { autoplay: 1, start: ini, rel: 0, playsinline: 1, hl: 'es', cc_lang_pref: 'es', origin: location.origin },
      events: {
        onReady: () => $('.cargando', cont)?.remove(),
        onStateChange: (e) => e.data === 0 && finVideo(),
        onError: plano,
      },
    });
    let vueltas = 0;
    sondeo = setInterval(() => {
      const t = reproductor?.getCurrentTime?.();
      if (typeof t !== 'number' || t <= 0) return;
      if (++vueltas % 5 === 0) {
        E.pos[l.id] = Math.floor(t);
        guardarSuave();
      }
      if (l.hasta && !finAvisado && t >= l.hasta - 0.5 && t < l.hasta + 5) {
        reproductor.pauseVideo?.();
        finVideo();
      }
    }, 1000);
  } catch {
    plano();
  }
};

const irA = (t) => {
  if (reproductor?.seekTo) {
    reproductor.seekTo(t, true);
    reproductor.playVideo?.();
    $('.fin-capa', raiz)?.remove();
  } else if (lec.tipo === 'video' && VIDEOS[lec.video].tipo === 'youtube' && VIDEOS[lec.video].incrustable) {
    reproducir(t);
  } else {
    aviso(`Minuto ${reloj(t)}: ábrelo en el reproductor original`);
  }
  $('#escenario', raiz)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};

// ---------- Barra, acciones y temario ----------
const botonHecha = (l, clase = '') =>
  `<button class="btn ${hecha(l.id) ? 'hecho' : 'primario'} ${clase}" data-accion="hecha" data-id="${l.id}" aria-pressed="${hecha(l.id)}">${ico('check')} ${
    hecha(l.id) ? 'Completada' : 'Marcar como completada'
  }</button>`;

const barra = (l, cal) => {
  const s = semanaDe(l);
  const ant = anterior(l);
  const sig = siguiente(l);
  return `<div class="barra-txt">
      <p class="sobre"><a href="#/calendario">Semana ${dos(s.n)} / ${fmt.media(cal.porLeccion[l.id])}</a></p>
      <h1>${l.n}. ${esc(l.titulo)}</h1>
    </div>
    <div class="barra-botones">
      ${ant ? `<a class="btn-ico borde" href="#/curso/${ant.id}" aria-label="Clase anterior: ${esc(ant.titulo)}" title="Anterior: ${esc(ant.titulo)}">${ico('izq')}</a>` : ''}
      ${botonHecha(l)}
      ${sig ? `<a class="btn secundario" href="#/curso/${sig.id}" title="Siguiente: ${esc(sig.titulo)}">Siguiente ${ico('der')}</a>` : ''}
    </div>`;
};

const acciones = (l) => {
  const ant = anterior(l);
  const sig = siguiente(l);
  return `${ant ? `<a class="btn-ico borde" href="#/curso/${ant.id}" aria-label="Clase anterior">${ico('izq')}</a>` : '<span class="btn-ico hueco-vacio"></span>'}
    ${botonHecha(l, 'crece')}
    ${sig ? `<a class="btn-ico borde" href="#/curso/${sig.id}" aria-label="Clase siguiente">${ico('der')}</a>` : '<span class="btn-ico hueco-vacio"></span>'}`;
};

const temario = (act, cal, hoy) => {
  const r = resumen();
  return `<div class="temario-cab">
      <h2>Contenido del curso</h2>
      <a href="#/progreso" class="cuenta"><b>${r.hechas}</b> / ${r.total}</a>
    </div>
    ${SEMANAS.map((s) => {
      const hechas = s.lecciones.filter((l) => hecha(l.id)).length;
      const ab = abiertas.has(s.n);
      return `<section class="sec ${ab ? 'abierta' : ''}">
        <button class="sec-cab" data-accion="seccion" data-n="${s.n}" aria-expanded="${ab}">
          <span class="sec-tit">Sección ${s.n}: ${esc(s.titulo)}</span>
          <span class="sec-meta">${hechas} / 5 · 10 h · ${fmt.diaMes(cal.lunesSemana[s.n])}</span>
          ${ico('chev', 'sec-chev')}
        </button>
        ${
          ab
            ? `<ul class="sec-lista">${s.lecciones
                .map((l) => {
                  const est = estadoDe(l, cal, hoy);
                  return `<li class="lec ${l.id === act.id ? 'activa' : ''} est-${est}">
                    <label class="chk"><input type="checkbox" data-accion="hecha" data-id="${l.id}" ${hecha(l.id) ? 'checked' : ''} aria-label="Completada: ${esc(l.titulo)}"><span>${ico('check')}</span></label>
                    <a class="lec-enlace" href="#/curso/${l.id}" ${l.id === act.id ? 'aria-current="page"' : ''}>
                      <span class="lec-tit">${l.n}. ${esc(l.titulo)}</span>
                      <span class="lec-meta">${icoTipo(l)} ${esc(duracionTxt(l))} · ${fmt.corta(cal.porLeccion[l.id])}${est === 'hoy' ? ' <b class="hoy-chip">Hoy</b>' : est === 'atrasada' ? ' <b class="hoy-chip rojo">Atrasada</b>' : ''}</span>
                    </a>
                  </li>`;
                })
                .join('')}</ul>`
            : ''
        }
      </section>`;
    }).join('')}`;
};

// ---------- Pestañas ----------
const pestanasDe = (l) =>
  l.tipo === 'evaluacion'
    ? [['contenido', 'Contenido'], ['entrega', 'Tarea y entrega'], ['autoeval', 'Autoevaluación'], ['repaso', 'Repaso de la semana'], ['notas', 'Notas'], ['plan', 'Plan de la jornada']]
    : [['contenido', 'Contenido'], ['descripcion', 'Descripción'], ['ejercicio', 'Ejercicio'], ['notas', 'Notas'], ['plan', 'Plan de la jornada']];

const pestanas = (l) =>
  pestanasDe(l)
    .map(([id, txt]) => {
      const n = id === 'notas' ? (E.notas[l.id] || []).length : 0;
      return `<button class="pestana ${tab === id ? 'activa' : ''}" role="tab" aria-selected="${tab === id}" data-accion="tab" data-tab="${id}">${txt}${n ? `<span class="globo">${n}</span>` : ''}</button>`;
    })
    .join('');

const planDe = (l) => {
  if (l.tipo === 'evaluacion') {
    return [
      { id: 'repaso', txt: 'Repasar la semana', min: 40, ayuda: 'Vuelve a tus apuntes, ejercicios y notas de los cuatro días.' },
      { id: 'entrega', txt: 'Preparar la entrega', min: 60, ayuda: 'Responde la tarea y completa la ficha de conceptos, ejemplos, dudas y fuentes.' },
      { id: 'autoeval', txt: 'Autoevaluarte', min: 20, ayuda: 'Puntúa cada criterio de la rúbrica y corrige los errores de seguridad y derivación.' },
    ];
  }
  const v = l.tipo === 'lectura' ? 45 : l.repaso ? 40 : Math.min(100, minutos(segundosDe(l)));
  const resto = CURSO.minutosJornada - v;
  const a5 = (x) => Math.max(5, Math.round(x / 5) * 5);
  const apuntes = a5(resto * 0.35);
  const fuentes = a5(resto * 0.25);
  return [
    { id: 'video', txt: l.tipo === 'lectura' ? 'Leer el código ético' : l.repaso ? 'Repasar el fragmento del vídeo' : 'Ver el vídeo', min: v, ayuda: l.tipo === 'lectura' ? 'Lectura atenta, subrayando lo esencial.' : tramoTxt(l) },
    { id: 'apuntes', txt: 'Tomar apuntes', min: apuntes, ayuda: 'Conceptos con tus palabras. Usa la pestaña «Notas» mientras ves el vídeo.' },
    { id: 'fuentes', txt: 'Contrastar fuentes', min: fuentes, ayuda: 'Busca qué dicen otras fuentes y separa opinión, testimonio y evidencia.' },
    { id: 'ejercicio', txt: 'Hacer el ejercicio', min: resto - apuntes - fuentes, ayuda: l.ejercicio },
  ];
};

const panelDescripcion = (l, cal) => {
  const s = semanaDe(l);
  const v = VIDEOS[l.video];
  let origen = '';
  if (v.origen === 'localizado') {
    origen = `<p class="origen">${ico('guia')}<span>${
      v.notaOrigen
        ? esc(v.notaOrigen)
        : `El plan solo indicaba buscarlo en el canal oficial${v.tituloPlan ? ` (allí figura como «${esc(v.tituloPlan)}»)` : ''}. Se ha localizado por el título; si no fuera el vídeo correcto, <a href="${v.busqueda}" target="_blank" rel="noopener">búscalo en el canal</a>.`
    }</span></p>`;
  }
  return `<div class="prosa">
    <section class="ficha">
      <h2>Objetivo de la semana</h2>
      <p class="grande">${esc(s.objetivo)}</p>
    </section>
    <section class="ficha">
      <h2>${l.tipo === 'lectura' ? 'Lectura de hoy' : 'Vídeo de hoy'}</h2>
      <div class="recurso">
        <div>
          <b>${esc(v.titulo)}</b>
          <span>${esc(v.autor)} · ${esc(v.canal)}</span>
          ${l.tipo === 'video' ? `<span class="pastilla">${ico('reloj')} ${esc(tramoTxt(l))}</span>` : ''}
        </div>
        <a class="btn secundario" href="${urlExterna(l)}" target="_blank" rel="noopener">${v.tipo === 'youtube' ? 'Abrir en YouTube' : v.tipo === 'uned' ? 'Abrir en Canal UNED' : 'Abrir la lectura'} ${ico('ext')}</a>
      </div>
      ${l.indicacion ? `<p class="indicacion">${esc(l.indicacion)}</p>` : ''}
      ${origen}
      ${v.recurso ? `<p class="apagado">Ficha del recurso que cita el plan: <a href="${v.recurso}" target="_blank" rel="noopener">abundantum.org</a></p>` : ''}
    </section>
    <section class="ficha">
      <h2>Ejercicio</h2>
      <p class="grande">${esc(l.ejercicio)}</p>
      <button class="btn secundario" data-accion="tab" data-tab="ejercicio">${E.respuestas[l.id] ? 'Seguir con mi respuesta' : 'Hacer el ejercicio'} ${ico('flecha')}</button>
    </section>
    <p class="nota-pie">${esc(CURSO.avisoFuentes)} ${esc(CURSO.limite)}</p>
  </div>`;
};

const panelEjercicio = (l) => `<div class="prosa">
    <section class="ficha">
      <p class="sobre">Ejercicio de hoy</p>
      <p class="grande">${esc(l.ejercicio)}</p>
      <label class="campo"><span>Tu respuesta <i class="guardado" id="guardado"></i></span>
        <textarea rows="10" data-campo="respuesta" placeholder="Escribe aquí. Usa ejemplos ficticios, nunca casos de personas reales.">${esc(E.respuestas[l.id] || '')}</textarea>
      </label>
      <div class="fila-botones">
        <button class="btn ${pasoHecho(l.id, 'ejercicio') ? 'hecho' : 'primario'}" data-accion="paso" data-paso="ejercicio">${ico('check')} ${pasoHecho(l.id, 'ejercicio') ? 'Ejercicio hecho' : 'Dar el ejercicio por hecho'}</button>
      </div>
    </section>
  </div>`;

const panelNotas = (l) => {
  const notas = [...(E.notas[l.id] || [])].sort((a, b) => b.creada.localeCompare(a.creada));
  const conVideo = l.tipo === 'video' && VIDEOS[l.video].tipo === 'youtube' && VIDEOS[l.video].incrustable;
  return `<div class="prosa">
    <section class="ficha">
      <label class="campo"><span>Nueva nota de esta clase</span>
        <textarea rows="3" id="notaTxt" placeholder="Una idea, una duda, una frase que quieras contrastar…"></textarea>
      </label>
      <div class="fila-botones">
        <button class="btn primario" data-accion="nota-guardar">${ico('nota')} Guardar nota</button>
        ${conVideo ? '<span class="apagado">Si el vídeo está en marcha, la nota se guarda con su minuto.</span>' : ''}
      </div>
    </section>
    ${
      notas.length
        ? `<ul class="notas">${notas
            .map(
              (n) => `<li>
                ${typeof n.t === 'number' ? `<button class="minuto" data-accion="nota-ir" data-t="${n.t}" title="Ir a este minuto">${ico('play')} ${reloj(n.t)}</button>` : ''}
                <p>${esc(n.texto)}</p>
                <button class="btn-ico" data-accion="nota-borrar" data-nid="${n.id}" aria-label="Borrar la nota">${ico('papelera')}</button>
              </li>`,
            )
            .join('')}</ul>`
        : '<p class="vacio">Aún no hay notas en esta clase.</p>'
    }
    <section class="ficha">
      <label class="campo obs"><span>Mis notas y observaciones · Semana ${dos(l.semana)} <i class="guardado" id="guardado"></i></span>
        <small>${esc(CURSO.observaciones)} Son las mismas para los cinco días de la semana.</small>
        <textarea rows="6" data-obs="s${l.semana}">${esc(E.observaciones[`s${l.semana}`] || '')}</textarea>
      </label>
    </section>
  </div>`;
};

const panelPlan = (l) => {
  const plan = planDe(l);
  const total = plan.reduce((t, p) => t + p.min, 0);
  const corto = l.tipo === 'video' && !l.repaso && minutos(segundosDe(l)) < 20;
  return `<div class="prosa">
    <section class="ficha">
      <p class="sobre">${total} minutos</p>
      <h2>${l.tipo === 'evaluacion' ? 'Viernes: repaso, entrega y evaluación' : 'Cómo repartir la jornada'}</h2>
      <div class="reparto" aria-hidden="true">${plan.map((p, i) => `<i class="r${i}" style="flex:${p.min}"></i>`).join('')}</div>
      <ul class="pasos">
        ${plan
          .map(
            (p, i) => `<li>
              <label class="chk grande"><input type="checkbox" data-accion="paso" data-paso="${p.id}" ${pasoHecho(l.id, p.id) ? 'checked' : ''}><span>${ico('check')}</span></label>
              <div><b><i class="ley r${i}"></i>${esc(p.txt)}</b><small>${esc(p.ayuda)}</small></div>
              <span class="pasos-min">${p.min} min</span>
            </li>`,
          )
          .join('')}
      </ul>
      ${corto ? '<p class="indicacion">El vídeo es breve: dedica el tiempo restante a estudiar los conceptos y practicar con ejemplos ficticios.</p>' : ''}
      <p class="apagado">Al marcar todos los pasos, la jornada queda completada.</p>
    </section>
  </div>`;
};

const panelEntrega = (l) => {
  const e = E.entregas[`s${l.semana}`] || {};
  return `<div class="prosa">
    <section class="ficha">
      <p class="sobre">Semana ${dos(l.semana)} / tarea del viernes</p>
      <p class="grande">${esc(l.tarea)}</p>
      <label class="campo"><span>Tu respuesta <i class="guardado" id="guardado"></i></span>
        <textarea rows="10" data-entrega="respuesta" placeholder="Desarrolla la tarea con ejemplos ficticios.">${esc(e.respuesta || '')}</textarea>
      </label>
    </section>
    <section class="ficha">
      <h2>Ficha de la semana</h2>
      <p class="apagado">Entrega: ficha de conceptos, ejemplos, dudas y fuentes.</p>
      <div class="rejilla-ficha">
        ${FICHA.map(
          (f) => `<label class="campo"><span>${f.nombre}</span>
            <textarea rows="5" data-entrega="${f.id}" placeholder="${esc(f.ayuda)}">${esc(e[f.id] || '')}</textarea></label>`,
        ).join('')}
      </div>
      <div class="fila-botones">
        <button class="btn ${pasoHecho(l.id, 'entrega') ? 'hecho' : 'primario'}" data-accion="paso" data-paso="entrega">${ico('check')} ${pasoHecho(l.id, 'entrega') ? 'Entrega hecha' : 'Dar la entrega por hecha'}</button>
        <button class="btn secundario" data-accion="tab" data-tab="autoeval">Ir a la autoevaluación ${ico('flecha')}</button>
      </div>
    </section>
  </div>`;
};

const notaHTML = (n) => {
  const nota = notaSemana(n);
  if (nota === null) return `<b class="nota-n">—<small> / 10</small></b><span class="apagado">Puntúa los cinco criterios para ver tu nota.</span>`;
  return `<b class="nota-n ${nota >= NOTA_MINIMA ? 'ok' : 'baja'}">${decimal(nota)}<small> / 10</small></b>
    <span class="estado ${nota >= NOTA_MINIMA ? 'est-hecha' : 'est-atrasada'}">${nota >= NOTA_MINIMA ? `Supera el mínimo de ${NOTA_MINIMA}` : `Por debajo de ${NOTA_MINIMA}: repasa y vuelve a evaluarte`}</span>`;
};

const panelAutoeval = (l) => {
  const r = E.rubrica[`s${l.semana}`] || {};
  return `<div class="prosa">
    <section class="ficha">
      <p class="sobre">Semana ${dos(l.semana)} / autoevaluación</p>
      <h2>¿Cómo te ha ido esta semana?</h2>
      <p class="apagado">Puntúa de 0 a 10 cada criterio de la rúbrica. Para pasar a la fase 2 hace falta al menos ${NOTA_MINIMA} en cada módulo.</p>
      <div class="rubrica">
        ${RUBRICA.map(
          (c) => `<div class="criterio">
            <div class="criterio-cab"><b>${c.nombre} <small>${c.peso} %</small></b><output id="val-${c.id}">${typeof r[c.id] === 'number' ? decimal(r[c.id]) : '—'}</output></div>
            <p>${esc(c.ayuda)}</p>
            <input type="range" min="0" max="10" step="0.5" value="${typeof r[c.id] === 'number' ? r[c.id] : 5}" data-criterio="${c.id}" class="${typeof r[c.id] === 'number' ? '' : 'sin-valor'}" aria-label="${c.nombre}, de 0 a 10">
          </div>`,
        ).join('')}
      </div>
      <div class="nota-total" id="notaTotal">${notaHTML(l.semana)}</div>
      <label class="casilla"><input type="checkbox" data-seguridad ${r.seguridad ? 'checked' : ''}>
        <span>He revisado y corregido mis errores de seguridad y derivación. <small>${esc(CURSO.notaRubrica)}</small></span></label>
      <div class="fila-botones">
        <button class="btn ${pasoHecho(l.id, 'autoeval') ? 'hecho' : 'primario'}" data-accion="paso" data-paso="autoeval">${ico('check')} ${pasoHecho(l.id, 'autoeval') ? 'Autoevaluación hecha' : 'Dar la autoevaluación por hecha'}</button>
      </div>
    </section>
  </div>`;
};

const panelRepaso = (l, cal) => {
  const s = semanaDe(l);
  return `<div class="prosa">
    <section class="ficha">
      <p class="sobre">Semana ${dos(s.n)} / repaso</p>
      <h2>${esc(s.titulo)}</h2>
      <p class="grande">${esc(s.objetivo)}</p>
    </section>
    ${s.lecciones
      .filter((x) => x.tipo !== 'evaluacion')
      .map((x) => {
        const notas = [...(E.notas[x.id] || [])].sort((a, b) => b.creada.localeCompare(a.creada));
        return `<section class="ficha repaso">
          <div class="repaso-cab">
            <div><p class="sobre">${x.dia} · ${fmt.diaMes(cal.porLeccion[x.id])}</p><h3>${x.n}. ${esc(x.titulo)}</h3></div>
            <a class="btn secundario" href="#/curso/${x.id}">Abrir la clase</a>
          </div>
          <p class="apagado">${esc(citaDe(x))}</p>
          <p><b>Ejercicio.</b> ${esc(x.ejercicio)}</p>
          ${E.respuestas[x.id] ? `<blockquote>${esc(E.respuestas[x.id])}</blockquote>` : '<p class="vacio izq">Sin respuesta escrita.</p>'}
          ${notas.length ? `<details><summary>${notas.length === 1 ? '1 nota' : `${notas.length} notas`}</summary><ul class="notas mini">${notas.map((n) => `<li>${typeof n.t === 'number' ? `<span class="minuto">${reloj(n.t)}</span>` : ''}<p>${esc(n.texto)}</p></li>`).join('')}</ul></details>` : ''}
        </section>`;
      })
      .join('')}
    <div class="fila-botones">
      <button class="btn ${pasoHecho(l.id, 'repaso') ? 'hecho' : 'primario'}" data-accion="paso" data-paso="repaso">${ico('check')} ${pasoHecho(l.id, 'repaso') ? 'Repaso hecho' : 'Dar el repaso por hecho'}</button>
      <button class="btn secundario" data-accion="tab" data-tab="entrega">Ir a la entrega ${ico('flecha')}</button>
    </div>
  </div>`;
};

const panel = (l, cal) => {
  switch (tabReal) {
    case 'ejercicio': return panelEjercicio(l);
    case 'notas': return panelNotas(l);
    case 'plan': return panelPlan(l);
    case 'entrega': return panelEntrega(l);
    case 'autoeval': return panelAutoeval(l);
    case 'repaso': return panelRepaso(l, cal);
    default: return panelDescripcion(l, cal);
  }
};

// ---------- Repintados parciales (no tocan el vídeo) ----------
const repintarEstado = () => {
  if (!raiz || !lec) return;
  const cal = calendario();
  const hoy = hoyISO();
  const lado = $('#temario', raiz);
  const y = lado.scrollTop;
  lado.innerHTML = temario(lec, cal, hoy);
  lado.scrollTop = y;
  $('#cursoBarra', raiz).innerHTML = barra(lec, cal);
  $('#accionesFijas', raiz).innerHTML = acciones(lec);
  actualizarCabecera();
};

const repintarPanel = () => {
  $('#pestanas', raiz).innerHTML = pestanas(lec);
  $('#panel', raiz).innerHTML = panel(lec, calendario());
  $('.curso', raiz).dataset.tab = tab;
};

const irTab = (id, desplazar = true) => {
  tab = id;
  if (id !== 'contenido') tabReal = id;
  repintarPanel();
  $('.fin-capa', raiz)?.remove();
  if (desplazar) $('#pestanas', raiz).scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};

const alCompletar = (id, valor) => {
  marcarHecha(id, valor);
  if (valor) {
    const l = POR_ID[id];
    const s = semanaDe(l);
    const sig = siguiente(l);
    aviso(
      s.lecciones.every((x) => hecha(x.id))
        ? `Semana ${dos(s.n)} completada`
        : sig && l.id === lec.id
          ? `Jornada completada. Siguiente: ${sig.titulo}`
          : 'Jornada completada',
    );
  }
  repintarEstado();
  if (['plan', 'ejercicio', 'entrega', 'autoeval', 'repaso'].includes(tabReal) && id === lec.id) repintarPanel();
};

// ---------- Vista ----------
export const pintar = (params) => {
  const pedida = POR_ID[params[0]];
  if (!pedida) {
    const destino = POR_ID[E.ultima] || LECCIONES.find((l) => !hecha(l.id)) || LECCIONES[0];
    location.replace(`#/curso/${destino.id}`);
    return null;
  }
  lec = pedida;
  E.ultima = lec.id;
  guardar();
  abiertas.add(lec.semana);
  const validas = pestanasDe(lec).map((p) => p[0]);
  if (!validas.includes(tabReal)) tabReal = validas[1];
  if (!validas.includes(tab)) tab = tabReal;
  const cal = calendario();
  const hoy = hoyISO();
  return `<div class="curso-marco">
    <div class="curso" data-tipo="${lec.tipo}" data-tab="${tab}">
      <div class="curso-principal">
        <div class="escenario ${lec.tipo === 'video' ? '' : 'plano'}" id="escenario">${escenario(lec)}</div>
        <div class="curso-barra" id="cursoBarra">${barra(lec, cal)}</div>
        <div class="pestanas" role="tablist" id="pestanas">${pestanas(lec)}</div>
        <div class="panel" id="panel">${panel(lec, cal)}</div>
      </div>
      <aside class="temario" id="temario" aria-label="Contenido del curso">${temario(lec, cal, hoy)}</aside>
    </div>
    <div class="acciones-fijas" id="accionesFijas">${acciones(lec)}</div>
  </div>`;
};

export const montar = (nodo) => {
  raiz = nodo;
  finAvisado = false;
  const lado = $('#temario', raiz);
  lado.scrollTop = scrollTemario;
  // La clase abierta, a la vista dentro del temario (sin mover la página).
  const activa = $('.lec.activa', lado);
  if (activa && lado.scrollHeight > lado.clientHeight + 4) {
    const r = activa.getBoundingClientRect();
    const c = lado.getBoundingClientRect();
    if (r.top < c.top + 64 || r.bottom > c.bottom - 8) lado.scrollTop += r.top - c.top - 130;
  }

  // La miniatura grande no existe en todos los vídeos: se cambia por la normal.
  const img = $('.poster-img', raiz);
  if (img) {
    const revisar = () => {
      if (img.naturalWidth <= 120 && img.dataset.alt) {
        img.src = img.dataset.alt;
        delete img.dataset.alt;
      }
    };
    img.complete ? revisar() : img.addEventListener('load', revisar);
    img.addEventListener('error', revisar);
  }

  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-accion]');
    if (!b || b.tagName === 'INPUT') return;
    const { accion } = b.dataset;
    if (accion === 'reproducir') reproducir();
    else if (accion === 'tab') irTab(b.dataset.tab);
    else if (accion === 'hecha') alCompletar(b.dataset.id, !hecha(b.dataset.id));
    else if (accion === 'seccion') {
      const n = Number(b.dataset.n);
      abiertas.has(n) ? abiertas.delete(n) : abiertas.add(n);
      repintarEstado();
    } else if (accion === 'paso') {
      const completa = fijarPaso(lec.id, b.dataset.paso, !pasoHecho(lec.id, b.dataset.paso));
      if (completa) aviso('Jornada completada');
      repintarEstado();
      repintarPanel();
    } else if (accion === 'seguir-viendo') {
      $('.fin-capa', raiz)?.remove();
      reproductor?.playVideo?.();
    } else if (accion === 'externo') {
      if (!pasoHecho(lec.id, 'video')) {
        fijarPaso(lec.id, 'video', true);
        repintarEstado();
      }
    } else if (accion === 'nota-guardar') {
      const campo = $('#notaTxt', raiz);
      const texto = campo.value.trim();
      if (!texto) return campo.focus();
      const t = reproductor?.getCurrentTime?.();
      (E.notas[lec.id] ||= []).push({
        id: Date.now().toString(36),
        t: typeof t === 'number' && t > 0 ? Math.floor(t) : null,
        texto,
        creada: new Date().toISOString(),
      });
      guardar();
      repintarPanel();
      aviso('Nota guardada');
    } else if (accion === 'nota-borrar') {
      E.notas[lec.id] = (E.notas[lec.id] || []).filter((n) => n.id !== b.dataset.nid);
      guardar();
      repintarPanel();
    } else if (accion === 'nota-ir') irA(Number(b.dataset.t));
  });

  raiz.addEventListener('change', (e) => {
    const c = e.target;
    if (c.dataset.accion === 'hecha') alCompletar(c.dataset.id, c.checked);
    else if (c.dataset.accion === 'paso') {
      const completa = fijarPaso(lec.id, c.dataset.paso, c.checked);
      if (completa) aviso('Jornada completada');
      repintarEstado();
    } else if ('seguridad' in c.dataset) {
      (E.rubrica[`s${lec.semana}`] ||= {}).seguridad = c.checked;
      guardar();
    }
  });

  const marcarGuardado = retardo(() => {
    const g = $('#guardado', raiz);
    if (g) g.textContent = 'Guardado';
  }, 600);

  raiz.addEventListener('input', (e) => {
    const c = e.target;
    if (c.dataset.campo === 'respuesta') {
      E.respuestas[lec.id] = c.value;
    } else if (c.dataset.entrega) {
      (E.entregas[`s${lec.semana}`] ||= {})[c.dataset.entrega] = c.value;
    } else if (c.dataset.obs) {
      E.observaciones[c.dataset.obs] = c.value;
    } else if (c.dataset.criterio) {
      (E.rubrica[`s${lec.semana}`] ||= {})[c.dataset.criterio] = Number(c.value);
      c.classList.remove('sin-valor');
      $(`#val-${c.dataset.criterio}`, raiz).textContent = decimal(Number(c.value));
      $('#notaTotal', raiz).innerHTML = notaHTML(lec.semana);
      guardar();
      return;
    } else return;
    const g = $('#guardado', raiz);
    if (g) g.textContent = 'Guardando…';
    guardarSuave();
    marcarGuardado();
  });
};

export const desmontar = () => {
  if (raiz) scrollTemario = $('#temario', raiz)?.scrollTop || 0;
  guardar();
  pararVideo();
  raiz = null;
};
