// Guía: la portada del plan. Cómo estudiar, recorrido, evaluación, fuentes y seguridad.
import { CURSO, RUBRICA, FUENTES } from '../datos.js';
import { calendario } from '../estado.js';
import { esc } from '../util.js';
import { ico } from '../ui.js';
import { seguridad, recorrido, montarComunes, pie } from './inicio.js';

export const pintar = () => {
  const cal = calendario();
  return `<div class="pagina guia">
    <header class="portada">
      <p class="sobre">Itinerario personalizado / ${esc(CURSO.alumna)}</p>
      <h1>${esc(CURSO.titulo)} <i>(${esc(CURSO.subtitulo)})</i></h1>
      <p class="portada-fase">${esc(CURSO.fase)}</p>
      <div class="banda">
        <a href="#/calendario"><b>8</b> semanas</a>
        <a href="#/calendario"><b>40</b> jornadas</a>
        <a href="#/progreso"><b>80</b> horas previstas</a>
        <a href="#fuentes"><b>0 €</b></a>
      </div>
      <p class="grande"><b>Objetivo:</b> ${esc(CURSO.objetivo.charAt(0).toLowerCase() + CURSO.objetivo.slice(1))} ${esc(CURSO.limite)}</p>
    </header>

    <section class="bloque">
      <div class="bloque-cab"><div><p class="sobre">Cómo estudiar</p><h2>Dos horas al día, de lunes a viernes</h2></div></div>
      <ol class="como">
        ${CURSO.comoEstudiar.map((t) => `<li>${esc(t)}</li>`).join('')}
      </ol>
      <p class="apagado">${esc(CURSO.avisoFuentes)}</p>
    </section>

    ${recorrido(cal)}

    <section class="bloque">
      <div class="bloque-cab"><div><p class="sobre">Cierre / Fase 1</p><h2>Evaluación final</h2></div></div>
      <p>${esc(CURSO.evaluacionFinal)}</p>
      <div class="rubrica-pesos">
        <b>Rúbrica</b>
        ${RUBRICA.map((c) => `<span>${c.nombre} <i>${c.peso} %</i></span>`).join('')}
      </div>
      <p class="apagado">${esc(CURSO.notaRubrica)}</p>
      <div class="fila-botones"><a class="btn secundario" href="#/progreso">Ver mi progreso ${ico('flecha')}</a></div>
    </section>

    <section class="bloque" id="fuentes">
      <div class="bloque-cab"><div><p class="sobre">Fuentes principales</p><h2>De dónde sale el material</h2></div></div>
      <ul class="fuentes">
        ${FUENTES.map((f) => `<li><a href="${f.url}" target="_blank" rel="noopener">${esc(f.nombre)} ${ico('ext')}</a></li>`).join('')}
      </ul>
    </section>

    ${seguridad()}
    ${pie()}
  </div>`;
};

export const montar = (raiz) => montarComunes(raiz);
