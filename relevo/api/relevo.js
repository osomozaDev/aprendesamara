// Función de Vercel: todo lo que llega a /v2/… pasa por aquí (lo manda «vercel.json»).
import { atender } from '../atender.js';

export default { fetch: atender };
