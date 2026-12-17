// INC-039: Mila salió el 15-12-2026 con remitente «Mila · Travel Puzzle» y firma de Adrián Rodvar (correo a Hernán, Tangol).
// Estas pruebas impiden que vuelva a pasar: firma propia, presentación la primera vez y copia siempre a Adri y a Claudia.
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { firmaAjena, prepararCorreoMila, presentacionMila } from "./correo-mila";
import { MILA_COPIAS, MILA_NOMBRE, MILA_PUESTO, firmaMila, ENVIOS_DE_MILA } from "./remitente-mila";
import { enviarComoMila, type BaseContactos } from "../mila-envio";
import { armarCorreo } from "../../proveedores/lib/correo";
import { prepararCorreoPuntual } from "../../proveedores/lib/correo-puntual";
import { legacyFirmaPersona } from "../../proveedores/lib/metodo-seguimiento";

const CUERPO_15DIC = "Hola Hernán:\n\nGracias por la explicación del OX2508 en modo test.\n\nNos importa porque antes de cada aviso al viajero consultamos el estado.";

describe("REQ-11470: Mila firma siempre como ella misma (INC-039)", () => {
  it("REQ-11470: su firma tiene la composición de la de Adri y Claudia, con su nombre y su puesto", () => {
    expect(MILA_NOMBRE).toBe("Mila Sinclair-Moorhead");
    expect(MILA_PUESTO).toBe("Comercial, equipo de Travel Puzzle");
    expect(firmaMila("es")).toBe("Saludos cordiales,\n\nMila Sinclair-Moorhead\nComercial, equipo de Travel Puzzle\ntravelpuzzle.com.mx\nMensaje asistido por IA\n\nTravel Puzzle es parte de GRUPO VARROD · SABERHOY ESPODER");
    // misma composición que la de Adri (despedida, nombre, puesto, sitio, pie del grupo) + el aviso de IA debajo
    const sinAviso = firmaMila("es").split("\n").filter((l) => l !== "Mensaje asistido por IA");
    expect(sinAviso.length).toBe(legacyFirmaPersona("tangol", "es").split("\n").length);
    expect(firmaMila("en")).toBe("Kind regards,\n\nMila Sinclair-Moorhead\nCommercial, Travel Puzzle team\ntravelpuzzle.com.mx\nAI-assisted message\n\nTravel Puzzle es parte de GRUPO VARROD · SABERHOY ESPODER");
  });

  it("REQ-11470: todo correo de Mila lleva el aviso «Mensaje asistido por IA» en la firma (PO, 16-12-2026)", () => {
    const m = prepararCorreoMila({ to: ["hernan@tangol.com"], text: CUERPO_15DIC }, { presentar: true });
    expect(m.ok && m.correo.text).toContain("Mila Sinclair-Moorhead\nComercial, equipo de Travel Puzzle\ntravelpuzzle.com.mx\nMensaje asistido por IA");
  });

  it("REQ-11470: el correo del 15-12-2026 a Tangol hoy sale con la firma de Mila, no la de Adri", () => {
    const r = prepararCorreoPuntual({ id: "puntual-inc-039", proveedorId: "tangol", para: ["hernan@tangol.com"], correo: { asunto: "GetBookingDetails", idioma: "es", cuerpo: CUERPO_15DIC }, hilo: null, ahora: "2026-12-16T22:00:00Z" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const m = prepararCorreoMila(r.correo, { presentar: false });
    expect(m.ok).toBe(true);
    if (!m.ok) return;
    expect(m.correo.text.endsWith(firmaMila("es"))).toBe(true);
    expect(firmaAjena(m.correo.text)).toEqual([]);
  });

  it("REQ-11470: si a alguien de fuera le va a llegar con la firma de otra persona, NO sale", () => {
    for (const ajena of [legacyFirmaPersona("tangol", "es"), legacyFirmaPersona("fantastica-china", "es"), "Mila\nDel equipo de Travel Puzzle"]) {
      const m = prepararCorreoMila({ to: ["hernan@tangol.com"], text: `${CUERPO_15DIC}\n\n${ajena}` }, { presentar: false });
      expect(m.ok, ajena).toBe(false);
    }
  });

  it("REQ-11470: un correo sin firma (gestiones al viajero) sale con la de Mila", () => {
    const m = prepararCorreoMila({ to: ["viajero@gmail.com"], text: "Hola Ana:\nTu reserva quedó cancelada.", html: "<p>x</p>" }, { presentar: false });
    expect(m.ok && m.correo.text.endsWith(firmaMila("es"))).toBe(true);
    expect(m.ok && m.correo.html?.includes("Mila Sinclair-Moorhead")).toBe(true);
  });

  it("REQ-11470: un aviso interno al PO que cita un correo viejo con la firma de Adri sí sale (no va a nadie de fuera)", () => {
    expect(prepararCorreoMila({ to: ["adrianrodvar@travelpuzzle.com.mx"], text: `Respondió Hernán:\n> Saludos\nAdrián Rodvar` }, { presentar: true }).ok).toBe(true);
  });
});

describe("REQ-11471: la primera vez que Mila le escribe a alguien, se presenta", () => {
  it("REQ-11471: dice quién es, su puesto y que ella lleva el seguimiento; va después del saludo", () => {
    const m = prepararCorreoMila({ to: ["hernan@tangol.com"], text: armarCorreo({ para: ["hernan@tangol.com"], asunto: "x", cuerpo: CUERPO_15DIC })!.text }, { presentar: true });
    expect(m.ok).toBe(true);
    if (!m.ok) return;
    expect(m.correo.text.startsWith(`Hola Hernán:\n\n${presentacionMila("es")}\n\nGracias por la explicación`)).toBe(true);
    expect(presentacionMila("es")).toMatch(/Soy Mila Sinclair-Moorhead, del área Comercial de Travel Puzzle/);
    expect(presentacionMila("es")).toMatch(/llevaré el seguimiento de estos temas/);
    expect(presentacionMila("en")).toMatch(/I'm Mila Sinclair-Moorhead.*follow-up/);
  });

  it("REQ-11471: en inglés se presenta en inglés (lo dice la firma)", () => {
    const m = prepararCorreoMila({ to: ["ops@exotic.in"], text: `Dear Priya,\n\nThanks.\n\n${firmaMila("en")}` }, { presentar: true });
    expect(m.ok && m.correo.text.startsWith(`Dear Priya,\n\n${presentacionMila("en")}`)).toBe(true);
  });

  it("REQ-11471: con quien ya se presentó, no lo repite; y anota a quién se presentó", async () => {
    const tabla = new Set<string>();
    const db: BaseContactos = {
      all: async <T,>(_s: string, ...v: unknown[]) => v.filter((x) => tabla.has(String(x))).map((correo) => ({ correo })) as T[],
      run: async (_s: string, ...v: unknown[]) => { tabla.add(String(v[0])); },
    };
    const enviados: string[] = [];
    const enviar = async (c: { text: string }) => { enviados.push(c.text); return "ok"; };
    await enviarComoMila({ to: ["Hernan@Tangol.com"], text: CUERPO_15DIC }, { db, enviar, ahora: "2026-12-16T22:00:00Z" });
    await enviarComoMila({ to: ["hernan@tangol.com"], text: CUERPO_15DIC }, { db, enviar, ahora: "2026-12-16T23:00:00Z" });
    expect(enviados[0]).toContain(presentacionMila("es"));
    expect(enviados[1]).not.toContain(presentacionMila("es"));
    expect([...tabla]).toEqual(["hernan@tangol.com"]);
  });

  it("REQ-11471: sin la tabla (migración 0048 sin aplicar) se presenta, nunca escribe sin decir quién es", async () => {
    const db: BaseContactos = { all: async () => { throw new Error("no such table: MilaContacto"); }, run: async () => { throw new Error("no such table"); } };
    let texto = "";
    await enviarComoMila({ to: ["hernan@tangol.com"], text: CUERPO_15DIC }, { db, enviar: async (c) => { texto = c.text; }, ahora: "2026-12-16T22:00:00Z" });
    expect(texto).toContain(presentacionMila("es"));
  });

  it("REQ-11470: si el correo trae la firma de otra persona, enviarComoMila no lo manda", async () => {
    let enviado = false;
    await expect(enviarComoMila({ to: ["hernan@tangol.com"], text: `${CUERPO_15DIC}\n\n${legacyFirmaPersona("tangol", "es")}` },
      { db: null, enviar: async () => { enviado = true; }, ahora: "2026-12-16T22:00:00Z" })).rejects.toThrow(/INC-039/);
    expect(enviado).toBe(false);
  });
});

describe("REQ-11472: Mila copia SIEMPRE a Adri y a Claudia", () => {
  it("REQ-11472: aunque el llamador no las ponga, salen las dos copias", () => {
    const m = prepararCorreoMila({ to: ["hernan@tangol.com"], cc: [], text: CUERPO_15DIC }, { presentar: false });
    expect(m.ok && [...m.correo.cc].sort()).toEqual([...MILA_COPIAS].sort());
  });
  it("REQ-11472: sin duplicar ni copiar al mismo destinatario", () => {
    const m = prepararCorreoMila({ to: ["adrianrodvar@travelpuzzle.com.mx"], cc: ["CLAULET@travelpuzzle.com.mx"], text: "Aviso" }, { presentar: true });
    expect(m.ok && m.correo.cc).toEqual(["claulet@travelpuzzle.com.mx"]);
  });
});

describe("INC-039: guardián, todo envío del buzón de Mila pasa por el filtro", () => {
  it("REQ-11470: cada archivo que envía como Mila usa enviarComoMila o prepararCorreoMila", () => {
    for (const f of [...ENVIOS_DE_MILA, "src/scripts/correo-mila-proveedor.ts"]) {
      expect(readFileSync(join(process.cwd(), f), "utf8"), f).toMatch(/enviarComoMila\(|prepararCorreoMila\(/);
    }
  });
  it("REQ-11470: en todo src, un archivo que envía con MILA_REMITENTE usa el filtro (lo nuevo también queda vigilado)", () => {
    const todos = (d: string): string[] => readdirSync(join(process.cwd(), d)).flatMap((n) => {
      const p = `${d}/${n}`;
      return statSync(join(process.cwd(), p)).isDirectory() ? todos(p) : /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
    });
    const usan = todos("src").filter((f) => { const s = readFileSync(join(process.cwd(), f), "utf8"); return /sendEmail\s*\(/.test(s) && /MILA_REMITENTE/.test(s); });
    expect(usan.length).toBeGreaterThanOrEqual(3);
    for (const f of usan) expect(readFileSync(join(process.cwd(), f), "utf8"), f).toMatch(/enviarComoMila\(|prepararCorreoMila\(/);
  });
});
