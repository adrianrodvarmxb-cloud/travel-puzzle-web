// REQ-11331: fichas de Destino Colombia alineadas con lo que definió el proveedor (PO, 12-12-2026: «Sí, corregir y publicar»).
//   npx vitest run src/trips/lib/destinocolombia-fichas.test.ts
import { EDITADO } from "./editado";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { policyLines, policyNote, policySummary, policyText, type CancellationPolicy } from "./cancel-policy";
import { tripCopy } from "./copy";
import { taxNotes } from "./tax-notice";
import { buildFieldPatchSql, PATCHABLE_FIELDS } from "./field-patch";
import { cancellationSchema, tripInputSchema } from "../schemas/trip";
import { evaluarPolitica, textoPolitica } from "@/agente/lib/politica";
import { decidirGestion, type EntradaGestion } from "@/agente/lib/gestion";
import { tripToFicha, type TripInput } from "@/ficha/adapters/trip";
import { checkFicha } from "@/ficha/schemas/ficha";
import { panelView } from "@/ficha/lib/panel-view";
import { panelPlan } from "@/ficha/lib/panel-plan";
import { buildHeldCustomerEmail, buildPaidCustomerEmail, buildPaymentLinkEmail } from "@/payments/lib/email";
import fixture from "../../../tests/fixtures/trips/tas-mys-01-malasia-esencial.json";

type Bundle = { agency: { id: string; initials: string }; trips: { ref: string; trip: Record<string, unknown> & { cancellation: CancellationPolicy; excludes: string[]; importantInfo: string; minNoticeHours: number; itinerary: { title: string; text: string }[] } }[] };
const dco = JSON.parse(readFileSync("imports/destinocolombia-2026.json", "utf8")) as Bundle;
const NOTE = "Tours y traslados: sin cargo cancelando con 72 h o más de anticipación; con menos, sin reembolso. Hoteles: según la política de cada hotel, que te enviamos por escrito con la cotización, antes de pagar. Si no te presentas, no hay reembolso.";
const conNota: CancellationPolicy = { type: "custom", tiers: [], note: NOTE, noteEn: "Tours and transfers: free cancellation with 72 h or more notice." };

describe("REQ-11331: política de cancelación con nota del proveedor", () => {
  it("REQ-11331: con nota, el resumen es «parcial» y los renglones son la nota en el idioma del visitante", () => {
    expect(policySummary(conNota)).toEqual({ kind: "see" }); // REQ-11465 (antes «parcial»)
    expect(policyText(policySummary(conNota), tripCopy("es"))).toBe("Ver política de cancelación"); // REQ-11465
    expect(policyLines(conNota, tripCopy("es"), "es")).toEqual([NOTE]);
    expect(policyLines(conNota, tripCopy("en"), "en")).toEqual([conNota.noteEn]);
    expect(policyNote({ note: NOTE }, "fr")).toBe(NOTE); // sin inglés, la nota en español antes que nada
  });
  it("REQ-11331: sin nota, todo sigue igual (estándar, sin reembolso y tramos)", () => {
    const c = tripCopy("es");
    expect(policyLines({ type: "none", tiers: [] }, c, "es")).toEqual(["Sin reembolso."]);
    expect(policyLines({ type: "standard", tiers: [] }, c, "es")).toEqual([c.cancelStandard]);
    expect(policyLines({ type: "custom", tiers: [{ daysBefore: 10, refundPct: 50 }] }, c, "es")).toEqual(["10 días antes o más: 50 % de reembolso."]);
    expect(policySummary({ type: "custom", tiers: [], note: "  " })).toEqual({ kind: "none" });
  });
  it("REQ-11331: el esquema conserva la nota (la ficha y Mila la leen de la base) y acepta políticas sin ella", () => {
    expect(cancellationSchema.parse(conNota)).toEqual(conNota);
    expect(cancellationSchema.parse({ type: "none", tiers: [] })).toEqual({ type: "none", tiers: [] });
    expect(cancellationSchema.safeParse({ type: "custom", tiers: [], note: "x".repeat(601) }).success).toBe(false);
  });
  it("REQ-11331: la ficha única muestra la nota en Condiciones y la etiqueta corta junto al precio", () => {
    const base = (): TripInput => ({
      row: { ...(fixture as unknown as TripInput["row"]), cancellation: conNota },
      texts: { title: fixture.titleEs, summary: fixture.summaryEs, description: fixture.descriptionEs },
      gallery: fixture.images.map((im) => ({ url: `https://travelpuzzle.com.mx/img/${im.key}`, alt: im.alt })),
      city: { slug: "bogota", name: "Bogotá" }, country: { code: "CO", name: "Colombia" }, lang: "es",
      taxonomy: { tipo: { slug: "circuito", label: "Circuito" }, temas: [], atributos: [] }, format: "circuito", map: null, agencyName: "Agencia",
    });
    const f = tripToFicha(base());
    expect(f.cancellation).toEqual({ hours: null, text: NOTE, tag: "Ver política de cancelación" }); // REQ-11465
    expect(tripToFicha({ ...base(), lang: "en" }).cancellation?.text).toBe(conNota.noteEn);
    expect(checkFicha(f).ok).toBe(true);
    const v = panelView(f, panelPlan(f, { bookings: false, paidTours: false, directPurchase: false }), { visitorCountry: null, fx: null, whatsapp: "5215512345678", prefill: {}, milaEnabled: true, cartEnabled: true });
    expect(v.cancellation).toBe("Ver política de cancelación"); // REQ-11465
    expect(JSON.stringify(f)).not.toContain("No reembolsable");
  });
});

