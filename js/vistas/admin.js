// Panel de administración: quién puede entrar y cuánto lleva cada persona.
// Se ven fechas y notas; lo que cada una escribe (respuestas, notas, balance) no llega aquí.
import { SEMANAS, LECCIONES, RUBRICA, NOTA_MINIMA } from '../datos.js';
import * as nube from '../nube.js';
import { $, esc, dos, decimal, plural } from '../util.js';
import { ico, aviso, modal } from '../ui.js';
import { pie } from './inicio.js';

let usuarios = null; // null = cargando
let fallo = null;
let nodo = null;

const ROL = { alumna: 'Alumna', admin: 'Administración' };
const ESTADO = {
  activa: ['est-hecha', 'Activa'],
  pendiente: ['est-hoy', 'Aún no ha elegido contraseña'],
  caducada: ['est-atrasada', 'Enlace de alta caducado'],
};
const ERRORES = {
  existe: 'Ya hay alguien con ese usuario.',
  datos: 'Revisa el usuario: de 3 a 30 letras minúsculas, números, puntos o guiones, sin espacios.',
  lleno: 'Se ha llegado al máximo de usuarios.',
  propio: 'No puedes eliminar tu propio usuario.',
  red: 'No se ha podido conectar con la nube. Inténtalo de nuevo.',
};
const textoError = (e) => ERRORES[e.message] || ERRORES.red;

const fecha = (iso) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const fechaHora = (iso) => new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const hace = (iso) => {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'hace un momento';
  if (min < 60) return `hace ${min} min`;
  if (min < 24 * 60) return `hace ${Math.floor(min / 60)} h`;
  return `el ${fecha(iso)}`;
};

// Las mismas cuentas que «Progreso», pero sobre el resumen de otra persona.
const cuentas = (r) => {
  const hechas = r?.hechas || {};
  const semanas = SEMANAS.map((s) => {
    const rub = r?.rubrica?.[`s${s.n}`];
    const nota = rub && RUBRICA.every((c) => typeof rub[c.id] === 'number') ? RUBRICA.reduce((t, c) => t + (rub[c.id] * c.peso) / 100, 0) : null;
    return { s, hechas: s.lecciones.filter((l) => hechas[l.id]).length, entrega: hechas[`s${s.n}d5`] || null, nota, rub };
  });
  const total = LECCIONES.filter((l) => hechas[l.id]).length;
  const notas = semanas.map((x) => x.nota).filter((x) => x !== null);
  return {
    hechas,
    total,
    semanas,
    entregas: semanas.filter((x) => x.entrega).length,
    notaMedia: notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : null,
    evaluadas: notas.length,
  };
};

const tarjeta = (u) => {
  const c = cuentas(u.resumen);
  const [clase, estado] = ESTADO[u.estado];
  const propio = u.id === nube.estado().usuario?.id;
  const teja = (detalle, numero, sobre, titulo, pct) => `<button class="teja" data-admin="detalle" data-detalle="${detalle}" data-id="${u.id}">
      <span class="teja-n">${numero}<small> / ${sobre}</small></span>
      <span class="teja-t">${titulo}</span>
      <span class="barra"><i style="width:${pct}%"></i></span>
    </button>`;
  const actividad = [
    u.actualizado ? `Último cambio ${hace(u.actualizado)}` : 'Sin avance guardado todavía',
    u.resumen?.inicio ? `empieza el ${fecha(`${u.resumen.inicio}T12:00:00`)}` : '',
    u.estado === 'activa' ? plural(u.sesiones, 'dispositivo con la sesión abierta', 'dispositivos con la sesión abierta') : '',
  ].filter(Boolean);
  return `<article class="usuario" data-usuario="${u.id}">
    <header class="usuario-cab">
      <div>
        <h2>${esc(u.nombre)}${propio ? ' <small>(tú)</small>' : ''}</h2>
        <p class="apagado">Usuario <b>${esc(u.usuario)}</b> · ${ROL[u.rol] || esc(u.rol)}</p>
      </div>
      <span class="estado ${clase}">${u.estado === 'activa' ? ico('check') : ''}${estado}</span>
    </header>
    <div class="tejas">
      ${teja('jornadas', c.total, LECCIONES.length, 'Jornadas completadas', (c.total / LECCIONES.length) * 100)}
      ${teja('jornadas', c.total * 2, '80 h', 'Horas de estudio', (c.total / LECCIONES.length) * 100)}
      ${teja('entregas', c.entregas, '8', 'Entregas de los viernes', (c.entregas / 8) * 100)}
      ${teja('notas', c.notaMedia === null ? '—' : decimal(c.notaMedia), '10', c.evaluadas ? `Nota media (${plural(c.evaluadas, 'módulo', 'módulos')})` : 'Nota media', c.notaMedia === null ? 0 : c.notaMedia * 10)}
    </div>
    <p class="apagado">${actividad.join(' · ')}</p>
    <div class="fila-botones">
      <button class="btn secundario" data-admin="alta" data-id="${u.id}">${ico('copiar')} ${u.estado === 'activa' ? 'Enlace para cambiar la contraseña' : 'Enlace de alta'}</button>
      ${propio ? '' : `<button class="btn peligro" data-admin="eliminar" data-id="${u.id}">${ico('papelera')} Eliminar</button>`}
    </div>
  </article>`;
};

