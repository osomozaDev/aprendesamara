-- Un registro por código de sincronización. «id» es la huella del código y «datos» el avance
-- cifrado en el navegador; «rev» sube con cada escritura para detectar cambios cruzados.
CREATE TABLE IF NOT EXISTS avance (
  id TEXT PRIMARY KEY,
  datos TEXT NOT NULL,
  rev INTEGER NOT NULL,
  actualizado TEXT NOT NULL
);
