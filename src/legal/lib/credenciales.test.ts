import { describe, expect, it } from "vitest";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { CONTRATO_PROFECO_PATH, CONTRATO_PROFECO_PDF, contratoProfecoMarkup, credenciales, credencialesTexto, credencialesView } from "./credenciales";

describe("REQ-11243: credenciales de la agencia leídas de /terminos", () => {
  it("REQ-11243: RNT, número y fecha del contrato salen del texto vigente", () => {
    expect(credenciales()).toEqual({ rnt: "0410005dffc63", profeco: "6635-2023", profecoFecha: "14 de julio de 2023" });
  });
  it("REQ-11243: línea corta en español e inglés, con el contrato enlazado a su página", () => {
    expect(credencialesTexto("es")).toBe("RNT 0410005dffc63 · Contrato de adhesión Profeco No. 6635-2023");
    expect(credencialesView("en").contrato).toEqual({ label: "Consumer contract registered with Profeco No. 6635-2023", href: CONTRATO_PROFECO_PATH });
  });
  it("REQ-11243: sin datos en el texto, no inventa nada", () => {
    const vacio = credenciales("Texto sin registros.");
    expect(credencialesTexto("es", vacio)).toBe("");
    expect(credencialesView("es", vacio)).toEqual({ rnt: null, contrato: null, pdf: null });
    expect(contratoProfecoMarkup(vacio)).toBe("");
  });
});

describe("REQ-11242: contrato de adhesión publicado con su PDF", () => {
  it("REQ-11242: el PDF que notificó Profeco está en public/ con la ruta que usa el sitio", () => {
    const f = join(process.cwd(), "public", CONTRATO_PROFECO_PDF);
    expect(existsSync(f)).toBe(true);
    expect(statSync(f).size).toBeGreaterThan(500_000);
  });
  it("REQ-11242: la página cita número, fecha, expediente, a qué aplica y el RNT", () => {
    const m = contratoProfecoMarkup();
    expect(m).toContain("No. 6635-2023, de fecha 14 de julio de 2023 (expediente PFC.B.E.7/006754-2023)");
    expect(m).toContain("inciso (c) de «Prestadores de servicios»");
    expect(m).toContain("No. 0410005dffc63");
  });
});

describe("REQ-11243: el RNT y el contrato salen en los correos, el pie, la ficha y la solicitud de circuitos", () => {
  it("REQ-11243: el pie de todo correo (renderShell) lleva la línea de credenciales", async () => {
    const { renderShell } = await import("@/notifications/lib/email-layout");
    const html = renderShell({ lang: "es", subject: "s", preheader: "p", logoUrl: "https://x/l.png", labels: { myBooking: "", help: "", follow: "", footer: "Travel Puzzle México", slogan: "" }, body: "" });
    expect(html).toContain("RNT 0410005dffc63 · Contrato de adhesión Profeco No. 6635-2023");
  });
  it("REQ-11243: la vista del bloque de garantías de la ficha trae el RNT", async () => {
    const { guaranteesBlockView } = await import("@/ficha/lib/guarantees");
    const v = guaranteesBlockView({ provider: "tangol", section: "experiencias", taxonomy: {}, price: null, booking: { chargedBy: "travelpuzzle" }, lang: "es" } as never);
    expect(v.registry).toEqual({ rnt: "RNT 0410005dffc63" }); // REQ-10991: sin el contrato en este bloque
  });
  it("REQ-11243 REQ-11242: el pie del sitio, /terminos y la solicitud de circuitos usan el componente o la vista", async () => {
    const { readFileSync } = await import("node:fs");
    const leer = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
    expect(leer("src/components/home/v2/SiteFooter.tsx")).toContain("<CredencialesAgencia lang={language}");
    // REQ-10802: en la traducción de cortesía, el recuadro sale en el idioma de la página (en español, como siempre).
    expect(leer("src/app/terminos/page.tsx")).toContain("<CredencialesAgencia lang={v ? lang : 'es'} variant=\"caja\"");
    expect(leer("src/components/trips/TripRequestForm.tsx")).toContain("<CredencialesSolicitud lang={p.lang} />");
    expect(leer("src/app/contrato-de-adhesion/page.tsx")).toContain("contratoProfecoMarkup()");
  });
});
