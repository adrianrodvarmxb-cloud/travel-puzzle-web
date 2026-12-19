/**
 * REQ-11562 · Prueba de punta a punta de la API de Travelzee (Eurowelcome) en su modo de DESARROLLO
 * (apidev.travelzee.com, sin datos reales): login → actividades → tarifas → canasta → checkout → reserva → cancelación.
 * Prueba hasta 10 actividades y salta las que piden campos extra (traslados, vuelos) o datos que esta ola no captura.
 * No imprime precios, netos, credenciales ni tokens (el repo y sus registros son públicos).
 * Uso: EUROWELCOME_USER=… EUROWELCOME_PASSWORD=… npx tsx src/scripts/eurowelcome-prueba.ts [YYYY-MM-DD]
 */
import { z } from "zod";
import { createTravelzeeApi, TRAVELZEE_PROD_BASE } from "../eurowelcome/api";
import { cuerpoCanasta, cuerpoCheckout, elegirTarifa, idDeCheckout, leerCanasta, leerReserva } from "../eurowelcome/lib/flujo";

const actividadesSchema = z.object({
  data: z.array(z.object({ url: z.string(), name: z.string(), status: z.number().optional(), external_checkout: z.string().nullable().optional() })),
});

async function main() {
  const desde = process.argv[2] ?? new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const api = createTravelzeeApi({ usuario: process.env.EUROWELCOME_USER ?? "", password: process.env.EUROWELCOME_PASSWORD ?? "", fetch });

  let respuesta: unknown;
  try {
    respuesta = await api.actividades();
  } catch (e) {
    console.log("Login de desarrollo rechazado:", (e as Error).message);
    // ¿Son las credenciales del portal de agentes? El portal entra por la API de producción: solo login y lectura del catálogo.
    const prod = createTravelzeeApi({ usuario: process.env.EUROWELCOME_USER ?? "", password: process.env.EUROWELCOME_PASSWORD ?? "", fetch, base: TRAVELZEE_PROD_BASE });
    const total = actividadesSchema.parse(await prod.actividades()).data.length;
    console.log(`Login de PRODUCCIÓN OK (credenciales del portal) · ${total} actividades en catálogo. No se reserva en producción.`);
    process.exit(1);
  }
  const lista = actividadesSchema.parse(respuesta).data.filter((a) => (a.status ?? 2) === 2 && !a.external_checkout);
  console.log("1. Login OK · actividades aprobadas sin checkout externo:", lista.length);

  for (const act of lista.slice(0, 10)) {
    const salida = elegirTarifa(await api.tarifas(act.url), desde);
    if (!salida) {
      console.log(`   ${act.url}: sin salidas desde ${desde}`);
      continue;
    }
    console.log(`2. ${act.url}: salida ${salida.date} ${salida.hour ?? ""} · bandas ${salida.bandas.join(", ")}`);
    const alta = (await api.agregarACanasta(cuerpoCanasta({ activity: act.url, date: salida.date, hour: salida.hour, bandas: salida.bandas, banda: salida.bandas[0], cantidad: 1 }))) as { data?: { basket_id?: number }; message?: string };
    const basketId = alta.data?.basket_id;
    if (!basketId) {
      console.log("   canasta rechazada:", alta.message ?? "sin id");
      continue;
    }
    const canasta = leerCanasta(await api.canasta(basketId));
    if (!canasta || canasta.tieneExtras || canasta.requeridos.some((f) => !["name", "surname", "title"].includes(f))) {
      console.log("   se salta: pide campos extra o datos que esta ola no captura", canasta?.requeridos ?? []);
      continue;
    }
    console.log(`3. Canasta ${basketId}: ${canasta.lugares.length} lugar(es), crédito suficiente: ${canasta.creditSuitable}`);
    const pasajeros = canasta.lugares.map((_, i) => ({ name: i ? "Segunda" : "Prueba", surname: "Travelpuzzle", title: "Ms" as const }));
    const checkout = await api.checkout(cuerpoCheckout(canasta, { name: "Prueba", surname: "Travelpuzzle", email: "comercial@travelpuzzle.com.mx", phone: "+52 0000000000" }, pasajeros));
    const bookingId = idDeCheckout(checkout);
    if (!bookingId) throw new Error(`Checkout rechazado: ${JSON.stringify(checkout).slice(0, 200)}`);
    console.log("4. Reserva", bookingId, "estado:", leerReserva(await api.reserva(bookingId))?.estado);
    const cancel = (await api.cancelar(bookingId)) as { status?: string; message?: string };
    console.log("5. Cancelación:", cancel.status, cancel.message ?? "");
    const final = leerReserva(await api.reserva(bookingId));
    console.log("6. Estado final:", final?.estado);
    if (final?.estado !== "cancelada") process.exit(1);
    return;
  }
  throw new Error("Ninguna de las 10 actividades pudo reservarse en desarrollo");
}

main().catch((e) => {
  console.error("FALLÓ:", (e as Error).message);
  process.exit(1);
});
