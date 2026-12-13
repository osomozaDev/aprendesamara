// Pantallas de acceso: entrar con usuario y contraseña, y elegir la contraseña con un enlace de alta.
// Al entrar o salir, «app.js» recibe el aviso de la sesión y lleva a la pantalla que toca.
import { CURSO } from '../datos.js';
import * as nube from '../nube.js';
import { $, esc } from '../util.js';
import { ico } from '../ui.js';

const ERRORES = {
  credenciales: 'El usuario o la contraseña no son correctos.',
  red: 'No se ha podido conectar con la nube. A veces la operadora corta el acceso durante unas horas: vuelve a intentarlo más tarde o prueba con otra conexión.',
  corta: `La contraseña tiene que tener al menos ${nube.MIN_CLAVE} caracteres.`,
  distintas: 'Las dos contraseñas no coinciden.',
  alta: 'Este enlace ya no vale: se ha usado o ha caducado. Pide otro a quien administra el curso.',
};
export const textoError = (e) =>
  e.message === 'espera'
    ? `Demasiados intentos seguidos. Espera ${Math.max(1, Math.ceil((e.segundos || 60) / 60))} min y vuelve a probar.`
    : ERRORES[e.message] || ERRORES.red;

const marco = (html) => `<div class="pagina acceso"><div class="acceso-caja">
    <p class="sobre">${esc(CURSO.titulo)} / Fase 1</p>
    ${html}
  </div></div>`;

const sinSoporte = () =>
  marco(`<h1>Este navegador no permite entrar</h1>
    <p class="apagado">Abre la página con «https» en un navegador actualizado. Mientras tanto puedes seguir el curso: el avance se guardará solo en este dispositivo.</p>
    <a class="btn primario grande ancho" href="#/">Seguir sin entrar</a>`);

// ---------- Entrar ----------
export const entrar = {
  pintar: () => {
    if (!nube.disponible) return sinSoporte();
    return marco(`<h1>Entra para seguir tu formación</h1>
      <p class="apagado">Tu avance se guarda en tu cuenta: lo verás igual en el móvil y en el ordenador.</p>
      <form id="fEntrar" class="acceso-form" novalidate>
        <label class="campo"><span>Usuario</span>
          <input type="text" id="fUsuario" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required></label>
        <label class="campo"><span>Contraseña</span>
          <input type="password" id="fClave" name="password" autocomplete="current-password" required></label>
        <p class="error" id="fError" role="alert" hidden></p>
        <button class="btn primario grande ancho" type="submit">Entrar ${ico('flecha')}</button>
      </form>
      <p class="apagado">¿Aún no tienes contraseña o la has olvidado? Pide un enlace a quien administra el curso.</p>
      <button class="btn-enlace" type="button" data-omitir>Seguir sin entrar (el avance se queda solo en este dispositivo)</button>`);
  },
  montar: (raiz) => {
    const form = $('#fEntrar', raiz);
    if (!form) return;
    const error = $('#fError', raiz);
    const boton = $('button[type="submit"]', form);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      error.hidden = true;
      boton.disabled = true;
      boton.classList.add('cargando');
      try {
        await nube.entrar($('#fUsuario', form).value, $('#fClave', form).value);
      } catch (fallo) {
        error.textContent = textoError(fallo);
        error.hidden = false;
        boton.disabled = false;
        boton.classList.remove('cargando');
      }
    });
    $('[data-omitir]', raiz).addEventListener('click', () => {
      nube.omitir();
      location.hash = '#/';
    });
    $('#fUsuario', form).focus();
  },
};

// ---------- Elegir contraseña (enlace de alta) ----------
export const alta = {
  pintar: () => (nube.disponible ? marco('<h1>Comprobando el enlace…</h1><p class="apagado" id="altaEstado">Un momento.</p>') : sinSoporte()),
  montar: async (raiz, [token = '']) => {
    if (!nube.disponible) return;
    const caja = $('.acceso-caja', raiz);
    // Si el enlace no vale, no hay más que hacer; si es la conexión, el enlace sigue sirviendo.
    const fuera = (mensaje, conexion = false) => {
      caja.innerHTML = `<p class="sobre">${esc(CURSO.titulo)} / Fase 1</p>
        <h1>${conexion ? 'Sin conexión con la nube' : 'No se puede usar este enlace'}</h1>
        <p class="apagado">${mensaje}${conexion ? ' El enlace sigue valiendo: puedes volver a abrirlo más tarde.' : ''}</p>
        ${
          conexion
            ? '<button class="btn primario grande ancho" type="button" data-reintentar>Volver a intentar</button>'
            : '<a class="btn secundario grande ancho" href="#/entrar">Ir a la pantalla de entrada</a>'
        }`;
      $('[data-reintentar]', caja)?.addEventListener('click', () => location.reload());
    };
    if (!/^[a-f0-9]{64}$/.test(token)) return fuera(ERRORES.alta);
    let quien;
    try {
      quien = await nube.verAlta(token);
    } catch (e) {
      return fuera(textoError(e), e.message !== 'alta');
    }
    if (!caja.isConnected) return; // se ha cambiado de pantalla mientras se comprobaba
    caja.innerHTML = `<p class="sobre">${esc(CURSO.titulo)} / Fase 1</p>
      <h1>Hola, ${esc(quien.nombre)}</h1>
      <p class="apagado">Elige la contraseña con la que vas a entrar. Tu usuario es <b>${esc(quien.usuario)}</b>.</p>
      <form id="fAlta" class="acceso-form" novalidate>
        <input type="text" name="username" autocomplete="username" value="${esc(quien.usuario)}" readonly hidden>
        <label class="campo"><span>Contraseña nueva</span>
          <input type="password" id="fClave1" name="new-password" autocomplete="new-password" minlength="${nube.MIN_CLAVE}" required>
          <small>Al menos ${nube.MIN_CLAVE} caracteres.</small></label>
        <label class="campo"><span>Repítela</span>
          <input type="password" id="fClave2" autocomplete="new-password" required></label>
        <p class="error" id="fError" role="alert" hidden></p>
        <button class="btn primario grande ancho" type="submit">Guardar y entrar ${ico('flecha')}</button>
      </form>`;
    const form = $('#fAlta', caja);
    const error = $('#fError', caja);
    const boton = $('button[type="submit"]', form);
    const fallar = (texto) => {
      error.textContent = texto;
      error.hidden = false;
      boton.disabled = false;
      boton.classList.remove('cargando');
    };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      error.hidden = true;
      const [a, b] = [$('#fClave1', form).value, $('#fClave2', form).value];
      if (a.length < nube.MIN_CLAVE) return fallar(ERRORES.corta);
      if (a !== b) return fallar(ERRORES.distintas);
      boton.disabled = true;
      boton.classList.add('cargando');
      try {
        await nube.darDeAlta(token, quien.usuario, a);
      } catch (fallo) {
        if (fallo.message === 'alta') fuera(ERRORES.alta);
        else fallar(textoError(fallo));
      }
    });
    $('#fClave1', form).focus();
  },
};
