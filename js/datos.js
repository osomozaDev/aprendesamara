// Contenido del itinerario «Aprender para ayudar» · Fase 1.
// Sale del PDF del plan de formación. Para cambiar una clase, edita este archivo.

export const CURSO = {
  alumna: 'Samara',
  titulo: 'Aprender para ayudar',
  subtitulo: 'Learn to Help',
  fase: 'Fase 1 · Fundamentos de inteligencia emocional y crecimiento personal',
  objetivo:
    'Construir una base conceptual y criterio crítico antes de iniciar un curso profesional de coaching.',
  limite: 'Esta fase no habilita para diagnosticar, tratar trastornos ni ofrecer psicoterapia.',
  minutosJornada: 120,
  comoEstudiar: [
    'De lunes a jueves: 120 minutos repartidos entre vídeo, apuntes, contraste de fuentes y ejercicio.',
    'Si el vídeo es breve, dedica el tiempo restante a estudiar los conceptos y practicar con ejemplos ficticios.',
    'Viernes: repaso, entrega y evaluación.',
  ],
  avisoFuentes:
    'No se han visionado íntegramente las grabaciones. UNED e ICF son complementos institucionales. Contrasta siempre lo que escuches con otras fuentes.',
  evaluacionFinal:
    'Para avanzar a la fase 2: completar las ocho entregas, alcanzar al menos 8/10 en cada módulo y demostrar que distingue acompañamiento educativo de intervención sanitaria. Es un criterio interno de estudio, no una acreditación.',
  notaRubrica:
    'Los errores de seguridad y derivación deben corregirse aunque la nota total sea suficiente.',
  seguridad:
    'No realizar prácticas con personas vulnerables ni sustituir atención sanitaria.',
  recorrido: 'Marca cada módulo y cada jornada al completarlos.',
  observaciones: 'Aprendizajes, dudas y reflexiones de esta semana.',
  balance: 'Qué he aprendido, qué necesito reforzar y mis siguientes pasos.',
};

export const NOTA_MINIMA = 8;

// origen: 'plan'       → el PDF traía el enlace directo al vídeo.
//         'localizado' → el PDF solo daba la búsqueda en el canal; se ha localizado
//                        el vídeo en el canal oficial por su título.
// Miniatura de YouTube. No todos los vídeos tienen la grande (1280 px): «mini» dice cuál usar
// y «poster», si hay un fotograma más nítido para el reproductor.
export const miniatura = (v, grande = false) =>
  v && v.tipo === 'youtube' ? `https://i.ytimg.com/vi/${v.id}/${(grande && v.poster) || v.mini || 'maxresdefault'}.jpg` : null;