describe("REQ-11331: Mila con la nota del proveedor (regla del PO del 11-12-2026)", () => {
  const ahora = new Date("2026-12-12T18:00:00Z");
  it("REQ-11331: repite la nota y no calcula porcentaje; cambiar y cancelar dependen de servicios y hotel", () => {
    expect(textoPolitica(conNota)).toBe(NOTE);
    const e = evaluarPolitica(conNota, { date: "2027-03-10" }, ahora);
    expect(e.politica).toBe(NOTE);
    expect(e.segunProveedor).toBe(true);
    expect(e.cancelar.reembolsoPct).toBe(0);
    expect(e.cancelar.motivo).toMatch(/servicios y del hotel.*por escrito.*solo lo que el operador devuelva/);
    expect(e.cambiar).toMatchObject({ procede: false });
    expect(e.cambiar.motivo).toMatch(/servicios y del hotel.*por escrito/);
    expect(JSON.stringify(e)).not.toMatch(/\d+ ?%/);
  });
  it("REQ-11331: con cobro, cancelar pide confirmar primero; al confirmar, la devolución se pide por escrito sin porcentaje", () => {
    const base: EntradaGestion = {
      accion: "cancelar", solicitud: { id: "r1", ref: "SOL-1", status: "paid", date: "2027-03-10", endDate: null, time: "", tripTitle: "Colombia" },
      pagos: [{ id: "p1", status: "paid", amountCentavos: 100_000, paymentIntent: "pi_1", stripeSessionId: "cs_1" }], politica: conNota, reservaApi: null, ahora, dinero: true,
    };
    expect(decidirGestion(base)).toMatchObject({ ok: false, code: "no_procede" });
    const p = decidirGestion({ ...base, aceptaSinReembolso: true });
    expect(p).toMatchObject({ ok: true, tipo: "cancelar", reembolsoPct: 0, devolucion: { pct: 0, segunProveedor: true }, reembolsar: [] });
    if (p.ok && p.tipo === "cancelar") {
      expect(p.mensaje).toMatch(/cálculo por escrito/);
      expect(p.mensaje).not.toMatch(/no tiene devolución/);
    }
    expect(decidirGestion({ ...base, accion: "cambiar_fecha", nuevaFecha: "2027-03-20" })).toMatchObject({ ok: false, code: "no_procede" });
  });
});

