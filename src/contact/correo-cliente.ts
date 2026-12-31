/**
 * I/O · REQ-11697 (plan `docs/plan-mila-contesta-correos-2026-12-20.md`, firmado por Adri el 20-12-2026 19:04 UTC).
 * Un correo que llega a comercial@ de un cliente del formulario: cuenta como que ya inició (no sale el recordatorio), Mila lo
 * contesta (zoefel-mila REQ-113) y la respuesta sale en el mismo hilo desde comercial@, con su firma y sin copias (REQ-11696).
 * A Adri y Claudia solo se les avisa si Mila falla o se pasa el tope diario; el traspaso a una persona lo avisa Mila misma.
 * Todo llega por parámetro (DIP); las reglas viven en `lib/correo-cliente.ts`.
 */
import { TOPE_DIARIO, diaUTC, encabezadosHilo, quitarCitado, respuestaMilaEmail } from "./lib/correo-cliente";
import { correoDeMila, type CorreoDeMila } from "./correo-mila";
import type { SeguimientoRepo } from "./seguimiento";

export interface CorreoEntrante {
  de: string; asunto: string; texto: string; messageId: string; referencias: string[];
  tipo: "persona" | "automatica" | "rebote"; autenticacionFallida: boolean;
}

export interface CorreoClienteDeps {
  enabled: boolean;
  repo: Pick<SeguimientoRepo, "leadPorCorreo" | "marcarInicio" | "contarRespuesta">;
  pedirAMila: (c: { correo: string; asunto: string; texto: string; messageId: string }) => Promise<{ respuesta: string }>;
  send: (mail: CorreoDeMila) => Promise<string>;
  avisar: (asunto: string, texto: string) => Promise<void>;
  now: () => Date;
  whatsapp?: string;
  logoUrl: string;
  log: (line: string) => void;
  /** REQ-12255: el remitente es nuestro o de un proveedor; no pasa al flujo de clientes. */
  esDeCasaOProveedor?: (de: string) => Promise<boolean>;
  /** REQ-12267: tope por remitente; el de la fila del cliente se reinicia mandando otro formulario. */
  permitirRemitente?: (email: string) => Promise<boolean>;
}

export type ResultadoCorreoCliente =
  | { estado: "apagado" | "no_es_lead" | "ignorado" | "vacio" | "tope" | "fallo_mila" | "sin_respuesta" | "fallo_envio" }
  | { estado: "respondido"; id: string };

// REQ-11697
export async function atenderCorreoCliente(c: CorreoEntrante, d: CorreoClienteDeps): Promise<ResultadoCorreoCliente> {
  if (!d.enabled) return { estado: "apagado" };
  if (await d.esDeCasaOProveedor?.(c.de)) return { estado: "no_es_lead" }; // REQ-12255
  const now = d.now();
  const lead = await d.repo.leadPorCorreo(c.de, now);
  if (!lead) return { estado: "no_es_lead" };
  if (c.tipo !== "persona" || c.autenticacionFallida) return { estado: "ignorado" };
  await d.repo.marcarInicio(lead.id, now); // contestó por correo: ya no sale el recordatorio
  const texto = quitarCitado(c.texto);
  if (!texto) return { estado: "vacio" };
  if ((d.permitirRemitente && !(await d.permitirRemitente(lead.email))) || !(await d.repo.contarRespuesta(lead.id, diaUTC(now), TOPE_DIARIO))) {
    await d.avisar("Cliente del formulario: más de 5 correos hoy", `Un cliente del formulario del sitio (${lead.email}) ya mandó más de ${TOPE_DIARIO} correos hoy a comercial@. Mila dejó de contestarle por hoy; revisa el hilo en comercial@.`)
      .catch((e) => d.log(`[correo-cliente] aviso de tope: ${(e as Error).message}`));
    return { estado: "tope" };
  }
  let respuesta = "";
  try {
    respuesta = (await d.pedirAMila({ correo: lead.email, asunto: c.asunto, texto, messageId: c.messageId })).respuesta?.trim() ?? "";
  } catch (e) {
    d.log(`[correo-cliente] Mila no contestó: ${(e as Error).message}`);
    await d.avisar("Cliente del formulario: Mila no pudo contestar", `Un cliente del formulario del sitio (${lead.email}) contestó por correo a comercial@ y Mila no pudo responderle (${(e as Error).message.slice(0, 120)}). Su correo dice:\n\n${texto.slice(0, 1500)}`)
      .catch((x) => d.log(`[correo-cliente] aviso de falla: ${(x as Error).message}`));
    return { estado: "fallo_mila" };
  }
  if (!respuesta) return { estado: "sin_respuesta" };
  const e = respuestaMilaEmail(respuesta, lead, { asunto: c.asunto, whatsapp: d.whatsapp, logoUrl: d.logoUrl });
  try {
    await d.send({ ...correoDeMila(lead.email, e, lead.idioma), headers: encabezadosHilo(c.messageId, c.referencias) });
  } catch (x) {
    d.log(`[correo-cliente] respuesta no enviada: ${(x as Error).message}`);
    await d.avisar("Cliente del formulario: no salió la respuesta de Mila", `La respuesta de Mila a ${lead.email} no se pudo enviar desde comercial@ (${(x as Error).message.slice(0, 120)}).`).catch(() => {});
    return { estado: "fallo_envio" };
  }
  return { estado: "respondido", id: lead.id };
}
