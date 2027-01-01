import { describe, expect, it } from "vitest";
import { joinWaitlist, type JoinDeps } from "./join";
import { createWaitlistRepo } from "./repo";
import { sqliteWaitlist } from "./testing/sqlite-db";

const now = new Date("2027-01-10T12:00:00Z");
const body = { proveedor: "freetour", producto: "981", tour: "55", fecha: "2027-01-20", hora: "10:00", lenguaTour: "Spanish", adultos: 2, nombre: "Ana López", email: "ana@x.mx" };
const lleno = { isAvailable: true, availableAdultPlaces: 0, availableChildrenPlaces: 0 };

function deps(over: Partial<JoinDeps> = {}) {
  const db = sqliteWaitlist();
  let n = 0;
  const d: JoinDeps = { repo: createWaitlistRepo(db), event: async () => lleno, title: async () => "Free tour por el Centro", now, id: () => `w${++n}`, ...over };
  return { d, db };
}
const rows = (db: ReturnType<typeof sqliteWaitlist>) => db.raw.prepare(`SELECT "id","titulo","estado","whatsapp","extra" FROM "WaitlistEntry"`).all();

describe("REQ-11408: anotarse en la lista de espera", () => {
  it("REQ-11408: con la fecha llena, lo anota esperando, con el título del catálogo y sin mandar nada", async () => {
    const { d, db } = deps();
    expect(await joinWaitlist(body, d)).toEqual({ ok: true, status: "created" });
    expect(rows(db)).toEqual([{ id: "w1", titulo: "Free tour por el Centro", estado: "waiting", whatsapp: null, extra: '{"tour":"55","lenguaTour":"Spanish"}' }]);
  });
  it("REQ-11408 REQ-12490: el mismo correo en la misma fecha no se repite, y la respuesta no lo delata", async () => {
    const { d, db } = deps();
    await joinWaitlist(body, d);
    expect(await joinWaitlist({ ...body, email: "ANA@x.mx" }, d)).toEqual({ ok: true, status: "created" });
    expect(rows(db)).toHaveLength(1);
  });
  it("REQ-12490: una anotación falsa con grupo enorme no bloquea la real: gana el grupo más chico", async () => {
    const { d, db } = deps();
    await joinWaitlist({ ...body, adultos: 20, menores: 20 }, d);
    await joinWaitlist(body, d);
    await joinWaitlist({ ...body, adultos: 20 }, d);
    expect(db.raw.prepare(`SELECT "adultos","menores" FROM "WaitlistEntry"`).all()).toEqual([{ adultos: body.adultos, menores: 0 }]);
  });
  it("REQ-11408: si hay lugar para su grupo no lo anota (que reserve); evento inexistente, 404; fecha pasada, cerrada", async () => {
    expect(await joinWaitlist(body, deps({ event: async () => ({ ...lleno, availableAdultPlaces: 5 }) }).d)).toEqual({ ok: false, status: 409, code: "has_seats" });
    expect(await joinWaitlist(body, deps({ event: async () => null }).d)).toEqual({ ok: false, status: 404, code: "not_found" });
    expect(await joinWaitlist({ ...body, fecha: "2027-01-05" }, deps().d)).toEqual({ ok: false, status: 409, code: "closed" });
  });
  it("REQ-11408: datos malos, 400; el honeypot responde bien pero no guarda", async () => {
    const { d, db } = deps();
    expect(await joinWaitlist({ ...body, email: "x" }, d)).toEqual({ ok: false, status: 400, code: "invalid" });
    expect(await joinWaitlist({ ...body, sitio: "http://spam" }, d)).toEqual({ ok: true, status: "created" });
    expect(rows(db)).toHaveLength(0);
  });
  it("REQ-11408: sin título en el catálogo usa uno genérico; con WhatsApp aceptado guarda el número normalizado", async () => {
    const { d, db } = deps({ title: async () => null });
    await joinWaitlist({ ...body, aceptaWhatsapp: true, whatsapp: "555 000 0001" }, d);
    expect(rows(db)[0]).toMatchObject({ titulo: "Tu tour", whatsapp: "525550000001" });
  });
});
