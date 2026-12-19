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

/**
 * REQ-11669, REQ-11670 · Forma REAL de producción (api.travelzee.com, corrida 50421561503 del 19-12-2026): mismos campos y
 * tipos que devolvió el proveedor; los valores son inventados (el repo es público: sin precios ni netos reales).
 * Difiere de su documentación: `pax_available` llega como texto, las bandas son adult/child y la actividad trae category_id y op_lang.
 */
export const TARIFAS_PRODUCCION = {
  status: "successful",
  data: {
    pax_notes: { adult: "", child: "" },
    rates: [
      { date: "2027-03-01", hour: null, pax_available: "0", prices: { adult: 100, child: 80 }, currency: "GBP", net_prices: { adult: 90, child: 72 } },
      { date: "2027-03-08", hour: null, pax_available: "12", prices: { adult: 100, child: 80 }, currency: "GBP", net_prices: { adult: 90, child: 72 } },
    ],
  },
} as const;

export const ACTIVIDADES_PRODUCCION = {
  status: "successful",
  data: [
    {
      activity_id: 101, category_id: 3, name: "Londres Panorámico", url: "londres-panoramico-ew",
      short_description: "<p>Recorrido por <strong>Londres</strong>.</p>", description: "<p>Largo</p>",
      city: "Londres", country: "Inglaterra", cut_off: 24, duration: 240, hotel_nights: 0, disabled_people: 0, children_allowed: 1,
      min_price: 50, currency: "£", status: 2, external_checkout: null, main_image: "https://images.eurowelcome.co.uk/a.jpg",
      image_external: 1, total_reviews: 0, stars_average: null, pax_information_required: 1, op_lang: "es",
      duration_detail: { days: 0, hours: 4, minutes: 0 }, activity_type: "excursion",
    },
    {
      activity_id: 102, category_id: 1, name: "Tesoros de Escocia", url: "tesoros-de-escocia-",
      short_description: "", description: "", city: "Edimburgo", country: "Escocia", cut_off: 72, duration: 10080, hotel_nights: 7,
      disabled_people: 1, children_allowed: 0, min_price: 1500, currency: "€", status: 2, external_checkout: null, main_image: "",
      image_external: 0, total_reviews: 3, stars_average: 4.5, pax_information_required: 1, op_lang: "es",
      duration_detail: { days: 8, hours: 0, minutes: 0 }, activity_type: "tour",
    },
    { activity_id: 103, name: "Externa", url: "externa", status: 2, external_checkout: "https://otro.example/reserva", activity_type: "activity", currency: "£", min_price: 10, country: "Francia", city: "París" },
    { activity_id: 104, name: "Sin aprobar", url: "sin-aprobar", status: 1, external_checkout: null, activity_type: "tour", currency: "£", min_price: 10, country: "Irlanda", city: "Dublín" },
    { name: "Registro roto sin url" },
  ],
} as const;
