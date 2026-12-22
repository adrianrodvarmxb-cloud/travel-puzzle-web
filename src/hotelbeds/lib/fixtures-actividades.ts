/**
 * REQ-11698 · Respuestas de ejemplo de la Activities API de Hotelbeds (activity-api 3.0), ARMADAS con la tabla de campos
 * de su documentación (developer.hotelbeds.com, leída el 20-12-2026): la documentación no trae un JSON completo de
 * disponibilidad ni de detalle. La reserva sigue su ejemplo de «reconfirm». Datos públicos, no de nuestra cuenta; se
 * reemplazan por respuestas reales del ambiente de prueba en cuanto corra src/scripts/hotelbeds-actividades.ts (lección M4).
 */
export const ACT_DISPONIBILIDAD_EJEMPLO = {
  pagination: { itemsPerPage: 100, page: 1, totalItems: 2 },
  activities: [
    {
      code: "E-E10-PF2SHOW", name: "Tablao Palacio de Flamenco - Show 2", currency: "EUR",
      modalities: [{ code: "DALIMENU", name: "Dalí menu and show", amountUnitType: "PAX",
        rates: [{ rateCode: "GENERIC", rateDetails: [{ rateKey: "4qnr135lvuucjm653fb50aj352", operationDates: [{ from: "2027-02-10", to: "2027-02-10", cancellationPolicies: [] }], totalAmount: { amount: 130 } }] }] }],
    },
    { code: "E-E10-SINTARIFA", name: "Sin tarifa", currency: "EUR", modalities: [{ code: "X", name: "x", rates: [] }] },
  ],
} as const;

export const ACT_DETALLE_EJEMPLO = {
  activity: {
    code: "E-E10-A1AANO0485", name: "Actividad con preguntas", currency: "EUR",
    modalities: [{
      code: "QUESTIONS", name: "Con preguntas", questions: [{ code: "HOTEL", text: "Hotel name", required: true }],
      rates: [{ rateCode: "GENERIC", rateDetails: [{
        rateKey: "dtl-ratekey-1", sessions: [{ code: "MORNING", name: "Morning" }],
        operationDates: [{ from: "2027-02-10", to: "2027-02-10", cancellationPolicies: [{ dateFrom: "2027-02-09T00:00:00", amount: 65 }] }],
        totalAmount: { amount: 130 },
      }] }],
    }],
  },
} as const;

export const ACT_RESERVA_EJEMPLO = {
  operationId: "ACTRTR-BOOKINGReconfirm-rair2pu6d8ehli9q73s29aq847",
  booking: {
    creationDate: "2016-03-22T17:07:19.776", reference: "102-6112608", status: "CONFIRMED", currency: "EUR",
    activities: [{ status: "CONFIRMED", activityReference: "102-6112608-1", vouchers: [{ url: "https://example.invalid/voucher.pdf", mimeType: "application/pdf" }] }],
  },
} as const;
