/** Puro · REQ-12289: la eSIM de Holafly para cada canal (carrito, ficha, correos, Mi reserva). No vende Cuba. */
import { transportCardIn } from "@/destinations/lib/transport-copy";
import { DEFAULT_REGISTRY } from "./registry";

export function holaflyPara(country: string | null | undefined, lang: string): { title: string; url: string } | null {
  const e = DEFAULT_REGISTRY.find((x) => x.id === "holafly");
  if (!e?.hubUrl || (country ?? "").slice(0, 2).toUpperCase() === "CU") return null;
  const t = transportCardIn({ id: e.id, title: e.title, description: e.description, chargedByLabel: "", price: null, label: "" } as Parameters<typeof transportCardIn>[0], lang);
  // La ficha no habla de descuentos (decisión 19): solo título y liga.
  return { title: t.title, url: e.hubUrl };
}
