// Relevo en local, para probarlo contra una copia del servicio (ver README):
//   DESTINO=http://127.0.0.1:8787 PORT=8788 node local.mjs
import { createServer } from 'node:http';
import { atender } from './atender.js';

const puerto = Number(process.env.PORT || 8788);

createServer(async (req, res) => {
  const trozos = [];
  for await (const t of req) trozos.push(t);
  const conCuerpo = req.method === 'POST' || req.method === 'PUT';
  const cabeceras = new Headers();
  for (const [c, v] of Object.entries(req.headers)) if (typeof v === 'string') cabeceras.set(c, v);
  const r = await atender(new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers: cabeceras, body: conCuerpo ? Buffer.concat(trozos) : undefined }));
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(puerto, '127.0.0.1', () => console.log(`Relevo en http://127.0.0.1:${puerto}`));
