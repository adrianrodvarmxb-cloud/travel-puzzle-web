/**
 * REQ-11698 · Prueba de punta a punta de la Activities API de Hotelbeds en su ambiente de PRUEBA (api.test.hotelbeds.com:
 * reservas no reales, sin cobro). Casos de la certificación: disponibilidad → detalle → reserva → detalle de la reserva →
 * cancelación simulada → cancelación, con la mezcla de edades que piden (2 adultos y niños de 1 y 17).
 * Usa ~7 de las 50 llamadas diarias del ambiente de evaluación.
 * No imprime netos, llaves ni datos de pasajeros: solo forma, estados y referencias (el repo y sus registros son públicos).
 * Uso: HOTELBEDS_ACTIVITIES_API_KEY=… HOTELBEDS_ACTIVITIES_SECRET=… npx tsx src/scripts/hotelbeds-actividades.ts [DESTINO] [YYYY-MM-DD] [CODIGO] [CANCELAR]
 * CANCELAR = referencia de una reserva de prueba que quedó abierta: solo la cancela (simulación y cancelación).
 */
import { createHotelbedsActivitiesApi } from "../hotelbeds/api";
import {
  actividadesConTarifa, pedidoDetalleActividad, pedidoDisponibilidadActividades, pedidoReservaActividad,
  resultadoCancelacionActividad, resultadoReservaActividad, tarifaDeDetalle,
} from "../hotelbeds/lib/actividades";
import { forma, masDias } from "./hotelbeds-comun";

const EDADES = [30, 30, 17, 1];

async function main() {
  const destino = process.argv[2] || "BCN";
  const fecha = process.argv[3] || masDias(new Date().toISOString().slice(0, 10), 60);
  const codigo = process.argv[4] || "";
  const api = createHotelbedsActivitiesApi({ apiKey: process.env.HOTELBEDS_ACTIVITIES_API_KEY ?? "", secret: process.env.HOTELBEDS_ACTIVITIES_SECRET ?? "", fetch });

  const cancelarRef = process.argv[5] || "";
  if (cancelarRef) return cancelarReserva(api, cancelarRef);

  let codigos = codigo ? [codigo] : [];
  if (!codigos.length) {
    const disp = await api.disponibilidad(pedidoDisponibilidadActividades({ destino, desde: fecha, hasta: fecha, edades: EDADES }));
    console.log("1. Disponibilidad (forma):", JSON.stringify(forma(disp)));
    codigos = actividadesConTarifa(disp).slice(0, 3);
    if (!codigos.length) throw new Error(`Sin actividades con tarifa en ${destino} para ${fecha}`);
  } else console.log("1. Disponibilidad: se usa el código dado", codigo);

  let reserva: ReturnType<typeof resultadoReservaActividad> = { kind: "error", code: "sin_intento" };
  for (const code of codigos) {
    const det = await api.detalle(pedidoDetalleActividad({ code, desde: fecha, hasta: fecha, edades: EDADES }));
    console.log("2. Detalle", code, "(forma):", JSON.stringify(forma(det)));
    const tarifa = tarifaDeDetalle(det);
    if (!tarifa) continue;
    console.log("   sesión", tarifa.sesion ?? "(ninguna)", "preguntas", tarifa.preguntas.length);
    const resp = await api.reservar(pedidoReservaActividad({
      tarifa, edades: EDADES, clientReference: `TP${Date.now().toString(36)}`.toUpperCase(),
      respuestas: Object.fromEntries(tarifa.preguntas.map((q) => [q, "Prueba de integración"])),
    }));
    reserva = resultadoReservaActividad(resp);
    console.log("3. Reserva:", reserva.kind, reserva.kind === "confirmed" ? `${reserva.reference} · vale del proveedor: ${reserva.valeDelProveedor}` : reserva.code);
    if (reserva.kind === "confirmed") break;
    console.log("   mensaje de Hotelbeds:", (resp as { error?: { message?: string } }).error?.message ?? "(sin mensaje)");
  }
  if (reserva.kind !== "confirmed") process.exit(1);

  // El ambiente de prueba puede tardar en ver la reserva recién hecha: un reintento; si sigue sin verla, se cancela igual.
  try {
    console.log("4. Detalle de la reserva (forma):", JSON.stringify(forma(await conReintento(() => api.detalleReserva(reserva.reference)))));
  } catch (e) {
    console.log("4. Detalle de la reserva: no disponible:", (e as Error).message);
  }
  await cancelarReserva(api, reserva.reference);
}

type Api = ReturnType<typeof createHotelbedsActivitiesApi>;

async function conReintento<T>(f: () => Promise<T>): Promise<T> {
  try { return await f(); } catch { await new Promise((r) => setTimeout(r, 5000)); return f(); }
}

async function cancelarReserva(api: Api, reference: string) {
  const sim = await conReintento(() => api.cancelar(reference, "SIMULATION"));
  console.log("5. Cancelación simulada (forma):", JSON.stringify(forma(sim)));
  console.log("   resultado:", resultadoCancelacionActividad(sim, "SIMULATION").kind);
  const can = resultadoCancelacionActividad(await api.cancelar(reference, "CANCELLATION"), "CANCELLATION");
  console.log("6. Cancelación:", can.kind, can.kind === "error" ? can.code : can.reference);
  if (can.kind !== "cancelled") process.exit(1);
}

main().catch((e) => {
  console.error("FALLÓ:", (e as Error).message);
  process.exit(1);
});
