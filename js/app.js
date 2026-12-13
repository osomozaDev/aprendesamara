// Arranque y enrutador (rutas con #: funciona tal cual en GitHub Pages).
import { asegurarInicio, guardar, recargar } from './estado.js';
import { $, $$ } from './util.js';
import { actualizarCabecera, alRefrescar, aviso } from './ui.js';
import * as nube from './nube.js';
import { abrirCodigo } from './sincro.js';
import * as inicio from './vistas/inicio.js';
import * as calendario from './vistas/calendario.js';
import * as curso from './vistas/curso.js';
import * as progreso from './vistas/progreso.js';
import * as guia from './vistas/guia.js';

const RUTAS = { inicio, calendario, curso, progreso, guia };
const raiz = $('#vista');
let actual = null;
let rutaPintada = null;

const leerRuta = () => {
  const [nombre = '', ...params] = location.hash.replace(/^#\/?/, '').split('/');
  return { nombre: RUTAS[nombre] ? nombre : 'inicio', params };
};

const pintar = () => {
  const { nombre, params } = leerRuta();
  const vista = RUTAS[nombre];
  actual?.desmontar?.();
  actual = null;
  const html = vista.pintar(params);
  if (html === null) return; // la vista ha redirigido
  document.body.dataset.vista = nombre;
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
  const escribiendo = /^(TEXTAREA|INPUT)$/.test(document.activeElement?.tagName || '');
  if (!escribiendo && document.body.dataset.vista !== 'curso') pintar();
  else actualizarCabecera();
};

// «#/vincular/CÓDIGO»: enlace que une este dispositivo a un avance ya sincronizado.
const enlaceDeVinculo = () => {
  const m = location.hash.match(/^#\/vincular\/([A-Za-z0-9-]+)/);
  if (!m) return false;
  history.replaceState(null, '', `${location.pathname}${location.search}#/progreso`);
  pintar();
  abrirCodigo(m[1]);
  return true;
};

asegurarInicio();
alRefrescar(pintar);
window.addEventListener('hashchange', () => enlaceDeVinculo() || pintar());
window.addEventListener('pagehide', guardar);
window.addEventListener('storage', (e) => recargar(e.key) && alCambiarFuera());
nube.alCambiar(({ remoto, propio, desvinculada }) => {
  if (desvinculada) aviso('La sincronización se ha desactivado desde otro dispositivo');
  if (!remoto) return;
  alCambiarFuera();
  if (!propio) aviso('Avance actualizado desde otro dispositivo');
});
if (!enlaceDeVinculo()) pintar();
nube.iniciar();
