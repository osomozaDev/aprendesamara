// Interfaz de la sincronización entre dispositivos: el bloque de «Progreso» y sus ventanas
// para activarla, vincular otro dispositivo y dejar de sincronizar.
import * as nube from './nube.js';
import { $, esc } from './util.js';
import { ico, aviso, modal, refrescar, actualizarCabecera } from './ui.js';

const hace = (iso) => {
  if (!iso) return '';
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'hace un momento';
  if (min < 60) return `hace ${min} min`;
  if (min < 24 * 60) return `hace ${Math.floor(min / 60)} h`;
  return `el ${new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}`;
};

const ERRORES = {
  codigo: 'Ese código no es válido: son 20 letras y números.',
  'no-existe': 'No hay ningún avance guardado con ese código.',
  red: 'No se ha podido conectar con la nube. Inténtalo de nuevo.',
};

// ---------- Bloque de «Progreso» ----------
export const bloque = () => {
  const s = nube.estado();
  const cab = `<p class="sobre">Móvil y ordenador</p><h2>El mismo avance en todos tus dispositivos</h2>`;
  if (!s.disponible) {
    return `<section class="bloque" id="sincro"><div class="bloque-cab"><div>${cab}
      <p class="apagado">Este navegador no permite la sincronización. Para pasar el avance a otro dispositivo usa «Guardar una copia».</p></div></div></section>`;
  }
  if (!s.activa) {
    return `<section class="bloque" id="sincro">
      <div class="bloque-cab"><div>${cab}
        <p class="apagado">Actívalo para seguir en el ordenador lo que empezaste en el móvil. El avance se guarda cifrado en la nube y solo se puede leer con tu código.</p>
      </div></div>
      <div class="fila-botones">
        <button class="btn primario" data-sincro="activar">${ico('nube')} Activar la sincronización</button>
        <button class="btn secundario" data-sincro="codigo">Ya tengo un código</button>
      </div>
    </section>`;
  }
  const [clase, texto] = s.fallo
    ? ['fallo', 'Sin conexión con la nube. Tus cambios están guardados aquí y se subirán solos.']
    : s.pendiente || s.ocupada
      ? ['pendiente', 'Subiendo los últimos cambios…']
      : ['ok', `Sincronizado ${hace(s.ultima)}`];
  return `<section class="bloque" id="sincro">
    <div class="bloque-cab"><div>${cab}
      <p class="sincro-estado ${clase}" role="status"><i></i>${texto}</p>
    </div></div>
    <div class="fila-botones">
      <button class="btn primario" data-sincro="anadir">${ico('movil')} Añadir otro dispositivo</button>
      <button class="btn secundario" data-sincro="ahora">${ico('sincro')} Sincronizar ahora</button>
      <button class="btn secundario" data-sincro="dejar">Dejar de sincronizar</button>
    </div>
  </section>`;
};

// El estado cambia solo (sube, baja, falla): el bloque se repinta sin tocar el resto de la página.
nube.alCambiar(() => {
  const el = $('#sincro');
  if (el) el.outerHTML = bloque();
});

// ---------- Ventanas ----------
const abrirAnadir = () => {
  const s = nube.estado();
  modal(
    'Añadir otro dispositivo',
    `<p>En el otro dispositivo abre <b>Aprende Samara</b>, entra en <b>Progreso</b>, pulsa «Ya tengo un código» y escribe este:</p>
      <p class="codigo" aria-label="Código de sincronización">${esc(s.codigo)}</p>
      <p class="apagado">O envíate el enlace y ábrelo allí: se vincula solo.</p>
      <div class="modal-pie">
        <button class="btn secundario" data-copiar>${ico('copiar')} Copiar el enlace</button>
        ${navigator.share ? `<button class="btn primario" data-enviar>${ico('subir')} Enviar el enlace</button>` : ''}
      </div>
      <p class="apagado">Quien tenga el código puede ver y cambiar tu avance: no lo compartas con nadie más.</p>`,
    (nodo) => {
      nodo.addEventListener('click', async (e) => {
        if (e.target.closest('[data-copiar]')) {
          try {
            await navigator.clipboard.writeText(nube.enlace());
            aviso('Enlace copiado');
          } catch {
            aviso('No se ha podido copiar: escribe el código a mano');
          }
        } else if (e.target.closest('[data-enviar]')) {
          navigator.share({ title: 'Aprende Samara', text: 'Mi enlace para sincronizar Aprende Samara', url: nube.enlace() }).catch(() => {});
        }
      });
    },
  );
};

