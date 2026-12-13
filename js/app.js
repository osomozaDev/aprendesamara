// Arranque y enrutador (rutas con #: funciona tal cual en GitHub Pages).
import { asegurarInicio, guardar, recargar } from './estado.js';
import { $, $$ } from './util.js';
import { actualizarCabecera, alRefrescar } from './ui.js';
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

asegurarInicio();
alRefrescar(pintar);
window.addEventListener('hashchange', pintar);
window.addEventListener('pagehide', guardar);
window.addEventListener('storage', (e) => {
  if (!recargar(e.key)) return;
  asegurarInicio();
  const escribiendo = /^(TEXTAREA|INPUT)$/.test(document.activeElement?.tagName || '');
  if (!escribiendo && document.body.dataset.vista !== 'curso') pintar();
  else actualizarCabecera();
});
pintar();
