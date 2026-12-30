import { pagoCopyNuevo } from "@/cart/lib/pago-copy";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { filasTabla, fechaSinCargo, granLujoConTabla, notaTabla, textoTabla, vistaTabla } from "./gran-lujo";
import { politicaConRespaldo, policyLines } from "@/trips/lib/cancel-policy";
import { tripCopy } from "@/trips/lib/copy";
import { politicaDeViaje } from "@/cart/lib/politica-viaje";
import { conditionsView } from "@/ficha/lib/conditions-view";
import { fichaCancellation } from "@/ficha/adapters/trip";
import { agentView } from "@/ficha/lib/agent-view";
import { checkFicha } from "@/ficha/schemas/ficha";
import { fichaEjemplo } from "@/ficha/lib/fixtures";
import { TEXTO_AUTORIZACION_VERSION, resumenAutorizacion, type AutorizarDeps } from "@/cart/autorizar";
import { comprobanteAutorizacion } from "@/cart/lib/correos-cargo";
import { politicaAceptada, politicaEnTexto } from "@/reservas-proveedor/lib/voucher";

afterEach(() => vi.unstubAllEnvs());
const on = () => vi.stubEnv("GRAN_LUJO_TABLA_ON", "true");
const POL = { type: "custom" as const, tiers: [{ daysBefore: 45, refundPct: 75 }] };
const ids = { tripId: "fch-fch-l01", agencyId: "ag-fch" };

describe("Gran Lujo: tabla de cancelación", () => {
  it("REQ-12421: apagada, todo sigue como hoy", () => {
    expect(granLujoConTabla("fch-fch-l01")).toBe(false);
    expect(policyLines(politicaConRespaldo(POL, ids), tripCopy("es"), "es")[0]).toContain("el operador fija por escrito");
  });
  it("REQ-12421: encendida, solo las 9 Gran Lujo", () => {
    on();
    expect(granLujoConTabla("fch-fch-l09")).toBe(true);
    expect(granLujoConTabla("fch-fch-t01")).toBe(false);
  });
  it("REQ-12421: sin cargo durante 5 días hábiles (salta fin de semana y 1 de enero)", () => {
    expect(fechaSinCargo("2026-12-26")).toBe("2027-01-04");
    expect(fechaSinCargo("2026-12-25")).toBe("2027-01-04");
    expect(fechaSinCargo("2027-01-29")).toBe("2027-02-08"); // 1er lunes de febrero festivo
  });
  it("REQ-12421: filas con fecha y montos, como la captura aprobada", () => {
    expect(filasTabla({ hoy: "2026-12-26", llegada: "2027-06-15", totalMxn: 166149, lang: "es" })).toEqual([
      { plazo: "Hasta el 4 ene 2027", monto: "Gratis", pct: null },
      { plazo: "Del 5 ene 2027 al 30 abr 2027", monto: "$41,537 MXN", pct: "25 %" },
      { plazo: "Del 1 may 2027 al 16 may 2027", monto: "$66,460 MXN", pct: "40 %" },
      { plazo: "Del 17 may 2027 al 26 may 2027", monto: "$99,689 MXN", pct: "60 %" },
      { plazo: "Del 27 may 2027 en adelante", monto: "$166,149 MXN", pct: "100 %" },
    ]);
  });
  it("REQ-12421: sin fecha de llegada, plazos relativos y sin montos", () => {
    const f = filasTabla({ hoy: "2026-12-26", lang: "es" });
    expect(f.map((x) => x.pct)).toEqual([null, "25 %", "40 %", "60 %", "100 %"]);
    expect(f[1]).toEqual({ plazo: "Después, con más de 45 días antes de tu llegada", monto: null, pct: "25 %" });
  });
  it("REQ-12421: con menos de 60 días no hay tabla fechada", () => {
    expect(vistaTabla({ hoy: "2026-12-26", llegada: "2027-02-01", totalMxn: 1000, lang: "es" })).toBeNull();
  });
  it("REQ-12422: la línea corta, la ventana y el texto que se acepta en los 6 idiomas", () => {
    for (const lang of ["es", "en", "pt", "fr", "de", "it"] as const) {
      const v = vistaTabla({ hoy: "2026-12-26", llegada: "2027-06-15", totalMxn: 166149, personas: 2, lang })!;
      expect(v.gratis).toContain("2027");
      expect(v.despues).toMatch(/25.*100 ?%/);
      expect(v.sub).toContain("$166,149 MXN");
      expect(v.filas).toHaveLength(5);
      const t = textoTabla(v);
      expect(t).toContain("$41,537");
      expect(t).toContain(v.pie.replace(/\.$/, ""));
    }
    const es = vistaTabla({ hoy: "2026-12-26", lang: "es" })!;
    expect([es.gratis, es.despues, es.ver, es.titulo, es.cuando, es.maximo]).toEqual(["Cancelación gratis hasta el 4 ene 2027", "Después, cargo del 25 al 100 % según la fecha.", "Ver fechas y montos", "Si cancelas", "Cuándo cancelas", "Lo máximo que pagas"]);
    expect(es.sub).toBeNull();
  });
  it("REQ-12422: encendida, ficha, comprobante y Mila leen la misma tabla", () => {
    on();
    const p = politicaConRespaldo(POL, ids);
    expect(p.conditional).toBe(true);
    const es = policyLines(p, tripCopy("es"), "es").join(" ");
    expect(es).toContain("25 %");
    expect(es).toContain("100 %");
    expect(es).not.toContain("el operador fija por escrito");
    expect(policyLines(p, tripCopy("fr"), "fr").join(" ")).toContain("100 %");
  });
  it("REQ-12422: el comprobante dice la tabla en el idioma de la compra, no en inglés", () => {
    on();
    const aceptada = politicaAceptada(POL, ids);
    for (const l of ["es", "en", "pt", "fr", "de", "it"] as const) expect(politicaEnTexto(aceptada, l).join(" ")).toBe(notaTabla(l));
  });
});