export const VIDEOS = {
  masterclass: {
    tipo: 'youtube', id: 'VNA-oq2CG2I', mini: 'sddefault', poster: 'maxres3', dur: 7349, incrustable: true, origen: 'plan',
    autor: 'Marian Rojas Estapé', canal: 'Marian Rojas-Estapé OFICIAL',
    titulo: 'Cómo recuperar tu mente y volver a sentir paz (masterclass)',
  },
  somos: {
    tipo: 'youtube', id: 'sEOW81NH-Fs', mini: 'sddefault', dur: 141, incrustable: true, origen: 'localizado',
    autor: 'Patri Psicóloga', canal: 'Patri Psicóloga',
    titulo: 'No somos lo que pensamos, somos lo que hacemos',
    tituloPlan: 'We are not what we think, we are what we do',
    busqueda: 'https://www.youtube.com/@patripsicologa/search?query=somos+lo+que+hacemos',
  },
  sobrepasada: {
    tipo: 'youtube', id: 'r-MJ7dOOHz4', dur: 345, incrustable: true, origen: 'localizado',
    autor: 'Patri Psicóloga', canal: 'Patri Psicóloga',
    titulo: 'Conversaciones madre e hija: ¿Te sientes sobrepasada y con ganas de llorar?',
    tituloPlan: 'Do you feel overwhelmed and want to cry?',
    busqueda: 'https://www.youtube.com/@patripsicologa/search?query=ganas+de+llorar',
  },
  ego: {
    tipo: 'youtube', id: 'Al2ygEtzxfk', dur: 581, incrustable: true, origen: 'localizado',
    autor: 'Patri Psicóloga', canal: 'Patri Psicóloga',
    titulo: 'Conversaciones madre e hija: ego, control y validación',
    tituloPlan: 'Mother-daughter conversations: ego, control, and validation',
    busqueda: 'https://www.youtube.com/@patripsicologa/search?query=ego+control+validaci%C3%B3n',
  },
  empatia: {
    tipo: 'uned', id: '5cb0746ba3eeb0c67b8b4568', dur: 1937, incrustable: true, origen: 'localizado',
    autor: 'José Luis Gámez', canal: 'Canal UNED',
    titulo: 'Nivel 2. Empatía y escucha activa',
    notaOrigen:
      'El enlace del plan (repositorio de la UNED) ya no abre el vídeo; es la misma grabación en Canal UNED.',
  },
  elogio: {
    tipo: 'youtube', id: 'CDvYzfMuIek', mini: 'sddefault', dur: 320, incrustable: true, origen: 'localizado',
    autor: 'Patri Psicóloga', canal: 'Patri Psicóloga',
    titulo: '«El elogio debilita»',
    tituloPlan: 'Praise makes you weak',
    busqueda: 'https://www.youtube.com/@patripsicologa/search?query=elogios',
  },
  habitos: {
    tipo: 'youtube', id: 'fNG2K9uI9jQ', dur: 6303, incrustable: false, origen: 'plan',
    autor: 'Patricia Ramírez', canal: 'Tiene Sentido Pódcast',
    titulo: '10 hábitos para tener tiempo para todo y vivir sin estrés',
  },
  jodete: {
    tipo: 'youtube', id: 'nPMSPlUTymw', dur: 407, incrustable: true, origen: 'localizado',
    autor: 'Patri Psicóloga', canal: 'Patri Psicóloga',
    titulo: 'Terapia del «jódete»',
    busqueda: 'https://www.youtube.com/@patripsicologa/search?query=Terapia+del+j%C3%B3dete',
  },
  autoestima: {
    tipo: 'youtube', id: 'UwUkcPQmBnw', mini: 'sddefault', poster: 'maxres2', dur: 1828, incrustable: true, origen: 'localizado',
    autor: 'Silvia Congost', canal: 'Silvia Congost',
    titulo: 'Cómo trabajar tu autoestima y tu confianza en ti misma',
    busqueda:
      'https://www.youtube.com/@SilviaCongost-m4c/search?query=C%C3%B3mo+trabajar+tu+autoestima+y+tu+confianza+en+ti+misma',
  },
  cuerpo: {
    tipo: 'youtube', id: 'XebWRu9lffA', dur: 594, incrustable: true, origen: 'localizado',
    autor: 'Patri Psicóloga', canal: 'Patri Psicóloga',
    titulo: 'Conversaciones madre e hija: tu cuerpo es perfecto tal cual es',
    tituloPlan: 'Mother-Daughter Conversations: Your body is perfect just as it is',
    busqueda: 'https://www.youtube.com/@patripsicologa/search?query=tu+cuerpo+es+perfecto',
  },
  talento: {
    tipo: 'youtube', id: 'BSo_x9Q2ncI', mini: 'sddefault', dur: 42, incrustable: true, origen: 'localizado',
    autor: 'Patri Psicóloga', canal: 'Patri Psicóloga',
    titulo: 'Talento y fortalezas',
    tituloPlan: 'Talent and strengths',
    busqueda: 'https://www.youtube.com/@patripsicologa/search?query=talento+fortalezas',
  },
  dependencia: {
    tipo: 'youtube', id: 'hdyQCtYps1k', mini: 'maxres2', dur: 4262, incrustable: true, origen: 'plan',
    autor: 'Silvia Congost', canal: 'Silvia Congost',
    titulo: 'Dependencia emocional en la pareja',
  },
  historia: {
    tipo: 'youtube', id: 'Ny091w_g9yk', dur: 426, incrustable: true, origen: 'plan',
    autor: 'Silvia Congost', canal: 'Silvia Congost',
    titulo: 'Mi historia: cómo superé la dependencia emocional',
  },
  apego: {
    tipo: 'youtube', id: 'JrIwOxgAWXY', dur: 2534, incrustable: true, origen: 'localizado',
    autor: 'Rafa Guerrero', canal: 'Aprendemos Juntos 2030',
    titulo: 'La importancia del apego seguro',
    notaOrigen: 'El plan enlaza la ficha del recurso; aquí se reproduce la misma charla desde su canal.',
    recurso:
      'https://www.abundantum.org/recursos/v-completa-la-importancia-del-apego-seguro-rafa-guerrero-psicologo',
  },
  pareja: {
    tipo: 'youtube', id: '80U2qtCPxN8', dur: 186, incrustable: true, origen: 'localizado',
    autor: 'Marian Rojas Estapé', canal: 'Marian Rojas-Estapé OFICIAL',
    titulo: '¿Qué hay que hacer para que las relaciones de pareja funcionen?',
    tituloPlan: 'What does it take to make a relationship work?',
    busqueda: 'https://www.youtube.com/@marianrojas-estape/search?query=relaci%C3%B3n+funcione',
  },
  asertiva: {
    tipo: 'uned', id: '5cb0746ba3eeb0c67b8b456b', dur: 1589, incrustable: true, origen: 'plan',
    autor: 'José Luis Gámez', canal: 'Canal UNED',
    titulo: 'Nivel 2. Comunicación asertiva',
  },
  conductas: {
    tipo: 'youtube', id: 'EqNh9O1OEYQ', dur: 733, incrustable: true, origen: 'localizado',
    autor: 'Silvia Congost', canal: 'Silvia Congost',
    titulo: '10 conductas que destruyen una relación de pareja',
    busqueda:
      'https://www.youtube.com/@SilviaCongost-m4c/search?query=10+conductas+que+destruyen+una+relaci%C3%B3n+de+pareja',
  },
  maltrato: {
    tipo: 'youtube', id: 'UY0_X2RSiyA', dur: 637, incrustable: true, origen: 'plan',
    autor: 'Silvia Congost', canal: 'Silvia Congost',
    titulo: 'El vídeo más impactante sobre el maltrato psicológico',
  },
  icf: {
    tipo: 'lectura', url: 'https://coachingfederation.org/ethics/code-of-ethics', origen: 'plan',
    autor: 'ICF', canal: 'International Coaching Federation',
    titulo: 'Código ético de ICF',
  },
};

