# Aprende Samara

Formación online de **Aprender para ayudar (Learn to Help) · Fase 1: fundamentos de inteligencia emocional y crecimiento personal**. Ocho semanas, 40 jornadas de lunes a viernes, 80 horas previstas.

Es una web estática (HTML, CSS y JavaScript sin compilar): se abre tal cual y funciona en GitHub Pages.

## Qué tiene

- **Inicio**: qué toca hoy, con el botón para entrar a la clase, la semana en curso y el recorrido de los ocho módulos.
- **Calendario**: vista de mes y agenda por semanas (las hojas del plan, con casilla por jornada y «Mis notas y observaciones»). Se puede cambiar el lunes de inicio, añadir semanas de descanso, mover el plan a hoy y exportarlo a Google Calendar, Apple u Outlook (`.ics`). Sin clase el 24, 25 y 31 de diciembre ni el 1 de enero (lista `FESTIVOS` en `js/datos.js`): la jornada pasa al siguiente día lectivo y la semana siguiente empieza el lunes posterior.
- **Curso**: reproductor tipo Udemy. Vídeo a la izquierda, temario por secciones a la derecha y, debajo, pestañas de descripción, ejercicio, notas (con el minuto del vídeo) y plan de la jornada. Cada clase arranca y para en el tramo que marca el plan y recuerda por dónde ibas.
- **Viernes**: tarea, ficha de conceptos, ejemplos, dudas y fuentes, autoevaluación con la rúbrica (30 / 25 / 20 / 15 / 10) y repaso de la semana.
- **Progreso**: jornadas, horas, entregas, nota por módulo, criterios para pasar a la fase 2 y «Mi balance final».
- **Guía**: portada del plan, cómo estudiar, fuentes y aviso de seguridad (112, 024, 016).

## Dónde se guarda el progreso

En el propio navegador (`localStorage`). No hay cuentas ni servidor: nada sale del dispositivo. Para cambiar de móvil u ordenador, en **Progreso → Tus datos** se guarda y se recupera una copia.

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
js/estado.js          progreso y cálculo del calendario
js/vistas/            inicio, calendario, curso, progreso y guía
```

Para cambiar una jornada, un vídeo o un tramo basta con editar `js/datos.js`.

## Sobre los vídeos

Los vídeos son de sus autores y se reproducen incrustados desde YouTube y Canal UNED; aquí no se aloja ninguno. Uno de ellos no permite verse fuera de YouTube: la clase lo abre allí en el minuto exacto.

Los recursos que el plan marcaba como «Localizar en canal» están enlazados al vídeo concreto del canal oficial. Conviene revisarlos: en `js/datos.js` figuran con `origen: 'localizado'`.

Esta fase no habilita para diagnosticar, tratar trastornos ni ofrecer psicoterapia.
