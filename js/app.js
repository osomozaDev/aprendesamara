// Arranque y enrutador (rutas con #: funciona tal cual en GitHub Pages).
import { asegurarInicio, guardar, recargar } from './estado.js';
import { $, $$ } from './util.js';
import { actualizarCabecera, alRefrescar, aviso } from './ui.js';
import * as nube from './nube.js';
import * as inicio from './vistas/inicio.js';
import * as calendario from './vistas/calendario.js';
import * as curso from './vistas/curso.js';
import * as progreso from './vistas/progreso.js';
import * as guia from './vistas/guia.js';
import * as admin from './vistas/admin.js';
import { entrar, alta } from './vistas/acceso.js';

const RUTAS = { inicio, calendario, curso, progreso, guia, admin, entrar, alta };
const ACCESO = ['entrar', 'alta']; // pantallas que se ven sin haber entrado
const raiz = $('#vista');
let actual = null;
let rutaPintada = null;

const leerRuta = () => {
  const [nombre = '', ...params] = location.hash.replace(/^#\/?/, '').split('/');
  return { nombre: RUTAS[nombre] ? nombre : 'inicio', params };
};
const ir = (hash) => location.replace(`${location.pathname}${location.search}${hash}`);
// Quien administra entra directamente a su panel.
const portada = () => (nube.estado().admin ? '#/admin' : '#/');

const pintar = () => {
  const { nombre, params } = leerRuta();
  const s = nube.estado();
  // Sin sesión se pide entrar (salvo que se haya elegido seguir sin cuenta); con ella, la
  // pantalla de entrada ya no tiene sentido.
  if (!ACCESO.includes(nombre) && s.disponible && !s.sesion && !s.omitida) return ir('#/entrar');
  if (nombre === 'entrar' && s.sesion) return ir(portada());
  const vista = RUTAS[nombre];
  actual?.desmontar?.();
  actual = null;
  const html = vista.pintar(params);
  if (html === null) return; // la vista ha redirigido
  document.body.dataset.vista = nombre;
  document.body.classList.toggle('sin-nav', ACCESO.includes(nombre));
  $$('[data-solo-admin]').forEach((a) => (a.hidden = !s.admin));
  raiz.innerHTML = html;
  vista.montar?.(raiz.firstElementChild, params);
  actual = vista;
  actualizarCabecera();
  $$('[data-nav]').forEach((a) => a.classList.toggle('activo', a.dataset.nav === nombre));
  const ruta = `${nombre}/${params.join('/')}`;
  if (ruta !== rutaPintada) window.scrollTo(0, 0);
  rutaPintada = ruta;
};

// El progreso ha cambiado desde fuera (otra pestaña o la nube): se repinta sin interrumpir
// a quien está escribiendo o viendo una clase.
const alCambiarFuera = () => {
  asegurarInicio();
  const escribiendo = /^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement?.tagName || '');
  if (!escribiendo && document.body.dataset.vista !== 'curso') pintar();
  else actualizarCabecera();
};

asegurarInicio();
alRefrescar(pintar);
window.addEventListener('hashchange', pintar);
window.addEventListener('pagehide', guardar);
window.addEventListener('storage', (e) => recargar(e.key) && alCambiarFuera());
nube.alCambiar(({ remoto, propio, sesion, caducada }) => {
  if (sesion) {
    // Se ha entrado o salido: cambia de quién es el avance y qué pantalla toca.
    if (caducada) aviso('Tu sesión se ha cerrado. Vuelve a entrar.');
    asegurarInicio();
    if (nube.estado().sesion && ACCESO.includes(leerRuta().nombre)) ir(portada());
    else pintar();
    return;
  }
  if (!remoto) return;
  alCambiarFuera();
  if (!propio) aviso('Avance actualizado desde otro dispositivo');
});
pintar();
nube.iniciar();