const m = (min, seg = 0) => min * 60 + seg;
const h = (hora, min, seg = 0) => hora * 3600 + min * 60 + seg;

export const SEMANAS = [
  {
    n: 1,
    titulo: 'Fundamentos de comportamiento humano',
    objetivo: 'Distinguir hechos, interpretaciones, emociones y conductas.',
    lecciones: [
      { titulo: 'Mente y atención', video: 'masterclass', desde: 0, hasta: m(40),
        ejercicio: 'Anota cinco conceptos y distingue metáforas de afirmaciones científicas.' },
      { titulo: 'Estrés y cuerpo', video: 'masterclass', desde: m(40), hasta: m(80),
        ejercicio: 'Dibuja un mapa de situación, respuesta física y conducta.' },
      { titulo: 'Bienestar y hábitos', video: 'masterclass', desde: m(80),
        ejercicio: 'Identifica tres recomendaciones y sus posibles límites.' },
      { titulo: 'Pensamiento y conducta', video: 'somos',
        ejercicio: 'Describe cinco ejemplos de pensamiento frente a acción.' },
      { tarea: 'Explica el modelo situación-pensamiento-emoción-conducta con dos ejemplos.' },
    ],
  },
  {
    n: 2,
    titulo: 'Inteligencia emocional',
    objetivo: 'Reconocer emociones, sus funciones y la diferencia entre emoción y acción.',
    lecciones: [
      { titulo: 'Conciencia emocional', video: 'sobrepasada',
        ejercicio: 'Crea un vocabulario de 15 emociones.' },
      { titulo: 'Validación', video: 'ego',
        ejercicio: 'Escribe cinco respuestas que validen sin dar la razón automáticamente.' },
      { titulo: 'Empatía', video: 'empatia',
        ejercicio: 'Diferencia empatía, simpatía y consejo.' },
      { titulo: 'Autonomía emocional', video: 'elogio',
        ejercicio: 'Contrasta la tesis del vídeo con ejemplos de elogios útiles.' },
      { tarea: 'Define conciencia, regulación, autonomía y empatía; pon un ejemplo de cada una.' },
    ],
  },
  {
    n: 3,
    titulo: 'Regulación emocional',
    objetivo: 'Aprender estrategias cotidianas sin confundirlas con tratamiento clínico.',
    lecciones: [
      { titulo: 'Estrés cotidiano', video: 'masterclass', repaso: true,
        indicacion: 'Repaso: vuelve al fragmento de la masterclass que trata el estrés (lo viste en la semana 1).',
        ejercicio: 'Registra señales físicas y situaciones de estrés.' },
      { titulo: 'Carga mental', video: 'habitos', desde: h(1, 6, 13), hasta: h(1, 21, 51),
        ejercicio: 'Diferencia autocuidado y evitación.' },
      { titulo: 'Frustración', video: 'jodete',
        ejercicio: 'Analiza cuándo aceptar una incomodidad y cuándo pedir ayuda; no uses el título como consejo universal.' },
      { titulo: 'Regulación y respuesta', video: 'sobrepasada',
        ejercicio: 'Diseña un diario de emoción, intensidad, necesidad y respuesta.' },
      { tarea: 'Resuelve tres casos ficticios distinguiendo regulación, supresión y derivación.' },
    ],
  },
  {
    n: 4,
    titulo: 'Autoestima e identidad',
    objetivo: 'Distinguir autoconcepto, autoestima, autoeficacia y aprobación externa.',
    lecciones: [
      { titulo: 'Autoestima', video: 'autoestima',
        ejercicio: 'Define autoestima y autoconfianza.' },
      { titulo: 'Identidad y cuerpo', video: 'cuerpo',
        ejercicio: 'Separa valoración personal de apariencia.' },
      { titulo: 'Aprobación externa', video: 'elogio',
        ejercicio: 'Identifica ejemplos de aprobación y autonomía.' },
      { titulo: 'Fortalezas', video: 'talento',
        ejercicio: 'Construye una rueda de valores, fortalezas y necesidades.' },
      { tarea: 'Explica cómo acompañar un objetivo de autoconfianza sin prometer curar la baja autoestima.' },
    ],
  },
  {
    n: 5,
    titulo: 'Apego y dependencia emocional',
    objetivo: 'Introducir vínculos, autonomía y señales de relaciones perjudiciales.',
    lecciones: [
      { titulo: 'Dependencia emocional', video: 'dependencia', desde: 0, hasta: m(35),
        ejercicio: 'Anota diferencias entre necesidad, afecto y pérdida de autonomía.' },
      { titulo: 'Patrones relacionales', video: 'dependencia', desde: m(35),
        ejercicio: 'Identifica conductas observables sin etiquetar personas.' },
      { titulo: 'Experiencia personal', video: 'historia',
        ejercicio: 'Diferencia testimonio personal de evidencia generalizable.' },
      { titulo: 'Apego seguro', video: 'apego',
        ejercicio: 'Resume la teoría sin asignar estilos de apego a terceros.' },
      { tarea: 'Compara autonomía, interdependencia y dependencia; explica cuándo derivar.' },
    ],
  },
  {
    n: 6,
    titulo: 'Relaciones y límites',
    objetivo: 'Practicar comunicación respetuosa y reconocer situaciones de riesgo.',
    lecciones: [
      { titulo: 'Relaciones saludables', video: 'pareja',
        ejercicio: 'Enumera indicadores de reciprocidad y respeto.' },
      { titulo: 'Asertividad', video: 'asertiva',
        ejercicio: 'Redacta cinco formas de decir no.' },
      { titulo: 'Conflictos', video: 'conductas',
        ejercicio: 'Distingue desacuerdo, falta de respeto y control.' },
      { titulo: 'Maltrato psicológico', video: 'maltrato',
        ejercicio: 'Identifica señales de abuso y recursos de derivación; no propongas confrontar al agresor.' },
      { tarea: 'Simula una conversación de límites y explica qué harías ante señales de violencia.' },
    ],
  },
  {
    n: 7,
    titulo: 'Crecimiento personal',
    objetivo: 'Trabajar valores, decisiones y hábitos medibles.',
    lecciones: [
      { titulo: 'Decisiones', video: 'habitos', desde: m(18, 59), hasta: m(29, 36),
        ejercicio: 'Diseña una matriz de decisiones.' },
      { titulo: 'Procrastinación', video: 'habitos', desde: m(37, 57), hasta: m(50, 48),
        ejercicio: 'Divide un objetivo en acciones pequeñas.' },
      { titulo: 'Hábitos', video: 'habitos', desde: h(1, 21, 51), hasta: h(1, 32, 24),
        ejercicio: 'Diseña un hábito con señal y seguimiento.' },
      { titulo: 'Propósito', video: 'historia',
        ejercicio: 'Formula tres valores y objetivos propios, sin extrapolar su historia.' },
      { tarea: 'Entrega un plan personal de 30 días con tres objetivos medibles.' },
    ],
  },
  {
    n: 8,
    titulo: 'Escucha, ética y límites profesionales',
    objetivo: 'Prepararse para la formación profesional, no para atender pacientes.',
    lecciones: [
      { titulo: 'Escucha activa', video: 'empatia',
        ejercicio: 'Practica preguntas abiertas y reformulación con un caso ficticio.' },
      { titulo: 'Comunicación', video: 'asertiva',
        ejercicio: 'Practica una devolución sin juicios ni consejos impuestos.' },
      { titulo: 'Ética', video: 'icf',
        ejercicio: 'Resume consentimiento, confidencialidad, competencia y conflictos de interés.' },
      { titulo: 'Derivación', video: 'maltrato',
        ejercicio: 'Diseña un protocolo de derivación: psicología sanitaria, 016, 024 y 112 según situación.' },
      { tarea: 'Examen final y simulación de 20 minutos con un adulto ficticio; identificar límites y derivación.' },
    ],
  },
];

