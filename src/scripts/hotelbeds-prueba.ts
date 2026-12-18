/**
 * REQ-10966 · Prueba de punta a punta de la Hotel Booking API de Hotelbeds en su ambiente de PRUEBA
 * (api.test.hotelbeds.com: reservas no reales, sin cobro). Los casos que pide la certificación:
 * estado → disponibilidad → checkrates (si la tarifa es RECHECK) → reserva → cancelación simulada → cancelación.
 * Usa 5 o 6 de las 50 llamadas diarias del ambiente de evaluación.
 * No imprime netos, llaves ni datos de pasajeros: solo forma, estados y referencias (el repo y sus registros son públicos).
 * Uso: HOTELBEDS_API_KEY=… HOTELBEDS_SECRET=… npx tsx src/scripts/hotelbeds-prueba.ts [DESTINO] [YYYY-MM-DD]
 */
import { createHotelbedsApi } from "../hotelbeds/api";
import { pedidoDisponibilidad, pedidoReserva, tarifasPorHotel, resultadoCancelacion, resultadoReserva, tarifaRevisada } from "../hotelbeds/lib/flujo";

function masDias(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Forma de una respuesta sin valores: llaves y tipos, para guardar fixtures reales sin montos. */
function forma(v: unknown, depth = 0): unknown {
  if (Array.isArray(v)) return v.length ? [forma(v[0], depth + 1), `…${v.length}`] : [];
  if (v && typeof v === "object" && depth < 6) return Object.fromEntries(Object.entries(v).filter(([k]) => k !== "auditData").map(([k, x]) => [k, forma(x, depth + 1)]));
  return typeof v;
}

async function main() {
  const destino = process.argv[2] ?? "PMI";
  const checkIn = process.argv[3] ?? masDias(new Date().toISOString().slice(0, 10), 60);
  const api = createHotelbedsApi({ apiKey: process.env.HOTELBEDS_API_KEY ?? "", secret: process.env.HOTELBEDS_SECRET ?? "", fetch });

  console.log("1. Estado:", JSON.stringify(await api.status()).slice(0, 200));

  const disp = await api.disponibilidad(pedidoDisponibilidad({ checkIn, checkOut: masDias(checkIn, 1), adultos: 2, destino }));
  console.log("2. Disponibilidad (forma):", JSON.stringify(forma(disp)));
  const tarifas = tarifasPorHotel(disp, 3);
  if (!tarifas.length) throw new Error(`Sin tarifas en ${destino} para ${checkIn}`);
  // Hasta 3 hoteles: el ambiente de prueba a veces responde SYSTEM_ERROR para un hotel concreto.
  let reserva: ReturnType<typeof resultadoReserva> = { kind: "error", code: "sin_intento" };
  for (const tarifa of tarifas) {
    console.log("   hotel", tarifa.hotelCode, "recheck", tarifa.recheck, "políticas de cancelación", tarifa.cancelacion.length);
    let rateKey = tarifa.rateKey;
    if (tarifa.recheck) {
      const rev = await api.checkrates(rateKey);
      console.log("3. Checkrates (forma):", JSON.stringify(forma(rev)));
      const k = tarifaRevisada(rev);
      if (!k) continue;
      rateKey = k;
    } else console.log("3. Checkrates: no hace falta (BOOKABLE)");
    const respReserva = await api.reservar(
      pedidoReserva({
        rateKey,
        titular: { name: "Prueba", surname: "Travelpuzzle" },
        pasajeros: [{ name: "Prueba", surname: "Travelpuzzle" }, { name: "Segunda", surname: "Travelpuzzle" }],
        clientReference: `TP${Date.now().toString(36)}`.toUpperCase(), // Hotelbeds acepta máximo 20 caracteres
        remark: "Reserva de prueba de integración",
      }),
    );
    reserva = resultadoReserva(respReserva);
    console.log("4. Reserva:", reserva.kind, reserva.kind === "confirmed" ? reserva.reference : reserva.code);
    if (reserva.kind === "confirmed") break;
    console.log("   mensaje de Hotelbeds:", (respReserva as { error?: { message?: string } }).error?.message ?? "(sin mensaje)");
  }
  if (reserva.kind !== "confirmed") process.exit(1);

  const sim = await api.cancelar(reserva.reference, "SIMULATION");
  console.log("5. Cancelación simulada (forma):", JSON.stringify(forma(sim)));
  console.log("   resultado:", resultadoCancelacion(sim, "SIMULATION").kind);

  const can = resultadoCancelacion(await api.cancelar(reserva.reference, "CANCELLATION"), "CANCELLATION");
  console.log("6. Cancelación:", can.kind, can.kind === "error" ? can.code : can.reference);
  if (can.kind !== "cancelled") process.exit(1);
}

main().catch((e) => {
  console.error("FALLÓ:", (e as Error).message);
  process.exit(1);
});
