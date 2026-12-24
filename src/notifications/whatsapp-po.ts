/**
 * I/O · REQ-11342: aviso al PO por WhatsApp de todo lo que se le avisa al equipo por correo (venta, cobro, liberación,
 * cancelación, reembolso). Sin variable nueva (tope de 128): usa MILA_AVISOS_URL, MILA_AVISOS_SECRET y los números del PO de
 * RESUMEN_DESTINOS. El correo sale primero y nunca se cae por el WhatsApp; un número que falla no detiene a los demás.
 */
import { leerDestinos } from "@/proveedores/lib/destinos-po";
import { textoWhatsAppPO, vaPorWhatsAppPO } from "./lib/whatsapp-po";

type Env = Record<string, string | undefined>;
type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ ok: boolean; status: number }>;

/** Manda el aviso a cada número del PO; devuelve cuántos salieron. Sin puente configurado, no hace nada. */
// REQ-11342
export async function whatsappAlPO(asunto: string, texto: string, e: Env, f: FetchLike = fetch as unknown as FetchLike, log: (m: string) => void = console.log): Promise<number> {
  if (!e.MILA_AVISOS_URL || !vaPorWhatsAppPO(asunto)) return 0;
  const { po } = leerDestinos(e.RESUMEN_DESTINOS);
  const cuerpo = textoWhatsAppPO(asunto, texto);
  const r = await Promise.allSettled(po.map(async (numero) => {
    const res = await f(e.MILA_AVISOS_URL!, { method: "POST", headers: { authorization: `Bearer ${e.MILA_AVISOS_SECRET ?? ""}`, "content-type": "application/json" },
      body: JSON.stringify({ negocio: "travel-puzzle", numero, texto: cuerpo, plantilla: "resumen_proveedores" }) });
    if (!res.ok) throw new Error(`avisos ${res.status}`);
  }));
  const ok = r.filter((x) => x.status === "fulfilled").length;
  log(`[aviso-po-whatsapp] ${asunto} · ${ok} de ${po.length} números`);
  return ok;
}

/** Envuelve el correo al equipo: correo y WhatsApp al PO salen por separado; solo falla si no salió ninguno. */
// REQ-11342, REQ-11641
export function conWhatsAppPO<M extends { subject: string; text: string }>(sendTeam: (m: M) => Promise<unknown>, e: Env, f?: FetchLike): (m: M) => Promise<unknown> {
  return async (m: M) => {
    const [correo, wa] = await Promise.allSettled([(async () => sendTeam(m))(), whatsappAlPO(m.subject, m.text, e, f)]);
    if (wa.status === "rejected") console.error("[aviso-po-whatsapp]", (wa.reason as Error).message);
    if (correo.status === "fulfilled") return correo.value;
    if (wa.status === "rejected" || wa.value === 0) throw correo.reason;
    console.error("[aviso-po-whatsapp] el correo al equipo falló:", (correo.reason as Error).message);
    return undefined;
  };
}