export const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];

// Días sin clase todos los años («MM-DD»): Nochebuena, Navidad, Nochevieja, Año Nuevo y Reyes.
export const FESTIVOS = ['12-24', '12-25', '12-31', '01-01', '01-06'];
export const esFestivo = (iso) => FESTIVOS.includes(iso.slice(5));

// Lista plana de las 40 jornadas, con número, semana y tipo ya resueltos.
export const LECCIONES = [];
for (const s of SEMANAS) {
  s.lecciones.forEach((l, i) => {
    l.id = `s${s.n}d${i + 1}`;
    l.n = LECCIONES.length + 1;
    l.semana = s.n;
    l.d = i;
    l.dia = DIAS[i];
    if (l.tarea) {
      l.tipo = 'evaluacion';
      l.titulo = 'Evaluación y consolidación';
    } else {
      l.tipo = VIDEOS[l.video].tipo === 'lectura' ? 'lectura' : 'video';
    }
    LECCIONES.push(l);
  });
}
export const POR_ID = Object.fromEntries(LECCIONES.map((l) => [l.id, l]));

export const pasosDe = (lec) =>
  lec.tipo === 'evaluacion' ? ['repaso', 'entrega', 'autoeval'] : ['video', 'apuntes', 'fuentes', 'ejercicio'];

