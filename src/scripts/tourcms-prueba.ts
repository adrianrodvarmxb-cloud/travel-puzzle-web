// REQ-11174: prueba de la integración con TourCMS en el canal de prueba 3930 de Palisis (paso 3 de su correo del 9 dic 2026).
// Uso (local, con la clave SOLO en tu terminal; nunca en el chat ni en el repo):
//   EXTIME_TOURCMS_ENABLED=true TOURCMS_AGENT_ID=<id> TOURCMS_API_KEY=<clave> EXTIME_TOURCMS_CHANNEL_ID=3930 \
//     npx tsx src/scripts/tourcms-prueba.ts [tourId=107] [fecha=YYYY-MM-DD] [rate=r1]
// REQ-12492: TARIFAS="r1:1,r2:1" mezcla tipos de pasajero. Sin fecha dada, busca el primer día con cupo (hasta un año).
// Hace: límite de llamadas → productos del canal → Show Tour → disponibilidad → reserva temporal → confirma → cancela por API.
// REQ-12435: con DEJAR_CONFIRMADA=true la reserva confirmada NO se cancela.
// REQ-12471: con CANCELAR_RESERVA=<referencia> solo cancela esa reserva y termina.
// Solo corre contra el canal 3930 (pruebas): con otro canal se niega, para no reservar en la cuenta real de Extime.
import { createTourcmsApi } from "../tourcms/api";
import { TOURCMS_TEST_CHANNEL_ID, tourcmsConfig } from "../tourcms/lib/config";
import { cancelarPrueba, cancelarReservaPrueba, clientesDePrueba, pickComponent, tarifasDePrueba } from "../tourcms/lib/booking-flow";
import { tarifasDeShowTour } from "../tourcms/lib/compra";
import { textoPases } from "../booking/lib/pases";

// REQ-11187: 2 personas por omisión para ver un código por pasajero
const PAX = Math.max(1, Number(process.env.PAX ?? 2) || 2);

async function main() {
  const config = tourcmsConfig(process.env as Record<string, string | undefined>);
  if (!config) throw new Error("Falta EXTIME_TOURCMS_ENABLED=true, TOURCMS_AGENT_ID, TOURCMS_API_KEY o EXTIME_TOURCMS_CHANNEL_ID");
  if (config.channelId !== TOURCMS_TEST_CHANNEL_ID) throw new Error(`Este script solo corre en el canal de prueba ${TOURCMS_TEST_CHANNEL_ID}`);
  const [tourArg = "107", dateArg, rate = "r1"] = process.argv.slice(2);
  const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  let date = dateArg ?? dia(30);
  const rates = tarifasDePrueba(process.env.TARIFAS, { rate, pax: PAX });
  const total = Object.values(rates).reduce((a, b) => a + b, 0);
  const api = createTourcmsApi({ config, fetch });

  if (process.env.CANCELAR_RESERVA) { // REQ-12471
    const res = await cancelarReservaPrueba(api, config.channelId, process.env.CANCELAR_RESERVA);
    console.log("Cancelación de la reserva de prueba:", res);
    if (res.kind === "error") process.exit(1);
    return;
  }

  if (process.env.VER_RESERVA) { // REQ-12493: solo lectura de reservas ya hechas («77400,77403»).
    for (const id of process.env.VER_RESERVA.split(",")) {
      const show = await api.showBooking(id.trim());
      console.log(`Reserva ${id.trim()}:`, JSON.stringify(show.pases), "\n" + textoPases(show.pases).join("\n"));
    }
    return;
  }

  console.log("1. Límite de llamadas:", JSON.stringify(await api.rateLimitStatus()).slice(0, 200));
  console.log("2. Productos del canal:", JSON.stringify(await api.listTours()).slice(0, 300));
  const tourShow = await api.showTour(Number(tourArg));
  console.log("3. Show Tour:", JSON.stringify(tourShow).slice(0, 300));
  // REQ-11174: tarifas completas (datos de demo del canal 3930) para guardarlas como fixture real (lección M4).
  console.log("3b. Tarifas (new_booking):", JSON.stringify((tourShow.tour as Record<string, unknown> | undefined)?.new_booking ?? null));
  let comps = await api.checkAvailability({ tourId: Number(tourArg), date, rates });
  for (let n = 31; !dateArg && !comps.length && n <= 365; n++) comps = await api.checkAvailability({ tourId: Number(tourArg), date: (date = dia(n)), rates });
  console.log(`4. Disponibilidad ${date}:`, comps.length, "componentes");
  const comp = pickComponent(comps) ?? comps[0];
  if (!comp) return console.log("Sin disponibilidad ese día; prueba otra fecha. Fechas del producto:", JSON.stringify(await api.datesAndDeals(Number(tourArg))).slice(0, 2500));
  const start = await api.startBooking({ totalCustomers: total, agentRef: `TP-PRUEBA-${Date.now()}`, components: [{ componentKey: comp.componentKey }], customers: clientesDePrueba(Object.entries(rates).flatMap(([id, n]) => Array.from({ length: n }, () => tarifasDeShowTour(tourShow).find((t) => t.rateId === id)?.agecat ?? "a"))) });
  console.log("5. Reserva temporal:", start);
  if (start.kind !== "held") return;
  const commit = await api.commitBooking(start.bookingId);
  console.log("6. Confirmación:", JSON.stringify(commit, null, 1));
  if (commit.kind === "error") return console.log("Borrando la temporal:", await api.deleteTemporaryBooking(start.bookingId));
  // REQ-11187: códigos por pasajero y pases por URL en el modelo común
  const show = await api.showBooking(start.bookingId);
  console.log("6b. Show Booking (pases):", JSON.stringify(show, null, 1));
  console.log("6c. Texto para el cliente:\n" + textoPases(show.pases).join("\n"));
  if (!cancelarPrueba(commit.kind, process.env.DEJAR_CONFIRMADA === "true")) return console.log(`7. SIN CANCELAR (REQ-12435): reserva ${start.bookingId} queda confirmada en el canal ${config.channelId}, fecha ${date}`);
  console.log("7. Cancelación por API:", await api.cancelBooking(start.bookingId, "Prueba de integración Travel Puzzle"));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
