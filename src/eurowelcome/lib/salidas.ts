/**
 * REQ-12460 · GET /activities/:url/rates → salidas que se pueden ofrecer ahora. Solo precio público (`prices`);
 * `net_prices` no se lee. Puro y tolerante: la tarifa que no cuadra se descarta sola.
 */
import { z } from "zod";

const MONEDA: Record<string, "GBP" | "EUR"> = { "£": "GBP", "€": "EUR", GBP: "GBP", EUR: "EUR" };

const tarifaSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hour: z.string().nullable().catch(null),
  pax_available: z.coerce.number().int().positive(),
  prices: z.record(z.string(), z.number().positive()),
  currency: z.string(),
});
const respuestaSchema = z.object({ status: z.literal("successful"), data: z.object({ rates: z.array(z.unknown()) }) });

export interface SalidaConPrecio {
  fecha: string;
  hora: string | null;
  lugares: number;
  precios: Record<string, number>;
  moneda: "GBP" | "EUR";
}

// REQ-12460
export function leerSalidas(resp: unknown, { ahora, corteHoras }: { ahora: Date; corteHoras: number }): SalidaConPrecio[] {
  const p = respuestaSchema.safeParse(resp);
  if (!p.success) return [];
  const limite = ahora.getTime() + corteHoras * 3_600_000;
  return p.data.data.rates
    .flatMap((crudo) => {
      const t = tarifaSchema.safeParse(crudo);
      if (!t.success) return [];
      const r = t.data;
      const moneda = MONEDA[r.currency];
      if (!moneda || Date.parse(`${r.date}T${r.hour ?? "00:00"}Z`) < limite) return [];
      return [{ fecha: r.date, hora: r.hour, lugares: r.pax_available, precios: r.prices, moneda }];
    })
    .sort((a, b) => `${a.fecha} ${a.hora ?? ""}`.localeCompare(`${b.fecha} ${b.hora ?? ""}`));
}