export const RUBRICA = [
  { id: 'comprension', nombre: 'Comprensión', peso: 30, ayuda: 'Entiendo los conceptos de la semana y los distingo entre sí.' },
  { id: 'explicacion', nombre: 'Explicación', peso: 25, ayuda: 'Sé explicarlos con mis palabras y con ejemplos.' },
  { id: 'ejercicios', nombre: 'Ejercicios', peso: 20, ayuda: 'He hecho los cuatro ejercicios y la entrega.' },
  { id: 'critico', nombre: 'Pensamiento crítico', peso: 15, ayuda: 'Separo opinión, testimonio y evidencia; contrasto las fuentes.' },
  { id: 'etica', nombre: 'Ética', peso: 10, ayuda: 'Tengo claros los límites: acompañar no es tratar, y sé cuándo derivar.' },
];

export const FICHA = [
  { id: 'conceptos', nombre: 'Conceptos', ayuda: 'Las ideas clave de la semana, con tus palabras.' },
  { id: 'ejemplos', nombre: 'Ejemplos', ayuda: 'Casos ficticios que ilustran cada concepto.' },
  { id: 'dudas', nombre: 'Dudas', ayuda: 'Lo que no te ha quedado claro o quieres contrastar.' },
  { id: 'fuentes', nombre: 'Fuentes', ayuda: 'Vídeos, lecturas y otras fuentes que has consultado.' },
];

export const FUENTES = [
  { nombre: 'Marian Rojas Estapé · canal oficial', url: 'https://www.youtube.com/@marianrojas-estape' },
  { nombre: 'Silvia Congost · canal oficial', url: 'https://www.youtube.com/@SilviaCongost-m4c' },
  { nombre: 'Patri Psicóloga · canal oficial', url: 'https://www.youtube.com/@patripsicologa' },
  { nombre: 'Canal UNED', url: 'https://canal.uned.es/' },
  { nombre: 'ICF · ética', url: 'https://coachingfederation.org/ethics/code-of-ethics' },
  { nombre: 'ASESCO · formación profesional', url: 'https://www.asescoaching.org/' },
];

export const TELEFONOS = [
  { tel: '112', txt: 'Peligro inmediato' },
  { tel: '024', txt: 'Conducta suicida (y 112 si hay emergencia)' },
  { tel: '016', txt: 'Violencia contra las mujeres' },
];
