/** REQ-11807, REQ-11808: arma en el servidor lo que recibe la ventana de Mila (contexto firmado); null = apagada o sin Mila, y la página sigue como hoy. */
import type { MilaChatProps } from "@/components/reserva/MilaChat";
import { longDayIn, peopleIn } from "@/cart/lib/copy";
import type { FichaLang, FichaModel } from "@/ficha/lib/model";
import type { AdvisorLinkView } from "@/ficha/lib/panel-view";
import { leerPrefill, type Query } from "@/ficha/lib/prefill";
import { milaArmaContexto, milaArmaCopy, milaArmaOn, milaGraciasCopy, type MilaArma } from "./lib/mila-arma";
import type { MilaChatCopy } from "./lib/mila-chat";
import type { ReservaEnLineaDatos } from "./lib/reserva-confirmada";
import { firmaContexto } from "./mila-chat";

type Env = Record<string, string | undefined>;

async function props(a: MilaArma, copy: MilaChatCopy, lang: FichaLang, whatsappHref: string, secreto: string): Promise<MilaChatProps> {
  const contexto = milaArmaContexto(a);
  const resumen = [a.titulo, a.fecha && longDayIn(a.fecha, lang), a.personas && peopleIn(a.personas.adultos, a.personas.ninos, lang)].filter(Boolean).join(" · ");
  return { copy, compra: { contexto, firma: await firmaContexto(secreto, contexto) }, resumen, whatsappHref };
}

// REQ-11807
export async function milaArmaFicha({ ficha: f, slug, query, ayuda, env, host }: { ficha: Pick<FichaModel, "title" | "lang" | "options">; slug: string; query: Query; ayuda: AdvisorLinkView | null; env: Env; host: string | null }): Promise<MilaChatProps | null> {
  const secreto = env.MILA_AVISOS_SECRET;
  if (ayuda?.kind !== "mila" || !secreto || !milaArmaOn(env, host)) return null;
  const p = leerPrefill(query, f);
  return props({ slug, titulo: f.title, fecha: p.fecha, personas: p.adultos ? { adultos: p.adultos, ninos: p.ninos ?? 0 } : null }, milaArmaCopy(f.lang), f.lang, ayuda.href, secreto);
}

// REQ-11808
export async function milaArmaGracias({ reserva: r, lang, whatsappHref, env, host }: { reserva: Pick<ReservaEnLineaDatos, "tripTitle" | "date" | "adults" | "children" | "infants">; lang: FichaLang; whatsappHref: string | null; env: Env; host: string | null }): Promise<MilaChatProps | null> {
  const secreto = env.MILA_AVISOS_SECRET;
  if (!whatsappHref || !secreto || !milaArmaOn(env, host)) return null;
  return props({ titulo: r.tripTitle, fecha: r.date, personas: { adultos: r.adults, ninos: r.children + r.infants }, reservado: true }, milaGraciasCopy(lang), lang, whatsappHref, secreto);
}
