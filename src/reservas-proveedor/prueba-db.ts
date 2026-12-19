// Solo pruebas · REQ-11263…11267: D1 de mentira con SQLite real (node:sqlite) y la migración 0041 aplicada, para que el
// SQL del repo se pruebe de verdad (sin mocks que oculten la lógica).
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import type { DbReservas } from "./repo";

type Stmt = { all: (...v: unknown[]) => unknown[]; run: (...v: unknown[]) => { changes: number | bigint } };
type Sqlite = { exec: (s: string) => void; prepare: (s: string) => Stmt };

export function dbDePrueba(): { db: DbReservas; sql: Sqlite } {
  const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (p: string) => Sqlite };
  const sql = new DatabaseSync(":memory:");
  sql.exec(`CREATE TABLE "Proveedor"("id" TEXT PRIMARY KEY, "nombre" TEXT NOT NULL, "agencyId" TEXT, "idioma" TEXT NOT NULL DEFAULT 'es',
    "contacto" TEXT NOT NULL DEFAULT '', "zonaHoraria" TEXT NOT NULL DEFAULT 'America/Mexico_City', "updatedAt" TEXT NOT NULL DEFAULT '')`);
  sql.exec(`CREATE TABLE "Trip"("id" TEXT PRIMARY KEY, "agencyId" TEXT, "slug" TEXT, "cities" TEXT DEFAULT '[]',
    "includes" TEXT DEFAULT '[]', "excludes" TEXT DEFAULT '[]', "cancellation" TEXT DEFAULT '{"type":"standard"}', "visaInfo" TEXT DEFAULT '')`); // REQ-11372, REQ-11385
  sql.exec(`CREATE TABLE "Agency"("id" TEXT PRIMARY KEY, "name" TEXT, "email" TEXT DEFAULT '')`); // REQ-11379
  sql.exec(`CREATE TABLE "Payment"("id" TEXT PRIMARY KEY, "requestId" TEXT, "status" TEXT, "amountCentavos" INTEGER, "checkoutUrl" TEXT DEFAULT '', "expiresAt" TEXT, "createdAt" TEXT, "paidAt" TEXT)`); // REQ-11371
  sql.exec(`CREATE TABLE "TripRequest"("id" TEXT PRIMARY KEY, "ref" TEXT UNIQUE, "tripId" TEXT, "tripTitle" TEXT, "optionName" TEXT, "date" TEXT,
    "endDate" TEXT, "time" TEXT DEFAULT '', "adults" INTEGER, "children" INTEGER DEFAULT 0, "infants" INTEGER DEFAULT 0, "firstName" TEXT,
    "lastName" TEXT, "email" TEXT DEFAULT '', "phone" TEXT DEFAULT '', "hotel" TEXT DEFAULT '', "language" TEXT DEFAULT 'es',
    "childAges" TEXT DEFAULT '[]', "comments" TEXT DEFAULT '', "status" TEXT DEFAULT 'held', "notes" TEXT DEFAULT '')`); // REQ-11370, REQ-11385, REQ-11348, REQ-11349
  sql.exec(readFileSync("migrations/0041_reserva_solicitud.sql", "utf8"));
  const db: DbReservas = {
    all: async <T,>(q: string, ...v: unknown[]) => sql.prepare(q).all(...v) as T[],
    run: async (q: string, ...v: unknown[]) => Number(sql.prepare(q).run(...v).changes),
  };
  return { db, sql };
}

/** Un viaje de Exotic Escapes (agencia ag-exotic) con su solicitud SOL-20261211-ABCD; el proveedor en el modo pedido. */
// REQ-11303: el fixture lleva una fuente de prueba que autoriza su canal y su buzón (sin fuente válida no se pide nada).
// Es solo dato de prueba: en la config real Exotic aún no confirmó su buzón de reservas (config-inicial.ts).
export function sembrar(sql: Sqlite, p: { reservaModo?: string; aprobadasPrevias?: number; canal?: string | null; date?: string; idioma?: string; fuente?: Record<string, unknown> | null } = {}) {
  const canal = p.canal === undefined ? "correo" : p.canal;
  const fuente = p.fuente === undefined
    ? { tipo: "correo_acordado", referencia: "fuente de prueba: correo acordado ficticio del fixture", fecha: "2026-11-19", canal: canal ?? "correo", correos: ["spain@exoticescapes.co.in"] }
    : p.fuente;
  sql.prepare(`INSERT INTO "Proveedor" ("id","nombre","agencyId","idioma","contacto","zonaHoraria") VALUES ('exotic-escapes','Exotic Escapes','ag-exotic',?,'+91 98 0000 0000 (Raj)','Asia/Kolkata')`).run(p.idioma ?? "es");
  sql.prepare(`UPDATE "Proveedor" SET "canalReserva"=?, "correoReservas"='spain@exoticescapes.co.in', "plazoHoras"=48, "datosObligatorios"='["nombres","pasaporte"]', "reservaModo"=?, "aprobadasPrevias"=?, "fuenteReserva"=?`)
    .run(canal, p.reservaModo ?? "apagado", p.aprobadasPrevias ?? 0, fuente ? JSON.stringify(fuente) : null);
  sql.prepare(`INSERT INTO "Trip" ("id","agencyId","slug","cities") VALUES ('trip-1','ag-exotic','rajastan-8-dias','["Jaipur","Udaipur"]')`).run();
  sql.prepare(`INSERT INTO "TripRequest" ("id","ref","tripId","tripTitle","optionName","date","time","adults","children","firstName","lastName","email","phone","hotel")
    VALUES ('req-1','SOL-20261211-ABCD','trip-1','Rajastán 8 días','Privado',?,'09:00',2,1,'Ana','Pérez','ana@example.com','5550000000','Hotel Taj')`).run(p.date ?? "2027-03-10");
}

/** REQ-11664: cobroAuto=1 con ficha lista (convenio firmado de prueba con tramos), como exige repo.cobroAuto. */
export function activarCobroAuto(sql: Sqlite) {
  const fuente = { tipo: "convenio_firmado", referencia: "fuente de prueba: convenio firmado ficticio del fixture", fecha: "2026-11-19", canal: "correo", correos: ["spain@exoticescapes.co.in"] };
  const terminos = { cancelacion: "prueba", cambios: "prueba", pago: "prueba", politica: { type: "custom", tiers: [{ daysBefore: 7, refundPct: 100 }, { daysBefore: 0, refundPct: 0 }] } };
  sql.prepare(`UPDATE "Proveedor" SET "cobroAuto"=1, "fuenteReserva"=?, "terminosReserva"=?`).run(JSON.stringify(fuente), JSON.stringify(terminos));
}
