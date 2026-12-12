/**
 * REQ-11345 · Cableado real de `revisarColgadas`: D1 (Prisma raw), la pasarela de Tangol (solo `getBookingDetails`) y el
 * aviso al PO (mismo canal que REQ-11252) + correo al equipo. Sin variable nueva: corre con TANGOL_RESERVA_AUTO_ENABLED.
 */
import type { ColgadasDeps } from "./colgadas";
import { tangolBookingInput } from "./lib/booking-input";

type Raw = { $queryRawUnsafe<T>(q: string, ...v: unknown[]): Promise<T>; $executeRawUnsafe(q: string, ...v: unknown[]): Promise<number> };

// REQ-11345
export async function colgadasDepsFromEnv(env: Record<string, string | undefined>): Promise<ColgadasDeps> {
  const [{ getPrisma }, { createTangolApi }, { tangolConfig }, { settleDeps, avisarPODesdeEnv }] = await Promise.all([
    import("@/lib/prisma"), import("./api"), import("./lib/config"), import("../payments/deps"),
  ]);
  const config = tangolConfig(env);
  const api = config ? createTangolApi({ config, fetch }) : null;
  const prisma = getPrisma();
  const raw = prisma as unknown as Raw;
  const sd = settleDeps();
  return {
    enabled: env.TANGOL_RESERVA_AUTO_ENABLED === "true" && api !== null,
    now: new Date(),
    listReserving: () => raw.$queryRawUnsafe<{ uuid: string; updatedAt: string }[]>(
      `SELECT "uuid", CAST("updatedAt" AS TEXT) AS "updatedAt" FROM "OctoBooking" WHERE "provider" = 'tangol' AND "status" = 'RESERVING' LIMIT 50`),
    async loadInput(ref) {
      const r = await prisma.tripRequest.findUnique({ where: { ref }, select: { ref: true, kind: true, date: true, optionId: true, optionName: true, adults: true, children: true, infants: true, email: true, phone: true, hotel: true, comments: true, language: true, notes: true } });
      return r ? tangolBookingInput(r) : null;
    },
    getBookingDetails: (p) => api!.getBookingDetails(p),
    marcar: async (uuid, status, supplierReference) => (await raw.$executeRawUnsafe(
      `UPDATE "OctoBooking" SET "status" = ?, "supplierReference" = ?, "updatedAt" = CURRENT_TIMESTAMP WHERE "uuid" = ? AND "provider" = 'tangol' AND "status" = 'RESERVING'`,
      status, supplierReference, uuid)) > 0,
    async avisar(asunto, texto) {
      await sd.sendTeam({ subject: asunto, text: texto, html: `<p>${texto.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]!))}</p>` }).catch((e) => console.error("[tangol-colgadas] equipo:", (e as Error).message));
      await avisarPODesdeEnv(asunto, texto);
    },
  };
}
