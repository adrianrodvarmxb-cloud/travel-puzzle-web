/** REQ-12510: I/O de la propuesta (solicitud, ficha y pagos). */
import { fichaDeSolicitud } from "@/acompanamiento/deps";
import type { DetalleLang } from "@/acompanamiento/lib/detalle";
import { idiomaCompra } from "@/i18n/lib/locales";
import { getPrisma } from "@/lib/prisma";
import { listPayments } from "@/payments/deps";
import { vistaPropuesta, type FichaPropuesta, type Propuesta } from "./lib/propuesta";

export async function cargarPropuesta(ref: string, now: Date): Promise<{ lang: DetalleLang; propuesta: Propuesta } | null> {
  const s = await getPrisma().tripRequest.findUnique({ where: { ref } });
  if (!s) return null;
  const lang = idiomaCompra(s.language) as DetalleLang;
  const [ficha, pagos] = await Promise.all([fichaDeSolicitud(s.tripId, lang).catch(() => null), listPayments([s.id])]);
  const propuesta = vistaPropuesta(s, ficha as FichaPropuesta | null, pagos, now, lang);
  return propuesta && { lang, propuesta };
}
