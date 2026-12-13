// «Tu cuenta» en Progreso: quién ha entrado, si el avance está guardado en la nube, y las
// ventanas para cambiar la contraseña y cerrar la sesión.
import * as nube from './nube.js';
import { $, esc } from './util.js';
import { ico, aviso, modal } from './ui.js';
import { textoError } from './vistas/acceso.js';

const hace = (iso) => {
  if (!iso) return '';
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'hace un momento';
  if (min < 60) return `hace ${min} min`;
  if (min < 24 * 60) return `hace ${Math.floor(min / 60)} h`;
  return `el ${new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}`;
};

// ---------- Bloque de «Progreso» ----------
export const bloque = () => {
  const s = nube.estado();
  if (!s.sesion) {
    return `<section class="bloque" id="cuenta">
      <div class="bloque-cab"><div>
        <p class="sobre">Tu cuenta</p>
        <h2>No has entrado</h2>
        <p class="apagado">${
          s.disponible
            ? 'Ahora mismo el avance solo está en este dispositivo. Entra con tu usuario para guardarlo en tu cuenta y verlo igual en el móvil y en el ordenador; lo que lleves hecho aquí se conserva.'
            : 'Este navegador no permite entrar: el avance se guarda solo en este dispositivo. Usa «Guardar una copia» para llevarlo a otro.'
        }</p>
      </div></div>
      ${s.disponible ? `<div class="fila-botones"><button class="btn primario" data-cuenta="entrar">${ico('flecha')} Entrar</button></div>` : ''}
    </section>`;
  }
  const [clase, texto] = s.fallo
    ? ['fallo', 'Sin conexión con la nube. Tus cambios están guardados aquí y se subirán solos.']
    : s.pendiente || s.ocupada
      ? ['pendiente', 'Subiendo los últimos cambios…']
      : ['ok', `Avance guardado en tu cuenta ${hace(s.ultima)}`];
  return `<section class="bloque" id="cuenta">
    <div class="bloque-cab"><div>
      <p class="sobre">Tu cuenta</p>
      <h2>${esc(s.usuario.nombre)}</h2>
      <p class="apagado">Usuario <b>${esc(s.usuario.usuario)}</b>${s.admin ? ' · administración' : ''}</p>
      <p class="sincro-estado ${clase}" role="status"><i></i>${texto}</p>
    </div></div>
    <div class="fila-botones">
      ${s.admin ? `<a class="btn primario" href="#/admin">${ico('ajustes')} Panel de administración</a>` : ''}
      <button class="btn secundario" data-cuenta="ahora">${ico('sincro')} Sincronizar ahora</button>
      <button class="btn secundario" data-cuenta="clave">Cambiar contraseña</button>
      <button class="btn secundario" data-cuenta="salir">Cerrar sesión</button>
    </div>
  </section>`;
};

// El estado cambia solo (sube, baja, falla): el bloque se repinta sin tocar el resto de la página.
nube.alCambiar(() => {
  const el = $('#cuenta');
  if (el) el.outerHTML = bloque();
});

// ---------- Ventanas ----------
const abrirClave = () => {
  const s = nube.estado();
  modal(
    'Cambiar contraseña',
    `<form id="fCambio" class="acceso-form" novalidate>
        <input type="text" name="username" autocomplete="username" value="${esc(s.usuario.usuario)}" readonly hidden>
        <label class="campo"><span>Contraseña actual</span>
          <input type="password" id="fActual" autocomplete="current-password" required></label>
        <label class="campo"><span>Contraseña nueva</span>
          <input type="password" id="fNueva1" autocomplete="new-password" minlength="${nube.MIN_CLAVE}" required>
          <small>Al menos ${nube.MIN_CLAVE} caracteres.</small></label>
        <label class="campo"><span>Repítela</span>
          <input type="password" id="fNueva2" autocomplete="new-password" required></label>
        <p class="error" id="fError" role="alert" hidden></p>
        <p class="apagado">Se cerrará la sesión en tus otros dispositivos: tendrás que entrar en ellos con la nueva.</p>
        <div class="modal-pie"><button class="btn primario" type="submit">Guardar la contraseña</button></div>
      </form>`,
    (nodo, cerrar) => {
      const form = $('#fCambio', nodo);
      const error = $('#fError', nodo);
      const boton = $('button[type="submit"]', form);
      const fallar = (texto) => {
        error.textContent = texto;
        error.hidden = false;
        boton.disabled = false;
      };
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        error.hidden = true;
        const [actual, a, b] = ['#fActual', '#fNueva1', '#fNueva2'].map((id) => $(id, form).value);
        if (a.length < nube.MIN_CLAVE) return fallar(textoError({ message: 'corta' }));
        if (a !== b) return fallar(textoError({ message: 'distintas' }));
        boton.disabled = true;
        try {
          await nube.cambiarClave(actual, a);
          cerrar();
          aviso('Contraseña cambiada');
        } catch (fallo) {
          if (fallo.message === 'sesion') cerrar();
          else fallar(fallo.message === 'credenciales' ? 'La contraseña actual no es correcta.' : textoError(fallo));
        }
      });
      $('#fActual', form).focus();
    },
  );
};

const abrirSalir = () => {
  modal(
    'Cerrar sesión',
    `<p>Se cerrará la sesión en este dispositivo y tu avance dejará de verse aquí. Sigue guardado en tu cuenta: al volver a entrar lo tendrás todo.</p>
      <p class="error" id="fError" role="alert" hidden></p>
      <div class="modal-pie apilado">
        <button class="btn primario" data-salir>Cerrar sesión</button>
        <button class="btn peligro" data-forzar hidden>${ico('alerta')} Cerrar sesión y perder esos cambios</button>
      </div>`,
    (nodo, cerrar) => {
      const error = $('#fError', nodo);
      nodo.addEventListener('click', async (e) => {
        const forzar = !!e.target.closest('[data-forzar]');
        const boton = e.target.closest('[data-salir], [data-forzar]');
        if (!boton) return;
        boton.disabled = true;
        try {
          await nube.salir({ forzar });
          cerrar();
        } catch {
          // Hay cambios que no han llegado a la nube: se avisa antes de perderlos.
          error.textContent = 'Hay cambios que todavía no se han subido y ahora no hay conexión con la nube. Espera a tenerla o, si cierras la sesión ya, esos cambios se pierden.';
          error.hidden = false;
          boton.disabled = false;
          $('[data-forzar]', nodo).hidden = false;
        }
      });
    },
  );
};

// ---------- Botones del bloque ----------
export const montar = (raiz) => {
  raiz.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-cuenta]');
    if (!b) return;
    const accion = b.dataset.cuenta;
    if (accion === 'entrar') {
      nube.pedirEntrada();
      location.hash = '#/entrar';
    } else if (accion === 'clave') abrirClave();
    else if (accion === 'salir') abrirSalir();
    else if (accion === 'ahora') {
      b.disabled = true;
      await nube.sincronizar();
      aviso(nube.estado().fallo ? 'No se ha podido conectar con la nube' : 'Todo guardado en tu cuenta');
    }
  });
};
