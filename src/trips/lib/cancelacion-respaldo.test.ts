import { ALTA_PROVEEDORES } from "@/proveedores/lib/publicacion";
import { describe, expect, it } from "vitest";
import { politicaConRespaldo, policyNote, policySummary, policyText } from "./cancel-policy";
import { politicaEnTexto } from "@/reservas-proveedor/lib/voucher";
import { fichaCancellation } from "@/ficha/adapters/trip";
import { tripCopy } from "./copy";
import { hoursFromPolicyText } from "@/ficha/lib/cancellation";

const EXOTIC = { type: "custom" as const, tiers: [{ daysBefore: 29, refundPct: 100 }, { daysBefore: 21, refundPct: 75 }, { daysBefore: 0, refundPct: 0 }] };
const INCA = { type: "custom" as const, tiers: [{ daysBefore: 62, refundPct: 100 }, { daysBefore: 16, refundPct: 70 }, { daysBefore: 0, refundPct: 0 }] };
const FCH = { type: "custom" as const, tiers: [{ daysBefore: 46, refundPct: 100 }, { daysBefore: 0, refundPct: 0 }] };
const tag = (p: Parameters<typeof policySummary>[0]) => policyText(policySummary(p), tripCopy("es"));

function proveedorBigBus(): string { return ALTA_PROVEEDORES.find((a) => a.id === "big-bus-tours")!.agencyIds[0]; }

describe("REQ-11465: la cancelación junto al precio solo dice «gratis» con el respaldo del acuerdo de cada proveedor", () => {
  it("REQ-11465: Exotic e Inca suman el colchón de 24 h de su acuerdo (30 y 63 días)", () => {
    expect(tag(politicaConRespaldo(EXOTIC, { tripId: "exe-to7", agencyId: "ag-exe" }))).toBe("Cancelación gratuita hasta 30 días antes");
    expect(tag(politicaConRespaldo(INCA, { tripId: "iwp-lim-01", agencyId: "ag-iwp" }))).toBe("Cancelación gratuita hasta 63 días antes");
  });
  it("REQ-11465: Fantástica China regular y Extime sin colchón (su acuerdo no lo pide)", () => {
    expect(tag(politicaConRespaldo(FCH, { tripId: "fch-fch-r1", agencyId: "ag-fch" }))).toBe("Cancelación gratuita hasta 46 días antes");
    expect(tag(politicaConRespaldo({ type: "standard", tiers: [] }, { tripId: "ext-vam", agencyId: "ag-ext" }))).toBe("Cancelación gratuita hasta 24 h antes");
  });
  it("REQ-11465: «Ver política» donde el sin cargo depende de la reserva (vuelos internos, Gran Lujo, Machu Picchu, fuera del anexo)", () => {
    for (const [tripId, agencyId, p] of [["exe-tob9", "ag-exe", EXOTIC], ["fch-fch-l01", "ag-fch", FCH], ["iwp-mp-01", "ag-iwp", INCA], ["ext-pbt", "ag-ext", { type: "standard" as const, tiers: [] as { daysBefore: number; refundPct: number }[] }]] as const) {
      expect(tag(politicaConRespaldo(p, { tripId, agencyId }))).toBe("Ver política de cancelación");
    }
  });
  it("REQ-11465: Sri Lanka (SRI8) usa la tabla de India, con colchón", () => {
    expect(tag(politicaConRespaldo({ type: "custom", tiers: [{ daysBefore: 22, refundPct: 100 }, { daysBefore: 0, refundPct: 0 }] }, { tripId: "exe-sri8", agencyId: "ag-exe" }))).toBe("Cancelación gratuita hasta 30 días antes");
  });
  it("REQ-11465: del texto del proveedor (API) solo cuenta un plazo que dice gratis o sin cargo", () => {
    expect(hoursFromPolicyText("Gratis Hasta 48hs Antes")).toBe(48);
    expect(hoursFromPolicyText("Cancelación sin cargo hasta 7 días antes")).toBe(168);
    expect(hoursFromPolicyText("Reembolso del 50 % hasta 48 h antes")).toBeNull();
    expect(hoursFromPolicyText("Cambios sin costo hasta 24 h; cancelación no reembolsable")).toBeNull();
  });
});

describe("REQ-11465: Big Bus (PO, 16-12-2026: «Gratis hasta 24 h»)", () => {
  it("REQ-11465: el «none» del import pasa a gratis hasta 24 h", () => {
    expect(tag(politicaConRespaldo({ type: "none", tiers: [] }, { tripId: "bbt-nyc", agencyId: "ag-bbt" }))).toBe("Cancelación gratuita hasta 24 h antes");
    // Id real de Big Bus en producción (registro de publicación), no el del archivo de carga
    expect(tag(politicaConRespaldo({ type: "none", tiers: [] }, { tripId: "bbt-au-m01-029", agencyId: proveedorBigBus() }))).toBe("Cancelación gratuita hasta 24 h antes");
  });
});

describe("REQ-12349: la cancelación «según los servicios» sale en el idioma del cliente", () => {
  it("REQ-12349: comprobante y ficha la dicen en los 6 idiomas, sin caer al inglés ni al español", () => {
    const pol = politicaConRespaldo(EXOTIC, { tripId: "exe-tob9", agencyId: "ag-exe" });
    const idiomas = ["es", "en", "pt", "fr", "de", "it"] as const;
    const comprobante = idiomas.map((l) => politicaEnTexto(pol, l).join(" "));
    const ficha = idiomas.map((l) => fichaCancellation(EXOTIC, l, { tripId: "exe-tob9", agencyId: "ag-exe" })!.text);
    expect(new Set(comprobante).size).toBe(6);
    expect(new Set(ficha).size).toBe(6);
    expect(comprobante[2]).toMatch(/^O reembolso depende/);
    expect(policyNote({ note: "Nota propia", noteEn: "Own note" }, "fr")).toBe("Own note");
  });
});
