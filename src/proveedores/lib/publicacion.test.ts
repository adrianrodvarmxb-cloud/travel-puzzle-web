import { describe, it, expect, vi } from "vitest";
import {
  ALTA_PROVEEDORES, agenciaPermite, altaDe, faltantes, informeAlta, motivoBloqueo, permite, tourPermite, tourProvidersPublicables,
  type AltaProveedor,
} from "./publicacion";
import { hiddenProviders } from "@/catalog/lib/provider-visibility";
import { CONFIG_RESERVA_INICIAL } from "@/reservas-proveedor/lib/config-inicial";
import { conCandado, type ConfigReserva } from "@/reservas-proveedor/lib/config";
import { startRequestHold, type HoldDeps } from "@/payments/hold";

/** Proveedor de prueba con todo completo; cada caso le quita lo que necesita. */
const completo = (over: Partial<AltaProveedor> = {}): AltaProveedor => ({
  id: "prov-prueba", tourProviderIds: ["prov-prueba"], agencyIds: ["ag-prueba"], retroactivo: false,
  mostrar: { respuestaEscrita: "correo del 1-12-2026", permisoContenido: "correo del 1-12-2026" },
  reservarYCobrar: { convenioFirmado: "acuerdo v1 firmado", revisadoAbogado: "dictamen", cuentaPagoVerificada: "llamada de control" },
  mila: { tyc: "T&C §4", canales: "reservas@", cancelacion: "§4", contacto: "§2" },
  excepciones: [],
  ...over,
});

/** Decisión 52 (REQ-10629): los que ya estaban publicados el 14-11-2026 y no se ocultan mientras se completa su expediente. */
const RETROACTIVOS_DECISION_52 = [
  "freetour", "tangol", "destino-colombia", "exotic-escapes", "extime-travel", "fantastica-china", "inca-world-peru", "turismo-asiatico", "big-bus-tours",
];

describe("REQ-11436: registro de alta y reglas del candado (decisiones 46, 48, 51 y 52 del PO)", () => {
  it("REQ-11436: REQ-10623: un proveedor sin alta no se muestra, no reserva y no cobra", () => {
    for (const c of ["mostrar", "reservar", "cobrar"] as const) {
      expect(permite("proveedor-nuevo", c)).toBe(false);
      expect(tourPermite("proveedor-nuevo", c)).toBe(false);
      expect(agenciaPermite("ag-nueva", c)).toBe(false);
    }
    expect(motivoBloqueo("proveedor-nuevo", "mostrar")).toMatch(/no tiene alta/);
  });

  it("REQ-11436: REQ-10625: nivel 1 (mostrar) pide respuesta escrita y permiso de contenido", () => {
    const r = [completo({ mostrar: { respuestaEscrita: "correo", permisoContenido: null } })];
    expect(permite("prov-prueba", "mostrar", r)).toBe(false);
    expect(faltantes(r[0], "mostrar")).toEqual(["permiso de contenido"]);
    expect(permite("prov-prueba", "mostrar", [completo()])).toBe(true);
  });

  it("REQ-11436: REQ-10625: nivel 2 (reservar y cobrar) pide convenio firmado, abogado y cuenta verificada", () => {
    for (const k of ["convenioFirmado", "revisadoAbogado", "cuentaPagoVerificada"] as const) {
      const r = [completo({ reservarYCobrar: { ...completo().reservarYCobrar, [k]: null } })];
      expect(permite("prov-prueba", "mostrar", r), k).toBe(true);
      expect(permite("prov-prueba", "reservar", r), k).toBe(false);
      expect(permite("prov-prueba", "cobrar", r), k).toBe(false);
    }
    expect(permite("prov-prueba", "cobrar", [completo()])).toBe(true);
  });

  it("REQ-11436: REQ-10628: sin los datos que Mila necesita, un proveedor nuevo no se publica", () => {
    for (const k of ["tyc", "canales", "cancelacion", "contacto"] as const) {
      const r = [completo({ mila: { ...completo().mila, [k]: " " } })];
      expect(permite("prov-prueba", "mostrar", r), k).toBe(false);
      expect(permite("prov-prueba", "cobrar", r), k).toBe(false);
    }
  });

  it("REQ-11436: REQ-10629: lo que ya estaba publicado no se oculta mientras se completa (retroactivo); para reservar no basta", () => {
    const r = [completo({ retroactivo: true, mostrar: { respuestaEscrita: "correo", permisoContenido: null }, reservarYCobrar: { convenioFirmado: null, revisadoAbogado: null, cuentaPagoVerificada: null } })];
    expect(permite("prov-prueba", "mostrar", r)).toBe(true);
    expect(permite("prov-prueba", "reservar", r)).toBe(false);
  });

  it("REQ-11436: retroactivo solo para los de la decisión 52; un proveedor nuevo no puede entrar marcado así", () => {
    for (const a of ALTA_PROVEEDORES.filter((x) => x.retroactivo)) expect(RETROACTIVOS_DECISION_52, a.id).toContain(a.id);
  });

  it("REQ-11436: una excepción solo vale para su capacidad y con decisión escrita del PO", () => {
    const sinConvenio = { convenioFirmado: null, revisadoAbogado: null, cuentaPagoVerificada: null };
    const r = [completo({ reservarYCobrar: sinConvenio, excepciones: [{ capacidad: "reservar", decision: "PO, tarjeta del 1-12-2026", condicion: "sin cobro" }] })];
    expect(permite("prov-prueba", "reservar", r)).toBe(true);
    expect(permite("prov-prueba", "cobrar", r)).toBe(false);
    const vacia = [completo({ reservarYCobrar: sinConvenio, excepciones: [{ capacidad: "reservar", decision: " ", condicion: "x" }] })];
    expect(permite("prov-prueba", "reservar", vacia)).toBe(false);
    for (const a of ALTA_PROVEEDORES) for (const e of a.excepciones) expect(e.decision, a.id).toMatch(/PO/);
  });

  it("REQ-11436: cada proveedor aparece una vez y ningún tour ni agencia es de dos proveedores", () => {
    const ids = ALTA_PROVEEDORES.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    const tours = ALTA_PROVEEDORES.flatMap((a) => a.tourProviderIds);
    const agencias = ALTA_PROVEEDORES.flatMap((a) => a.agencyIds);
    expect(new Set(tours).size).toBe(tours.length);
    expect(new Set(agencias).size).toBe(agencias.length);
  });
});