describe("Gran Lujo: carrito, comprobante y solicitud", () => {
  const linea = { ref: "a", provider: "fantasticachina", title: "China Gran Lujo", date: "2027-06-15", adults: 2, children: 0, amount: 100, currency: "USD" };
  const deps = () => ({
    enabled: true, hoy: () => "2026-12-26",
    carrito: async () => ({ id: "c", lines: [linea] }),
    puedeCobrar: async () => true, yaAutorizadas: async () => [], nombreProveedor: () => "Fantástica China", aMxn: () => 166149,
    montoVigente: async () => ({ amount: 100, currency: "USD" }),
    politica: async () => politicaDeViaje({ id: "fch-fch-l01", agencyId: "ag-fch", cancellation: POL }, "es"),
  }) as unknown as AutorizarDeps;

  it("REQ-12423: apagada, Gran Lujo sigue fuera del carrito", async () => {
    expect(await resumenAutorizacion(deps(), "x", "es")).toBeNull();
  });
  it("REQ-12423: encendida, entra con la tabla fechada y el texto en singular", async () => {
    on();
    const r = (await resumenAutorizacion(deps(), "x", "es"))!;
    expect(r.piezas[0].tabla?.filas[1].monto).toBe("$41,537 MXN");
    expect(r.piezas[0].politica).toContain("$99,689 MXN (60 %)");
    const correo = comprobanteAutorizacion({ folio: "F", ultimos4: "4242", autorizadaEl: "2026-12-26T10:00:00Z", totalMxn: 166149, textoVersion: TEXTO_AUTORIZACION_VERSION, urlReserva: "https://x", piezas: [{ ...r.piezas[0], servicio: "China Gran Lujo", opera: "Fantástica China", fecha: "2027-06-15" }] }, "es");
    expect(correo.texto).toContain("cobrar en tu tarjeta este viaje");
    expect(correo.texto).toContain("Te escribimos antes de cada cobro.");
    expect(correo.texto).not.toContain("cada servicio de esta lista");
  });
});

describe("Gran Lujo: la ficha", () => {
  it("REQ-12423: el bloque de pago titula como los referentes y no anuncia que hoy no se cobra", () => {
    expect(pagoCopyNuevo("es").titulo).toBe("Reserva ahora y paga después");
    expect(readFileSync("src/components/cart/AutorizarViaje.tsx", "utf8")).toContain("LO_QUIERO[lang]"); // el botón es «Lo quiero», como en toda la compra (REQ-11788)
    expect(JSON.stringify(pagoCopyNuevo("es"))).not.toMatch(/hoy no se te cobra|verificamos/i);
  });
  it("REQ-12422: Mila recibe la tabla completa (y en cualquier viaje, el mismo texto de cancelación que la ficha)", () => {
    const vista = (cancellation: ReturnType<typeof fichaCancellation>) => agentView({ ...fichaEjemplo(), cancellation }, { path: "/x" })!.cancellation;
    expect(vista(fichaCancellation({ type: "none", tiers: [] }, "es"))).toBe(fichaCancellation({ type: "none", tiers: [] }, "es")!.text);
    on();
    const gl = vista(fichaCancellation(POL, "es", ids));
    for (const t of ["Gratis", "25 %", "40 %", "60 %", "100 %", "pagas solo eso"]) expect(gl).toContain(t);
  });
  it("REQ-12422: la cancelación sale una sola vez (junto al precio), no también en Condiciones", () => {
    on();
    const c = fichaCancellation(POL, "es", ids);
    expect(c?.tabla).toBeDefined();
    const v = conditionsView(c, "es", { title: "Cómo funciona", steps: ["1"] });
    expect(v.cancellation).toBeNull();
    expect(v).not.toHaveProperty("tabla");
  });
});

describe("Gran Lujo: la tabla llega a la página", () => {
  it("REQ-12422: la validación de la ficha no quita la tabla", () => {
    on();
    const r = checkFicha({ ...fichaEjemplo(), cancellation: fichaCancellation(POL, "es", ids) });
    expect(r.ok && r.ficha.cancellation?.tabla?.filas.length).toBe(5);
  });
});
