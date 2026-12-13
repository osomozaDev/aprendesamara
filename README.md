# Aprende Samara

Formación online de **Aprender para ayudar (Learn to Help) · Fase 1: fundamentos de inteligencia emocional y crecimiento personal**. Ocho semanas, 40 jornadas de lunes a viernes, 80 horas previstas.

Es una web estática (HTML, CSS y JavaScript sin compilar): se abre tal cual y funciona en GitHub Pages.

## Qué tiene

- **Inicio**: qué toca hoy, con el botón para entrar a la clase, la semana en curso y el recorrido de los ocho módulos.
- **Calendario**: vista de mes y agenda por semanas (las hojas del plan, con casilla por jornada y «Mis notas y observaciones»). Se puede cambiar el lunes de inicio, añadir semanas de descanso, mover el plan a hoy y exportarlo a Google Calendar, Apple u Outlook (`.ics`). Sin clase el 24, 25 y 31 de diciembre ni el 1 y el 6 de enero (lista `FESTIVOS` en `js/datos.js`): la jornada pasa al siguiente día lectivo y la semana siguiente empieza el lunes posterior.
- **Curso**: reproductor tipo Udemy. Vídeo a la izquierda, temario por secciones a la derecha y, debajo, pestañas de descripción, ejercicio, notas (con el minuto del vídeo) y plan de la jornada. Cada clase arranca y para en el tramo que marca el plan y recuerda por dónde ibas.
- **Viernes**: tarea, ficha de conceptos, ejemplos, dudas y fuentes, autoevaluación con la rúbrica (30 / 25 / 20 / 15 / 10) y repaso de la semana.
- **Progreso**: jornadas, horas, entregas, nota por módulo, criterios para pasar a la fase 2 y «Mi balance final».
- **Admin** (solo administración): usuarios, enlaces de alta y avance de cada persona.
- **Guía**: portada del plan, cómo estudiar, fuentes y aviso de seguridad (112, 024, 016).

## Cuentas y dónde se guarda el progreso

Al abrir la web se entra con **usuario y contraseña**. El avance se guarda en la cuenta, así que se ve igual en el móvil y en el ordenador; también queda en el navegador (`localStorage`), de modo que sin conexión se sigue trabajando y los cambios se suben solos cuando vuelve.

- **La contraseña la elige cada persona.** Al crear un usuario se obtiene un *enlace de alta* (un solo uso, válido 7 días); quien lo abre elige su contraseña y entra. El mismo enlace sirve si alguien la olvida.
- **La contraseña no sale del navegador.** Lo que viaja es una «prueba» calculada a partir de ella (PBKDF2, 200 000 vueltas) y el servicio guarda solo un resumen con sal de esa prueba. Tras varios fallos seguidos, el servicio hace esperar 15 minutos.
- **Dos tipos de usuario.** *Alumna* sigue el curso. *Administración* ve además la sección **Admin**: crea y elimina usuarios, genera enlaces de alta y consulta cuánto lleva cada persona (jornadas, horas, entregas, notas y última actividad; cada cifra abre su detalle). Lo que cada persona escribe (respuestas, notas, observaciones y balance) no se entrega al panel.
- **Sin cuenta también funciona.** «Seguir sin entrar» deja el avance solo en ese dispositivo; al entrar más tarde se junta con el de la cuenta.
- En **Progreso → Tu cuenta** se cambia la contraseña y se cierra la sesión (cerrarla quita el avance de ese dispositivo, no de la cuenta).

El primer administrador se crea desde la terminal, porque aún no hay nadie que pueda entrar al panel:

```bash
cd nube && node nuevo-usuario.mjs admin "Admin" admin
```

Escribe el enlace de alta de ese usuario. Los demás se crean ya desde **Admin**.

## Verlo en local

```bash
python3 -m http.server 8472
```

Y abrir <http://localhost:8472>. Para simular otra fecha: `http://localhost:8472/?hoy=2026-12-15`.

