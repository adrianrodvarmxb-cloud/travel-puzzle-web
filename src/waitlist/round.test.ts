import { describe, expect, it } from "vitest";
import { runWaitlistRound, type RoundDeps } from "./round";
import { createWaitlistRepo } from "./repo";
import { sqliteWaitlist } from "./testing/sqlite-db";
import { hashToken } from "./lib/token";

const T0 = new Date("2027-01-10T12:00:00Z");
type Mail = { to: string; subject: string; text: string };

function setup() {
  const db = sqliteWaitlist();
  const add = (id: string, min: number, o: Record<string, unknown> = {}) => {
    const v = { producto: "981", fecha: "2027-01-20", hora: "10:00", adultos: 1, email: `${id}@x.mx`, whatsapp: null, estado: "waiting", expiresAt: null, ...o };
    const at = new Date(T0.getTime() - min * 60_000).toISOString();
    db.raw.prepare(`INSERT INTO "WaitlistEntry" ("id","proveedor","producto","fecha","hora","titulo","adultos","nombre","email","whatsapp","estado","expiresAt","createdAt","updatedAt")
      VALUES (?, 'freetour', ?, ?, ?, 'Free tour', ?, 'Ana', ?, ?, ?, ?, ?, ?)`).run(id, v.producto, v.fecha, v.hora, v.adultos, v.email, v.whatsapp, v.estado, v.expiresAt, at, at);
  };
  const mails: Mail[] = [];
  let n = 0;
  const deps = (o: Partial<RoundDeps> = {}): RoundDeps => ({
    repo: createWaitlistRepo(db), seats: async () => 1, correo: async (m) => { mails.push(m as Mail); }, token: () => `${"t".repeat(42)}${++n}`.slice(-43).padStart(43, "t"),
    now: T0, siteUrl: "https://travelpuzzle.com.mx/", ...o,
  });
  const estado = () => Object.fromEntries((db.raw.prepare(`SELECT "id","estado" FROM "WaitlistEntry" ORDER BY "id"`).all() as { id: string; estado: string }[]).map((r) => [r.id, r.estado]));
  return { db, add, mails, deps, estado };
}