const lista = () => {
  if (fallo) {
    return `<div class="vacio"><p>${esc(fallo)}</p><button class="btn secundario" data-admin="recargar">${ico('sincro')} Volver a intentar</button></div>`;
  }
  if (!usuarios) return '<p class="apagado">Cargando…</p>';
  return usuarios.map(tarjeta).join('');
};

const repintar = () => {
  const el = nodo && $('#adminLista', nodo);
  if (el) el.innerHTML = lista();
};

const cargar = async () => {
  fallo = null;
  try {
    usuarios = await nube.admin.listar();
  } catch (e) {
    if (e.message === 'sesion') return; // la sesión ha caducado: «app.js» lleva a la entrada
    fallo = e.message === 'permiso' ? 'Tu usuario ya no tiene permiso de administración.' : ERRORES.red;
  }
  repintar();
};

// ---------- Detalle de cada cifra ----------
const detalle = (u, cual) => {
  const c = cuentas(u.resumen);
  if (cual === 'jornadas') {
    return [
      `Jornadas de ${u.nombre}`,
      `<p class="apagado">${c.total} de ${LECCIONES.length} jornadas completadas · ${c.total * 2} de 80 horas.</p>
      ${c.semanas
        .map(
          (x) => `<h3 class="det-tit">Semana ${dos(x.s.n)} · ${esc(x.s.titulo)} <small>${x.hechas} de 5</small></h3>
          <ul class="det-lista">${x.s.lecciones
            .map((l) => `<li class="${c.hechas[l.id] ? 'ok' : ''}"><span>${l.n}. ${esc(l.titulo)}</span><small>${c.hechas[l.id] ? `Hecha el ${fechaHora(c.hechas[l.id])}` : 'Pendiente'}</small></li>`)
            .join('')}</ul>`,
        )
        .join('')}`,
    ];
  }
  if (cual === 'entregas') {
    return [
      `Entregas de ${u.nombre}`,
      `<p class="apagado">${c.entregas} de 8 entregas de los viernes hechas.</p>
      <ul class="det-lista">${c.semanas
        .map((x) => `<li class="${x.entrega ? 'ok' : ''}"><span>Semana ${dos(x.s.n)} · ${esc(x.s.titulo)}</span><small>${x.entrega ? `Entregada el ${fechaHora(x.entrega)}` : 'Pendiente'}</small></li>`)
        .join('')}</ul>`,
    ];
  }
  return [
    `Notas de ${u.nombre}`,
    `<p class="apagado">Autoevaluación de cada módulo con la rúbrica. Para pasar de fase hace falta al menos ${NOTA_MINIMA} en todos${
      c.notaMedia === null ? '.' : c.evaluadas === 1 ? `; el único módulo evaluado tiene un ${decimal(c.notaMedia)}.` : `; la media de los ${c.evaluadas} módulos evaluados es ${decimal(c.notaMedia)}.`
    }</p>
    <ul class="det-lista">${c.semanas
      .map(
        (x) => `<li class="${x.nota !== null && x.nota >= NOTA_MINIMA ? 'ok' : ''}">
          <span>Semana ${dos(x.s.n)} · ${esc(x.s.titulo)}${
            x.nota === null ? '' : `<small>${RUBRICA.map((r) => `${r.nombre} ${decimal(x.rub[r.id])}`).join(' · ')}${x.rub.seguridad ? ' · errores de seguridad corregidos' : ''}</small>`
          }</span>
          <small>${x.nota === null ? 'Sin autoevaluar' : `<b>${decimal(x.nota)}</b> / 10`}</small></li>`,
      )
      .join('')}</ul>`,
  ];
};

