/**
 * REQ-11562 · Respuestas de ejemplo de la API de Travelzee (Eurowelcome), copiadas de su documentación pública
 * (apidev.travelzee.com/docs, leída el 18-12-2026), recortadas a los campos que usamos; la canasta usa la banda «double» (pax_included 2), el caso que su documentación describe para el checkout. Se reemplazan por respuestas
 * reales del ambiente de desarrollo en cuanto corra src/scripts/eurowelcome-prueba.ts con credenciales (lección M4).
 */
export const TARIFAS_EJEMPLO = {
  status: "successful",
  data: {
    pax_notes: { single: "", double: "", twin: "" },
    rates: [
      { date: "2024-05-12", hour: null, pax_available: 30, prices: { single: 3395, double: 5120, twin: 5150 }, currency: "GBP" },
      { date: "2024-05-26", hour: null, pax_available: 30, prices: { single: 3395, double: 5120, twin: 5150 }, currency: "GBP" },
    ],
  },
} as const;

export const CANASTA_EJEMPLO = {
  status: "successful",
  data: {
    total_price: 3535,
    gross_total_price: 3928,
    currency: "€",
    id: 1,
    requires_confirmation: true,
    credit_suitable: true,
    items: [
      {
        basket_element_id: 1,
        activity_url: "three-countries-of-britain-tour---9-days-bht-",
        date: "21/07/2024",
        hour: null,
        pax: [{ name: "double", amount: 1, price: 3535, gross_price: 3928, pax_included: 2 }],
        pax_information_required: ["name", "surname", "title"],
        extra_fields: [],
      },
    ],
  },
} as const;
