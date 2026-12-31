/**
 * REQ-12457 · `extra_fields` de Travelzee (traslados, datos de vuelo): se leen y se devuelven en el checkout con los
 * mismos nombres, como pide su documentación. Puro.
 */
import { z } from "zod";

const campoSchema = z.object({
  title: z.string().min(1),
  inputs: z.array(z.object({ name: z.string().min(1), options: z.array(z.object({ name: z.string(), supplement: z.coerce.number().catch(0) })).catch([]) })),
});
export type CampoExtra = z.output<typeof campoSchema>;
export type ValoresExtra = Record<string, Record<string, string>>;

// REQ-12457
export function leerExtras(crudo: unknown): CampoExtra[] {
  return Array.isArray(crudo) ? crudo.flatMap((x) => { const p = campoSchema.safeParse(x); return p.success ? [p.data] : []; }) : [];
}

// REQ-12457
export function extrasDeCheckout(basketElementId: number, campos: CampoExtra[], valores: ValoresExtra) {
  let suplemento = 0;
  const extra_fields = campos.map((c) => ({
    basket_element_id: basketElementId,
    title: c.title,
    inputs: c.inputs.map(({ name, options }) => {
      const value = valores[c.title]?.[name]?.trim();
      if (!value) throw new Error(`Falta «${name}» de ${c.title}`);
      if (options.length) {
        const opcion = options.find((o) => o.name === value);
        if (!opcion) throw new Error(`Opción inválida en «${name}» de ${c.title}`);
        suplemento += opcion.supplement;
      }
      // Su ejemplo de checkout manda las fechas como DD/MM/AAAA.
      return { name, value: value.replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3/$2/$1") };
    }),
  }));
  return { extra_fields, suplemento };
}
