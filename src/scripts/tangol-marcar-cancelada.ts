/**
 * REQ-11455 (INC-036): deja CANCELLED en la base del sitio una reserva de Tangol que ya se canceló con Tangol, SIN
 * llamar a Tangol (ni GetBookingDetails ni CancelBooking). Sirve cuando la consulta de Tangol falla (500) y la
 * cancelación ya consta por otra vía (corrida anterior con «00 CancelBooking OK»). Solo escribe los archivos SQL; el
 * workflow los ejecuta con `wrangler d1 execute --remote`. No toca la solicitud (TripRequest) ni el dinero.
 * Uso: REFERENCIA=SOL-… CONFIRMACION=OX… npx tsx src/scripts/tangol-marcar-cancelada.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { sqlMarcarCanceladaPruebaReal } from "@/tangol/lib/prueba-real";

// REQ-11455
const referencia = (process.env.REFERENCIA ?? "").trim();
const confirmacion = (process.env.CONFIRMACION ?? "").trim() || null;
const sql = sqlMarcarCanceladaPruebaReal({ referencia, confirmacion });
if (!sql) {
  console.error("Referencia o confirmación con formato inválido: no se arma SQL.");
  process.exit(1);
}
mkdirSync("tmp/prueba-real", { recursive: true });
writeFileSync("tmp/prueba-real/marcar-cancelada.sql", `${sql.update}\n`);
writeFileSync("tmp/prueba-real/verificar.sql", `${sql.verificar}\n`);
console.log(`Sin llamar a Tangol: se marcará CANCELLED la reserva de ${referencia}${confirmacion ? ` (${confirmacion})` : ""}.`);
console.log(sql.update);
