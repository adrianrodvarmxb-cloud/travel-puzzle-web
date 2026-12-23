// REQ-12273: prueba a mano de la conversación de la reserva de prueba (tour 6782). Imprime solo autor, hora y texto.
import { createGatewayClient } from "../booking/gateway-client";
import { validarPrueba } from "../booking/lib/prueba-mensajes";

async function main() {
  const { ACCION: accion = "", REFERENCIA: ref = "", TEXTO: texto, GATEWAY_URL: url = "", GATEWAY_SECRET: secret = "" } = process.env;
  const error = validarPrueba({ accion, ref, texto });
  if (error) throw new Error(error);
  const g = createGatewayClient({ url, secret, fetch });
  const messages = accion === "enviar" ? [(await g.sendMessage(ref, texto!.trim())).message] : (await g.getMessages(ref)).messages;
  console.log(`${messages.length} mensaje(s)`);
  for (const m of messages) console.log(JSON.stringify({ propio: m.isOwn, autor: m.userName, hora: m.createdAt, texto: m.message }));
}
main().catch((e) => { console.error(e.message); process.exit(1); });