describe("REQ-11437: estado de hoy (D1, 13-12-2026): nadie que ya se ve se apaga", () => {
  it("REQ-11437: los tours de FREETOUR, Tangol y los partidos siguen publicables", () => {
    expect(tourProvidersPublicables()).toEqual(["freetour", "tangol", "tangol-partidos"]);
  });

  it("REQ-11437: las 7 agencias con viajes publicados siguen publicando", () => {
    for (const ag of ["ag-dco", "ag-exe", "ag-ext", "ag-fch", "ag-iwp", "ag-tas", "cmw1i6ny60000psp7qpewtc21"]) expect(agenciaPermite(ag, "mostrar"), ag).toBe(true);
    expect(agenciaPermite(null, "mostrar")).toBe(true); // viajes propios de Travel Puzzle
  });

  it("REQ-11439: todo proveedor tras bandera y todo proveedor con config de reservas tiene alta", () => {
    for (const id of hiddenProviders({})) expect(tourPermite(id, "mostrar"), id).toBe(true);
    for (const c of CONFIG_RESERVA_INICIAL) expect(altaDe(c.proveedorId), c.proveedorId).not.toBeNull();
  });
});

describe("REQ-11438: reservar y cobrar (decisión 48, nivel 2)", () => {
  it("REQ-11438: Tangol cobra por la excepción del PO del 13-12-2026 (cuenta aún sin verificar)", () => {
    expect(permite("tangol", "cobrar")).toBe(true);
    expect(faltantes(altaDe("tangol")!, "cobrar")).toEqual(["cuenta de pago verificada"]);
    expect(altaDe("tangol")!.excepciones.map((e) => e.decision).join(" ")).toMatch(/13-12-2026/);
  });

  it("REQ-11438: ninguna agencia sin convenio firmado cobra; las que reservan hoy siguen reservando", () => {
    for (const id of ["destino-colombia", "exotic-escapes", "extime-travel", "inca-world-peru", "turismo-asiatico", "big-bus-tours", "jordan-experience"]) {
      expect(permite(id, "cobrar"), id).toBe(false);
      expect(permite(id, "reservar"), id).toBe(true);
    }
  });

  it("REQ-11303: Fantástica China cita su convenio v6 firmado; para cobrar solo le faltan abogado y cuenta verificada", () => {
    expect(altaDe("fantastica-china")!.reservarYCobrar.convenioFirmado).toMatch(/v6 firmado/);
    expect(faltantes(altaDe("fantastica-china")!, "cobrar")).not.toContain("convenio firmado");
  });

  it("REQ-11676: Fantástica China cobra por la excepción escrita del PO del 19-12-2026 y sigue reservando", () => {
    expect(permite("fantastica-china", "cobrar")).toBe(true);
    expect(permite("fantastica-china", "reservar")).toBe(true);
    expect(faltantes(altaDe("fantastica-china")!, "cobrar")).toEqual(["revisión del abogado", "cuenta de pago verificada"]);
    expect(altaDe("fantastica-china")!.excepciones.find((e) => e.capacidad === "cobrar")!.decision).toMatch(/19-12-2026/);
  });

  const config = (over: Partial<ConfigReserva> = {}): ConfigReserva => ({ ...CONFIG_RESERVA_INICIAL[0], reservaModo: "aprobacion", cobroAuto: true, ...over });

  it("REQ-11438: aunque D1 diga 'directo' y cobroAuto=1, sin alta queda apagado y sin cobro", () => {
    const c = conCandado(config({ proveedorId: "proveedor-nuevo", reservaModo: "directo" }));
    expect(c.reservaModo).toBe("apagado");
    expect(c.cobroAuto).toBe(false);
  });

  it("REQ-11438: con permiso de reservar pero no de cobrar, sigue pidiendo reserva y el cobro automático se apaga", () => {
    const c = conCandado(config({ proveedorId: "destino-colombia" }));
    expect(c.reservaModo).toBe("aprobacion");
    expect(c.cobroAuto).toBe(false);
    const todo = conCandado(config({ proveedorId: "destino-colombia" }), () => true);
    expect(todo.cobroAuto).toBe(true);
  });

  it("REQ-11438: la retención de tarjeta no se abre para una agencia sin alta; para una con alta o un viaje propio, sí", async () => {
    const hold = (agencyId: string | null) => {
      const d: HoldDeps = {
        holdFlag: "true", stripeFlag: "true",
        findByRef: vi.fn(async () => ({ id: "req_1", kind: "reserva", estimate: 1500, currency: "MXN" as const, agencyId })),
        createHold: vi.fn(async () => ({ ok: true as const, url: "https://checkout.stripe.com/c/pay/cs_1", centavos: 150000 })),
      };
      return d;
    };
    const sin = hold("ag-sin-alta");
    expect(await startRequestHold("TP-1", sin)).toBeNull();
    expect(sin.createHold).not.toHaveBeenCalled();
    expect(await startRequestHold("TP-1", hold("ag-dco"))).toEqual({ url: "https://checkout.stripe.com/c/pay/cs_1" });
    expect(await startRequestHold("TP-1", hold(null))).toEqual({ url: "https://checkout.stripe.com/c/pay/cs_1" });
  });
});

describe("REQ-11439: informe del candado", () => {
  it("REQ-11439: dice qué puede cada proveedor y qué le falta, sin correos, cuentas ni montos (el repo es público)", () => {
    const inf = informeAlta();
    expect(inf.map((x) => x.id)).toEqual(ALTA_PROVEEDORES.map((a) => a.id));
    const texto = JSON.stringify(ALTA_PROVEEDORES) + JSON.stringify(inf);
    expect(texto).not.toMatch(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    expect(texto).not.toMatch(/\$\s?\d|USD\s?\d|IBAN|SWIFT|CLABE|\bABA\b/i);
    expect(texto).not.toMatch(/FREETOUR\.com/i);
    const ts = inf.find((x) => x.id === "turismo-asiatico")!;
    expect(ts.mostrar).toBe(true);
    expect(ts.faltaMostrar).toContain("permiso de contenido");
  });
});