// ---------- Ventanas ----------
const abrirEnlace = (u, token, recien) => {
  const enlace = nube.enlaceAlta(token);
  modal(
    recien ? 'Usuario creado' : 'Enlace para elegir contraseña',
    `<p>Envía este enlace a <b>${esc(u.nombre)}</b>. Al abrirlo elige su contraseña y entra con el usuario <b>${esc(u.usuario)}</b>.</p>
      <textarea class="enlace-caja" readonly rows="3" aria-label="Enlace de alta">${esc(enlace)}</textarea>
      <div class="modal-pie">
        <button class="btn secundario" data-copiar>${ico('copiar')} Copiar el enlace</button>
        ${navigator.share ? `<button class="btn primario" data-enviar>${ico('subir')} Enviar</button>` : ''}
      </div>
      <p class="apagado">Vale 7 días y un solo uso, y solo se muestra ahora: si se pierde, genera otro. Quien lo abra decide la contraseña, así que envíaselo solo a esa persona.</p>`,
    (ventana) => {
      ventana.addEventListener('click', async (e) => {
        if (e.target.closest('[data-copiar]')) {
          try {
            await navigator.clipboard.writeText(enlace);
            aviso('Enlace copiado');
          } catch {
            $('.enlace-caja', ventana).select();
            aviso('Selecciónalo y cópialo a mano');
          }
        } else if (e.target.closest('[data-enviar]')) {
          navigator.share({ title: 'Aprende Samara', text: `Enlace para elegir tu contraseña de Aprende Samara (usuario: ${u.usuario})`, url: enlace }).catch(() => {});
        }
      });
    },
  );
};

// Pide confirmación en una ventana propia; si la acción falla, el motivo se ve ahí mismo.
const confirmar = (titulo, texto, etiqueta, hacer, peligro = false) => {
  modal(
    titulo,
    `<p>${texto}</p>
      <p class="error" id="fError" role="alert" hidden></p>
      <div class="modal-pie">
        <button class="btn secundario" data-cerrar>Cancelar</button>
        <button class="btn ${peligro ? 'peligro' : 'primario'}" data-ok>${etiqueta}</button>
      </div>`,
    (ventana, cerrar) => {
      const boton = $('[data-ok]', ventana);
      boton.addEventListener('click', async () => {
        boton.disabled = true;
        try {
          await hacer(cerrar);
        } catch (fallo) {
          if (fallo.message === 'sesion') return cerrar();
          const error = $('#fError', ventana);
          error.textContent = textoError(fallo);
          error.hidden = false;
          boton.disabled = false;
        }
      });
    },
  );
};

// «María José Pérez» → «maria.jose»: propuesta de usuario a partir del nombre.
const proponer = (nombre) =>
  nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join('.')
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 30);

