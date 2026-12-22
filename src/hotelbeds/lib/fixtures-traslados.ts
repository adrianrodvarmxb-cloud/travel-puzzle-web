/**
 * REQ-11699 · Respuestas de ejemplo de la Transfers API de Hotelbeds (transfer-api 1.0), copiadas (recortadas) de su
 * documentación (developer.hotelbeds.com, leída el 20-12-2026). Datos públicos, no de nuestra cuenta; se reemplazan por
 * respuestas reales del ambiente de prueba en cuanto corra src/scripts/hotelbeds-traslados.ts (lección M4).
 */
export const TRA_DISPONIBILIDAD_EJEMPLO = {
  search: { language: "en", departure: { date: "2026-05-08", time: "10:00:00" }, occupancy: { adults: 2, children: 0, infants: 0 } },
  services: [{
    id: 0, serviceId: "1396587", direction: "ARRIVAL", transferType: "SHARED",
    vehicle: { code: "SH", name: "Shuttle" }, category: { code: "STND", name: "Standard" },
    pickupInformation: { date: "2026-05-08", time: "10:00:00", pickup: { checkPickup: { mustCheckPickupTime: true, url: "www.checkpickup.com", hoursBeforeConsulting: 24 } } },
    minPaxCapacity: 1, maxPaxCapacity: 99, price: { totalAmount: 24.28, netAmount: null, currencyId: "EUR" },
    rateKey: "ARRIVAL|IATA|BCN|ATLAS|57|2026-05-08|10:00|2026-05-08|10:00|2~0~0||99|||||102|SHRD||SH|STND|24.28||||39|57|SIMPLE|05647ed1a1a937656c3daa69fd7d350c|1396587|T|bfmghpcvn9jkxqcwnsfsbpn4|2026-02-03|12:40",
    cancellationPolicies: [{ amount: 24.28, from: "2026-05-07T10:00:00", utcOffset: "+02:00", currencyId: "EUR", isForceMajeure: null }],
    extras: [{ amount: 8.81, type: "Extra Suitcase", code: "T06" }],
  }],
} as const;

export const TRA_RESERVA_EJEMPLO = {
  bookings: [{
    reference: "102-20100194", creationDate: "2026-02-03T12:54:52", status: "CONFIRMED",
    modificationsPolicies: { cancellation: true, modification: true },
    transfers: [{ id: 1, status: "CONFIRMED", transferType: "PRIVATE", transferDetails: [{ type: "FLIGHT", direction: "ARRIVAL", code: "XR1234", companyName: null }], vouchers: null }],
    clientReference: "AGENCIES REFERENCE", supplier: { name: "HOTELBEDS SPAIN, S.L.U", vatNumber: "ESB28916765" },
    totalAmount: 37.35, totalNetAmount: 37.35, pendingAmount: 37.35, currency: "EUR",
  }],
} as const;
