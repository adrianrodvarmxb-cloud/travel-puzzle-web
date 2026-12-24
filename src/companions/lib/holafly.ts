/** Puro · REQ-12289: la eSIM de Holafly para cada canal (carrito, ficha, correos, Mi reserva). No vende Cuba. */
import { transportCardIn } from "@/destinations/lib/transport-copy";
import { DEFAULT_REGISTRY } from "./registry";

// Quién cobra, como las demás tarjetas (REQ-108).
const NOTA: Record<string, string> = { es: "Reservas y pagas en Holafly", en: "You book and pay with Holafly", pt: "Você reserva e paga na Holafly", fr: "Vous réservez et payez chez Holafly", de: "Buchen und bezahlen bei Holafly", it: "Prenoti e paghi con Holafly" };

export function holaflyPara(country: string | null | undefined, lang: string): { title: string; url: string; nota: string } | null {
  const e = DEFAULT_REGISTRY.find((x) => x.id === "holafly");
  if (!e?.hubUrl || (country ?? "").slice(0, 2).toUpperCase() === "CU") return null;
  const t = transportCardIn({ id: e.id, title: e.title, description: e.description, chargedByLabel: "", price: null, label: "" } as Parameters<typeof transportCardIn>[0], lang);
  // La ficha no habla de descuentos (decisión 19): solo título y liga.
  return { title: t.title, url: e.hubUrl, nota: NOTA[lang] ?? NOTA.en };
}