// Pide el código (o lo trae ya escrito desde un enlace) y vincula este dispositivo.
export const abrirCodigo = (inicial = '') => {
  const s = nube.estado();
  modal(
    'Vincular este dispositivo',
    `<label class="campo"><span>Código de sincronización</span>
        <input type="text" id="fCodigo" class="entrada-codigo" autocomplete="off" autocapitalize="characters" spellcheck="false"
          placeholder="XXXXX-XXXXX-XXXXX-XXXXX" value="${esc(inicial)}"></label>
      <p class="apagado">${
        s.activa
          ? 'Este dispositivo ya sincroniza con otro código: al vincular pasará a usar este.'
          : 'Lo tienes en el dispositivo que ya sincroniza: Progreso → Añadir otro dispositivo.'
      } Lo que hayas hecho aquí se conserva y se junta con lo demás.</p>
      <p class="error" id="fError" role="alert" hidden></p>
      <div class="modal-pie"><button class="btn primario" data-vincular>${ico('nube')} Vincular este dispositivo</button></div>`,
    (nodo, cerrar) => {
      const boton = $('[data-vincular]', nodo);
      const error = $('#fError', nodo);
      const vincular = async () => {
        error.hidden = true;
        boton.disabled = true;
        try {
          await nube.vincular($('#fCodigo', nodo).value);
          cerrar();
          actualizarCabecera();
          aviso('Dispositivo vinculado: ya ves el mismo avance');
          refrescar();
        } catch (e) {
          error.textContent = ERRORES[e.message] || ERRORES.red;
          error.hidden = false;
          boton.disabled = false;
        }
      };
      boton.addEventListener('click', vincular);
      $('#fCodigo', nodo).addEventListener('keydown', (e) => e.key === 'Enter' && vincular());
      if (!inicial) $('#fCodigo', nodo).focus();
    },
  );
};

const abrirDejar = () => {
  modal(
    'Dejar de sincronizar',
    `<p>Este dispositivo dejará de subir y recibir cambios. El avance que hay aquí no se borra.</p>
      <div class="modal-pie apilado">
        <button class="btn secundario" data-dejar>Dejar de sincronizar aquí</button>
        <button class="btn peligro" data-borrar>${ico('papelera')} Dejar de sincronizar y borrar la copia de la nube</button>
      </div>
      <p class="apagado">Si borras la copia de la nube, los demás dispositivos también dejan de sincronizar; cada uno conserva lo que tiene.</p>`,
    (nodo, cerrar) => {
      nodo.addEventListener('click', async (e) => {
        const borrar = !!e.target.closest('[data-borrar]');
        if (!borrar && !e.target.closest('[data-dejar]')) return;
        try {
          await nube.desvincular({ borrarNube: borrar });
          cerrar();
          aviso(borrar ? 'Copia de la nube borrada' : 'Este dispositivo ya no sincroniza');
        } catch {
          aviso('No se ha podido borrar la copia de la nube. Inténtalo de nuevo.');
        }
      });
    },
  );
};

// ---------- Botones del bloque ----------
export const montar = (raiz) => {
  raiz.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-sincro]');
    if (!b) return;
    const accion = b.dataset.sincro;
    if (accion === 'activar') {
      b.disabled = true;
      const s = await nube.activar();
      if (s.fallo) aviso('No se ha podido conectar con la nube. Se volverá a intentar sola.');
      else abrirAnadir();
    } else if (accion === 'codigo') abrirCodigo();
    else if (accion === 'anadir') abrirAnadir();
    else if (accion === 'dejar') abrirDejar();
    else if (accion === 'ahora') {
      b.disabled = true;
      await nube.sincronizar();
      aviso(nube.estado().fallo ? 'No se ha podido conectar con la nube' : 'Todo sincronizado');
    }
  });
};