## Estructura

```
index.html            carcasa y navegación
css/estilos.css       diseño (papel crema, marrón y títulos en serif, como el PDF del plan)
js/datos.js           temario: semanas, jornadas, vídeos, tramos y ejercicios
js/estado.js          progreso, cálculo del calendario y fusión de copias
js/nube.js            sesión (entrar, salir, contraseña) y subida/bajada del avance
js/cuenta.js          bloque «Tu cuenta» de Progreso y sus ventanas
js/vistas/            inicio, calendario, curso, progreso, guía, acceso (entrar y alta) y admin
nube/                 servicio de cuentas y avance (Cloudflare Worker + D1)
relevo/               segunda dirección del servicio, en Vercel, para cuando una red corta la primera
```

Para cambiar una jornada, un vídeo o un tramo basta con editar `js/datos.js`.

## El servicio de cuentas (`nube/`)

Un Worker de Cloudflare con una base D1 de cuatro tablas (`esquema.sql`): `usuarios`, `sesiones` (una por dispositivo con la sesión abierta; se guarda el resumen del identificador y caducan a los 180 días sin uso), `progreso` (el avance de cada persona, con una `rev` que evita que un dispositivo pise lo que subió otro: si no coincide, el servicio devuelve la copia actual y la web junta las dos) e `intentos` (contraseñas falladas). Solo acepta peticiones de la web publicada y de `localhost:8472`.

Para volver a publicarlo tras un cambio (con sesión iniciada: `npx wrangler login`):

```bash
cd nube && npx wrangler deploy
```

Para probarlo en local, sin tocar el publicado:

```bash
cd nube && npx wrangler d1 execute aprendesamara --local --file=esquema.sql && npx wrangler dev --local --port 8787
```

Se crea un administrador de prueba con `node nuevo-usuario.mjs admin "Admin" admin --local --web=http://localhost:8472/` y se abre la web con `http://localhost:8472/?nube=http://127.0.0.1:8787`.

## El relevo (`relevo/`)

Hay operadoras que, a ratos, cortan las direcciones de Cloudflare donde vive el servicio (en España pasa con los bloqueos de los días de partido): la web carga, pero no deja entrar. Para eso el servicio tiene una segunda dirección en otro proveedor, `https://aprendesamara-relevo.vercel.app`, que no guarda nada: es una función de Vercel (`atender.js`) que reenvía cada petición de `/v2/…` al Worker y devuelve su respuesta.

La web (`SERVICIOS` en `js/nube.js`) pregunta a las dos direcciones a la vez y usa la primera que contesta; si la que usaba deja de responder con la página abierta, vuelve a preguntar y repite el envío por la otra. Como el servicio ve todo lo que llega por el relevo como venido de la misma dirección, su freno de contraseñas falladas cuenta junta a la gente que entra por ahí.

Para volver a publicarlo tras un cambio (con sesión iniciada: `npx vercel login`; la carpeta `.vercel/` que lo enlaza con el proyecto no se sube al repositorio, se recrea con `npx vercel link`):

```bash
cd relevo && npx vercel deploy --prod
```

Para probarlo en local, con el servicio también en local (apartado anterior):

```bash
cd relevo && npm run local
```

Y se abre la web con las dos direcciones, separadas por una coma: `http://localhost:8472/?nube=http://127.0.0.1:8787,http://127.0.0.1:8788`.

## Sobre los vídeos

Los vídeos son de sus autores y se reproducen incrustados desde YouTube y Canal UNED; aquí no se aloja ninguno. Uno de ellos no permite verse fuera de YouTube: la clase lo abre allí en el minuto exacto.

Los recursos que el plan marcaba como «Localizar en canal» están enlazados al vídeo concreto del canal oficial. Conviene revisarlos: en `js/datos.js` figuran con `origen: 'localizado'`.

Esta fase no habilita para diagnosticar, tratar trastornos ni ofrecer psicoterapia.