const abrirNuevo = () => {
  modal(
    'Nuevo usuario',
    `<form id="fNuevo" class="acceso-form" novalidate>
        <label class="campo"><span>Nombre</span>
          <input type="text" id="fNombre" autocomplete="off" maxlength="60" required></label>
        <label class="campo"><span>Usuario</span>
          <input type="text" id="fUsuario" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="30" required>
          <small>Con él entrará. Minúsculas, números, puntos o guiones.</small></label>
        <label class="campo"><span>Tipo</span>
          <select id="fRol">
            <option value="alumna">Alumna: sigue el curso</option>
            <option value="admin">Administración: además ve este panel</option>
          </select></label>
        <p class="error" id="fError" role="alert" hidden></p>
        <div class="modal-pie"><button class="btn primario" type="submit">Crear y obtener el enlace</button></div>
      </form>`,
    (ventana, cerrar) => {
      const form = $('#fNuevo', ventana);
      const error = $('#fError', ventana);
      const boton = $('button[type="submit"]', form);
      const [nombre, usuario] = [$('#fNombre', form), $('#fUsuario', form)];
      let tocado = false;
      usuario.addEventListener('input', () => (tocado = true));
      nombre.addEventListener('input', () => !tocado && (usuario.value = proponer(nombre.value)));
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        error.hidden = true;
        if (!nombre.value.trim()) {
          error.textContent = 'Escribe el nombre.';
          error.hidden = false;
          return;
        }
        boton.disabled = true;
        try {
          const r = await nube.admin.crear({ nombre: nombre.value, usuario: usuario.value, rol: $('#fRol', form).value });
          cerrar();
          abrirEnlace(r.usuario, r.alta, true);
          cargar();
        } catch (fallo) {
          if (fallo.message === 'sesion') return cerrar();
          error.textContent = textoError(fallo);
          error.hidden = false;
          boton.disabled = false;
        }
      });
      nombre.focus();
    },
  );
};

// ---------- Vista ----------
export const pintar = () => {
  if (!nube.estado().admin) {
    location.replace(`${location.pathname}${location.search}#/`);
    return null;
  }
  return `<div class="pagina admin">
    <header class="pag-cab">
      <div>
        <p class="sobre">Administración</p>
        <h1>Usuarios</h1>
        <p class="apagado">Quién puede entrar y cuánto lleva cada persona. Pulsa una cifra para ver el detalle. Lo que escriben (respuestas, notas y balance) no se muestra aquí.</p>
      </div>
      <div class="fila-botones">
        <button class="btn primario" data-admin="nuevo">${ico('mas')} Nuevo usuario</button>
        <button class="btn secundario" data-admin="recargar">${ico('sincro')} Actualizar</button>
      </div>
    </header>
    <div id="adminLista" class="usuarios">${lista()}</div>
    ${pie()}
  </div>`;
};

export const montar = (raiz) => {
  nodo = raiz;
  cargar();
  raiz.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-admin]');
    if (!b) return;
    const accion = b.dataset.admin;
    const u = usuarios?.find((x) => x.id === Number(b.dataset.id));
    if (accion === 'nuevo') abrirNuevo();
    else if (accion === 'recargar') {
      usuarios = null;
      repintar();
      await cargar();
    } else if (accion === 'detalle' && u) {
      const [titulo, html] = detalle(u, b.dataset.detalle);
      modal(titulo, html);
    } else if (accion === 'alta' && u) {
      const generar = async () => {
        const r = await nube.admin.nuevaAlta(u.id);
        abrirEnlace(u, r.alta, false);
        cargar();
      };
      if (u.estado === 'activa') {
        confirmar('Cambiar la contraseña', `Se generará un enlace para que <b>${esc(u.nombre)}</b> elija una contraseña nueva. La actual seguirá valiendo hasta que lo use.`, 'Generar el enlace', generar);
      } else if (u.altaPendiente) {
        confirmar('Enlace de alta', `<b>${esc(u.nombre)}</b> ya tiene un enlace de alta sin usar. Al generar otro, el anterior deja de valer.`, 'Generar otro enlace', generar);
      } else {
        b.disabled = true;
        try {
          await generar();
        } catch (fallo) {
          if (fallo.message !== 'sesion') aviso(textoError(fallo));
        }
        b.disabled = false;
      }
    } else if (accion === 'eliminar' && u) {
      confirmar(
        'Eliminar usuario',
        `Se eliminará el usuario <b>${esc(u.usuario)}</b> (${esc(u.nombre)}) y todo su avance guardado en la nube. No se puede deshacer.`,
        `${ico('papelera')} Eliminar`,
        async (cerrar) => {
          await nube.admin.eliminar(u.id);
          cerrar();
          aviso('Usuario eliminado');
          await cargar();
        },
        true,
      );
    }
  });
};

export const desmontar = () => {
  nodo = null;
};
