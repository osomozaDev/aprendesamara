-- Base de Aprende Samara (Cloudflare D1).

-- Personas que pueden entrar. «hash» es el resumen con sal de la prueba de contraseña que
-- calcula el navegador; mientras está vacío, la persona aún no ha elegido contraseña y entra
-- por primera vez con su enlace de alta («alta_hash» guarda el resumen de ese enlace).
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  rol TEXT NOT NULL DEFAULT 'alumna',
  sal TEXT,
  hash TEXT,
  alta_hash TEXT,
  alta_caduca TEXT,
  creado TEXT NOT NULL
);

-- Un dispositivo con la sesión iniciada. Se guarda el resumen del identificador, no el identificador.
CREATE TABLE IF NOT EXISTS sesiones (
  token_hash TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL,
  creado TEXT NOT NULL,
  visto TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sesiones_usuario ON sesiones (usuario_id);

-- El avance de cada persona. «rev» sube en cada guardado y evita que un dispositivo pise a otro.
CREATE TABLE IF NOT EXISTS progreso (
  usuario_id INTEGER PRIMARY KEY,
  datos TEXT NOT NULL,
  rev INTEGER NOT NULL,
  actualizado TEXT NOT NULL
);

-- Contraseñas falladas, para frenar a quien las prueba.
CREATE TABLE IF NOT EXISTS intentos (
  clave TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  desde TEXT NOT NULL
);
