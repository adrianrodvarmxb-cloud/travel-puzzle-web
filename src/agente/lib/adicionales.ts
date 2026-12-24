/** REQ-12287 / REQ-12290: los complementos del sitio con su liga para Mila; uno nuevo en el registro llega solo. */
import { buildRegistryAdapters } from "@/cart/adapters";
import type { CartItemType } from "@/cart/lib/item";
import { DEFAULT_REGISTRY } from "@/companions/lib/registry";

export interface Adicionales { regla: string; opciones: { nombre: string; que: string; detalle: string; enlace: string }[] }

const REGLA = "Complementos de aliados. Ofrece como máximo uno y solo si encaja con el viaje, con su liga tal cual. Se compra y se paga con el aliado, aparte de la reserva; no inventes precios.";

export const ADICIONALES: Adicionales = {
  regla: REGLA,
  opciones: DEFAULT_REGISTRY.filter((e) => e.hubAction === "deeplink" && e.hubUrl).map((e) => ({ nombre: e.provider, que: e.title, detalle: e.description, enlace: e.hubUrl! })),
};

/** Los fijos más los que venden en el destino (la liga por ciudad o país del carrito) y los traslados del sitio. */
export async function adicionalesDe(f: { country: { code: string }; city: { slug: string; name: string } }, base: string): Promise<Adicionales> {
  const adapters = buildRegistryAdapters(DEFAULT_REGISTRY, { whatsapp: null, citiesFor: async () => [] });
  const country = f.country.code.toUpperCase();
  const porDestino = await Promise.all(DEFAULT_REGISTRY.map(async (e) => {
    if (e.hubUrl || e.adapter === "request") return null;
    const type = (e.category === "etias" ? "visa" : e.category) as CartItemType;
    const hit = (await adapters[e.id]?.search({ type, cityCode: `${country}-${f.city.slug}`, cityName: f.city.name, country, date: "", people: { adults: 1, children: 0 }, itemId: e.id }).catch(() => []))?.[0];
    // Kiwitaxi no da liga sin fecha ni aeropuerto: su buscador está en /traslados.
    const enlace = e.id === "kiwitaxi" ? `${base}/traslados` : (hit as { url?: string } | undefined)?.url;
    return enlace ? { nombre: e.provider, que: e.title, detalle: e.description, enlace } : null;
  }));
  return { regla: REGLA, opciones: [...ADICIONALES.opciones.filter((o) => !(o.nombre === "Holafly" && country === "CU")), ...porDestino.filter((x) => x !== null)] };
}