describe("REQ-11409: ronda de la lista de espera", () => {
  it("REQ-11409: con un lugar libre avisa por correo al primero en llegar, con enlace de 2 h; los demás siguen esperando", async () => {
    const { add, mails, deps, estado, db } = setup();
    add("b", 10); add("a", 30);
    const s = await runWaitlistRound(deps());
    expect(s).toMatchObject({ grupos: 1, ofertas: 1, correos: 1, errores: 0 });
    expect(estado()).toEqual({ a: "offered", b: "waiting" });
    expect(mails.map((m) => m.to)).toEqual(["a@x.mx"]);
    const tok = mails[0].text.match(/lista-de-espera\/([A-Za-z0-9_-]{43})/)![1];
    const fila = db.raw.prepare(`SELECT "expiresAt","tokenHash","ofertas","avisos" FROM "WaitlistEntry" WHERE "id"='a'`).all()[0] as Record<string, unknown>;
    expect(fila).toMatchObject({ expiresAt: "2027-01-10T14:00:00.000Z", tokenHash: await hashToken(tok), ofertas: 1 });
    expect(JSON.parse(String(fila.avisos))).toEqual([{ canal: "email", resultado: "enviado", at: T0.toISOString() }]);
  });
  it("REQ-11409: sin lugares no avisa a nadie; la oferta vigente aparta su lugar y no se repite", async () => {
    const { add, mails, deps } = setup();
    add("a", 30); add("b", 10);
    expect(await runWaitlistRound(deps({ seats: async () => 0 }))).toMatchObject({ ofertas: 0, correos: 0 });
    await runWaitlistRound(deps());
    await runWaitlistRound(deps({ now: new Date(T0.getTime() + 60 * 60_000) }));
    expect(mails.map((m) => m.to)).toEqual(["a@x.mx"]);
  });
  it("REQ-11409: pasadas las 2 h sin pagar, la oferta vence y el lugar pasa al siguiente", async () => {
    const { add, mails, deps, estado } = setup();
    add("a", 30); add("b", 10);
    await runWaitlistRound(deps());
    const s = await runWaitlistRound(deps({ now: new Date(T0.getTime() + 2 * 3600_000 + 1) }));
    expect(s).toMatchObject({ vencidas: 1, ofertas: 1 });
    expect(estado()).toEqual({ a: "expired", b: "offered" });
    expect(mails.map((m) => m.to)).toEqual(["a@x.mx", "b@x.mx"]);
  });
  it("REQ-11409: sin WhatsApp conectado, quien solo dejó WhatsApp no recibe oferta ni aparta lugar", async () => {
    const { add, mails, deps, estado } = setup();
    add("a", 30, { email: null, whatsapp: "525550000001" }); add("b", 10);
    await runWaitlistRound(deps());
    expect(estado()).toEqual({ a: "waiting", b: "offered" });
    expect(mails.map((m) => m.to)).toEqual(["b@x.mx"]);
  });
  it("REQ-11409: con WhatsApp conectado avisa por los dos canales y lo anota", async () => {
    const { add, deps, db } = setup();
    add("a", 30, { whatsapp: "525550000001" });
    const wa: string[] = [];
    const s = await runWaitlistRound(deps({ whatsapp: async (e) => { wa.push(`${e.whatsapp} ${e.reservarUrl.slice(0, 44)} oferta ${e.oferta}`); return true; } }));
    expect(s).toMatchObject({ correos: 1, whatsapps: 1 });
    expect(wa).toEqual(["525550000001 https://travelpuzzle.com.mx/lista-de-espera/ oferta 1"]);
    expect(JSON.parse(String((db.raw.prepare(`SELECT "avisos" FROM "WaitlistEntry"`).all()[0] as { avisos: string }).avisos)).map((x: { canal: string }) => x.canal)).toEqual(["email", "whatsapp"]);
  });
  it("REQ-11409: si el correo falla queda anotado como error y la ronda sigue; un evento caído no tumba las demás fechas", async () => {
    const { add, deps } = setup();
    add("a", 30); add("c", 20, { producto: "777" });
    const s = await runWaitlistRound(deps({ correo: async () => { throw new Error("Resend 500"); }, seats: async (p) => { if (p === "777") throw new Error("API caída"); return 1; } }));
    expect(s).toMatchObject({ grupos: 2, ofertas: 1, correos: 0, errores: 2 });
  });
  it("REQ-11409: lo de fechas que ya terminaron se cierra y ya no se revisa; el grupo que no cabe deja pasar al siguiente", async () => {
    const { add, mails, deps, estado } = setup();
    add("viejo", 60, { fecha: "2027-01-08" });
    add("grande", 30, { adultos: 3 }); add("chico", 10);
    const s = await runWaitlistRound(deps({ seats: async () => 2 }));
    expect(s.cerradas).toBe(1);
    expect(estado()).toEqual({ chico: "offered", grande: "waiting", viejo: "expired" });
    expect(mails.map((m) => m.to)).toEqual(["chico@x.mx"]);
  });
  it("REQ-11984: si ningún canal sale, la fila vuelve a «waiting», sin enlace vivo, y avisa al PO una sola vez", async () => {
    const { add, deps, estado, db } = setup();
    add("a", 30);
    const avisos: string[] = [];
    const d = deps({ correo: async () => { throw new Error("Resend 500"); }, avisarPO: async (x) => { avisos.push(x.texto); } });
    expect(await runWaitlistRound(d)).toMatchObject({ ofertas: 1, errores: 1 });
    expect(estado()).toEqual({ a: "waiting" });
    expect(db.raw.prepare(`SELECT "tokenHash","expiresAt" FROM "WaitlistEntry"`).all()[0]).toMatchObject({ tokenHash: null, expiresAt: null });
    await runWaitlistRound(d);
    expect(avisos).toHaveLength(1);
  });
  it("REQ-11984: al tercer intento fallido deja vencer esa oferta para no atorar la fila", async () => {
    const { add, deps, estado } = setup();
    add("a", 30); add("b", 10);
    const avisos: string[] = [];
    const d = deps({ correo: async (m) => { if ((m as Mail).to === "a@x.mx") throw new Error("dirección rechazada"); }, avisarPO: async (x) => { avisos.push(x.asunto); } });
    for (let i = 0; i < 3; i++) await runWaitlistRound(d);
    expect(estado()).toEqual({ a: "offered", b: "waiting" });
    expect(avisos).toHaveLength(2);
    await runWaitlistRound(deps({ now: new Date(T0.getTime() + 2 * 3600_000 + 1) }));
    expect(estado()).toEqual({ a: "expired", b: "offered" });
  });
  it("REQ-11984: un WhatsApp que no sale y sin correo también devuelve la fila; si el correo sí salió, la oferta se queda", async () => {
    const { add, deps, estado } = setup();
    add("a", 30, { email: null, whatsapp: "525550000001" });
    expect(await runWaitlistRound(deps({ whatsapp: async () => false }))).toMatchObject({ ofertas: 1, errores: 1 });
    expect(estado()).toEqual({ a: "waiting" });
    add("b", 40, { whatsapp: "525550000002" });
    await runWaitlistRound(deps({ whatsapp: async () => false }));
    expect(estado()).toEqual({ a: "waiting", b: "offered" });
  });
});