describe("REQ-11331: corrección puntual de los campos nuevos", () => {
  it("REQ-11331: minNoticeHours, cancellation y excludes están en la lista cerrada y se escriben (JSON los dos últimos)", () => {
    expect(PATCHABLE_FIELDS).toEqual(expect.arrayContaining(["minNoticeHours", "cancellation", "excludes"]));
    const r = buildFieldPatchSql([{ ref: "PC-016", trip: { minNoticeHours: 72, cancellation: conNota, excludes: ["Propinas"] } }], "DCO", ["minNoticeHours", "cancellation", "excludes"], "ag-dco");
    expect(r.sql[0]).toBe(`UPDATE "Trip" SET "minNoticeHours"=72,"cancellation"='${JSON.stringify(conNota)}',"excludes"='["Propinas"]',${EDITADO} WHERE "id"='dco-pc-016' AND "agencyId"='ag-dco';`);
  });
  it("REQ-11331: rechaza formas inválidas antes de escribir", () => {
    expect(() => buildFieldPatchSql([{ ref: "X", trip: { minNoticeHours: "72" } }], "DCO", ["minNoticeHours"], "ag-dco")).toThrow(/minNoticeHours/);
    expect(() => buildFieldPatchSql([{ ref: "X", trip: { excludes: "nada" } }], "DCO", ["excludes"], "ag-dco")).toThrow(/excludes/);
    expect(() => buildFieldPatchSql([{ ref: "X", trip: { cancellation: { type: "otro", tiers: [] } } }], "DCO", ["cancellation"], "ag-dco")).toThrow(/cancellation/);
  });
  it("REQ-11331: con el archivo de Destino Colombia salen 10 UPDATE, uno por viaje, sin tocar precio, fotos, estado ni slug", () => {
    const r = buildFieldPatchSql(dco.trips, dco.agency.initials, ["minNoticeHours", "cancellation", "excludes", "importantInfo"], dco.agency.id);
    expect(r.sql).toHaveLength(10);
    expect(new Set(r.ids).size).toBe(10);
    expect(r.sql.join("\n")).not.toMatch(/"(priceFrom|options|images|status|slug|code)"=/);
  });
});

describe("REQ-11331: datos de las 10 fichas de Destino Colombia", () => {
  it("REQ-11331: 72 h de anticipación, la nota de cancelación (es/en) y pasan el esquema de carga con la nota", () => {
    expect(dco.trips).toHaveLength(10);
    for (const { trip } of dco.trips) {
      expect(trip.minNoticeHours).toBe(72);
      expect(trip.cancellation).toMatchObject({ type: "custom", tiers: [], note: NOTE });
      expect(trip.cancellation.noteEn).toMatch(/^Tours and transfers: free cancellation with 72 h/);
      expect(tripInputSchema.parse({ ...trip, images: [] }).cancellation.note).toBe(NOTE);
    }
  });
  it("REQ-11331: el aviso del IVA de hotel va en la información importante y es una nota de impuestos", () => {
    for (const { ref, trip } of dco.trips) {
      const notas = taxNotes(trip.importantInfo);
      expect(notas, ref).toHaveLength(1);
      expect(notas[0]).toMatch(/exentos del IVA del 19 % en hoteles.*sello migratorio.*Si Colombia elimina esa exención, el IVA lo pagas directamente en el hotel, aun con la reserva ya confirmada/);
    }
  });
  it("REQ-11331: «Impuestos de muelle» solo donde hay embarque desde Cartagena a las islas (PC-024 y PC-030)", () => {
    const conMuelle = dco.trips.filter((t) => t.trip.excludes.includes("Impuestos de muelle")).map((t) => t.ref);
    expect(conMuelle).toEqual(["PC-024", "PC-030"]);
    for (const t of dco.trips) {
      const islas = t.trip.itinerary.some((d) => /Cartagena – Isla/.test(d.title));
      expect(islas, t.ref).toBe(conMuelle.includes(t.ref));
    }
  });
});

describe("REQ-11331: la nota de impuestos de la ficha va en la confirmación al cliente", () => {
  const info = { ref: "TP-1", tripTitle: "Colombia", firstName: "Ana", kind: "total" as const, centavos: 100_000, logoUrl: "https://x/logo.png" };
  it("REQ-11331: solo los renglones que empiezan con «Impuestos» o «IVA»", () => {
    expect(taxNotes("Salidas diarias.\nImpuestos en Colombia (IVA de hotel): x.\nIVA aparte.\nNo incluye IVA")).toEqual(["Impuestos en Colombia (IVA de hotel): x.", "IVA aparte."]);
    expect(taxNotes("")).toEqual([]);
    expect(taxNotes(null)).toEqual([]);
  });
  it("REQ-11331: enlace de pago, tarjeta retenida y pago recibido llevan el bloque «Importante»; sin avisos, igual que antes", () => {
    const aviso = "Impuestos en Colombia (IVA de hotel): si se elimina la exención, lo pagas en el hotel.";
    for (const m of [buildPaymentLinkEmail({ ...info, avisos: [aviso] }, "https://checkout.stripe.com/x"), buildHeldCustomerEmail({ ...info, avisos: [aviso] }), buildPaidCustomerEmail({ ...info, avisos: [aviso] })]) {
      expect(m.html).toContain("data-avisos");
      expect(m.html).toContain("lo pagas en el hotel");
      expect(m.text).toContain(`Importante:\n${aviso}`);
    }
    expect(buildPaidCustomerEmail(info).html).not.toContain("data-avisos");
  });
});
