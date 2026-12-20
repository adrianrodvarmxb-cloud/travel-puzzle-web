/**
 * REQ-11699 · Prueba de punta a punta de la Transfers API de Hotelbeds en su ambiente de PRUEBA (api.test.hotelbeds.com:
 * reservas no reales, sin cobro). Prueba 1 de la certificación por omisión: hotel ATLAS 5643 → aeropuerto IATA CIA, solo
 * salida: disponibilidad → reserva → detalle → cancelación simulada → cancelación (5 de las 50 llamadas diarias).
 * No imprime netos, llaves ni datos de pasajeros: solo forma, estados y referencias (el repo y sus registros son públicos).
 * Uso: HOTELBEDS_TRANSFERS_API_KEY=… HOTELBEDS_TRANSFERS_SECRET=… npx tsx src/scripts/hotelbeds-traslados.ts [DESDE] [HASTA] [YYYY-MM-DD] [CANCELAR]
 * CANCELAR = referencia de una reserva de prueba que quedó abierta: solo la cancela (simulación y cancelación).
 *   DESDE/HASTA como TIPO:CÓDIGO (ATLAS:5643, IATA:CIA, PORT:277, STATION:930).
 */
import { createHotelbedsTransfersApi } from "../hotelbeds/api";
import { pedidoReservaTraslado, resultadoCancelacionTraslado, resultadoReservaTraslado, rutaDisponibilidadTraslado, serviciosTraslado, type TipoLugar } from "../hotelbeds/lib/traslados";
import { forma, masDias } from "./hotelbeds-comun";

function lugar(v: string) {
  const [tipo, codigo] = v.split(":");
  return { tipo: tipo as TipoLugar, codigo: codigo ?? "" };
}

async function main() {
  const desde = lugar(process.argv[2] || "ATLAS:5643");
  const hasta = lugar(process.argv[3] || "IATA:CIA");
  const fecha = process.argv[4] || masDias(new Date().toISOString().slice(0, 10), 60);
  const cancelarRef = process.argv[5] || "";
  const api = createHotelbedsTransfersApi({ apiKey: process.env.HOTELBEDS_TRANSFERS_API_KEY ?? "", secret: process.env.HOTELBEDS_TRANSFERS_SECRET ?? "", fetch });
  if (cancelarRef) return cancelarReserva(api, cancelarRef);

  const disp = await api.disponibilidad(rutaDisponibilidadTraslado({ desde, hasta, ida: `${fecha}T12:15:00`, adultos: 2 }));
  console.log("1. Disponibilidad (forma):", JSON.stringify(forma(disp)));
  const servicios = serviciosTraslado(disp);
  // La prueba 1 pide un servicio con hora de recogida por confirmar; si no hay, el primero.
  const s = servicios.find((x) => x.revisarHoraRecogida) ?? servicios[0];
  if (!s) throw new Error("Sin traslados para esa ruta y fecha");
  console.log("   servicio", s.tipo, s.direccion, "hora de recogida por confirmar:", s.revisarHoraRecogida, "extras:", s.extras);

  const terminal = (hasta.tipo === "ATLAS" || hasta.tipo === "GPS" ? desde.tipo : hasta.tipo) as "IATA" | "STATION" | "PORT";
  const reserva = resultadoReservaTraslado(await api.reservar(pedidoReservaTraslado({
    rateKeys: [s.rateKey], terminal, direccion: s.direccion === "ARRIVAL" ? "ARRIVAL" : "DEPARTURE",
    codigoTransporte: terminal === "STATION" ? "TR1234" : terminal === "PORT" ? "CR1234" : "XR1234",
    clientReference: `TP${Date.now().toString(36)}`.toUpperCase(), ...(terminal === "PORT" ? { naviera: "Prueba" } : {}),
  })));
  console.log("2. Reserva:", reserva.kind, reserva.kind === "confirmed" ? reserva.reference : reserva.code);
  if (reserva.kind !== "confirmed") process.exit(1);

  // El ambiente de prueba puede tardar en ver la reserva recién hecha (run 50652849479: 500): un reintento; si sigue sin verla, se cancela igual.
  try {
    console.log("3. Detalle de la reserva (forma):", JSON.stringify(forma(await conReintento(() => api.detalleReserva(reserva.reference)))));
  } catch (e) {
    console.log("3. Detalle de la reserva: no disponible:", (e as Error).message);
  }
  await cancelarReserva(api, reserva.reference);
}

type Api = ReturnType<typeof createHotelbedsTransfersApi>;

async function conReintento<T>(f: () => Promise<T>): Promise<T> {
  try { return await f(); } catch { await new Promise((r) => setTimeout(r, 5000)); return f(); }
}

async function cancelarReserva(api: Api, reference: string) {
  const sim = await conReintento(() => api.cancelar(reference, true));
  console.log("4. Cancelación simulada (forma):", JSON.stringify(forma(sim)));
  console.log("   resultado:", resultadoCancelacionTraslado(sim, true).kind);
  const can = resultadoCancelacionTraslado(await api.cancelar(reference, false), false);
  console.log("5. Cancelación:", can.kind, can.kind === "error" ? can.code : can.reference);
  if (can.kind !== "cancelled") process.exit(1);
}

main().catch((e) => {
  console.error("FALLÓ:", (e as Error).message);
  process.exit(1);
});
