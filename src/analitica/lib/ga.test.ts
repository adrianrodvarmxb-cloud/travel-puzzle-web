import { describe, it, expect } from "vitest";
import { CONSENTIMIENTO_GOOGLE, GA_MEASUREMENT_ID, configGa, cookiesGaABorrar, debeCargarGa, grupoContenido } from "./ga";
import { cargarGa, type VentanaGa } from "../ga-cliente";
import { SECURITY_HEADERS } from "@/ops/lib/security-headers";

describe("REQ-11313: Google Analytics 4 con consentimiento", () => {
  it("REQ-11313: el ID es el de la propiedad travelpuzzle.com.mx", () => {
    expect(GA_MEASUREMENT_ID).toBe("G-S37E5NNXWQ");
  });

  it("REQ-11313: carga solo en producción y solo con «Aceptar»", () => {
    expect(debeCargarGa({ host: "travelpuzzle.com.mx", consentimiento: "aceptadas" })).toBe(true);
    expect(debeCargarGa({ host: "www.travelpuzzle.com.mx", consentimiento: "aceptadas" })).toBe(true);
    expect(debeCargarGa({ host: "travelpuzzle.com.mx", consentimiento: "necesarias" })).toBe(false);
    expect(debeCargarGa({ host: "travelpuzzle.com.mx", consentimiento: null })).toBe(false);
    expect(debeCargarGa({ host: "pr-1165-travel-puzzle-web.adrianrodvarmxb.workers.dev", consentimiento: "aceptadas" })).toBe(false);
    expect(debeCargarGa({ host: "localhost", consentimiento: "aceptadas" })).toBe(false);
  });

  it("REQ-11313: content_group es el pilar del destino (ciudad primero), blog o otros", () => {
    expect(grupoContenido("/destinos/pe")).toBe("peru");
    expect(grupoContenido("/destinos/mx/cancun")).toBe("caribe-mexicano");
    expect(grupoContenido("/destinos/mx/ciudad-de-mexico")).toBe("mexico");
    expect(grupoContenido("/destinos/zz")).toBe("otros");
    expect(grupoContenido("/blog/algo")).toBe("blog");
    expect(grupoContenido("/")).toBe("otros");
  });

  it("REQ-11313: sin señales de Google ni anuncios; publicidad siempre negada", () => {
    expect(configGa("/")).toMatchObject({ allow_google_signals: false, allow_ad_personalization_signals: false });
    expect(CONSENTIMIENTO_GOOGLE).toMatchObject({ ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
  });

  it("REQ-11313: al retirar el permiso solo se borran las cookies de GA", () => {
    expect(cookiesGaABorrar(["_ga", "_ga_S37E5NNXWQ", "tp_cart", "preferredLanguage", "__cf_bm"])).toEqual(["_ga", "_ga_S37E5NNXWQ"]);
  });

  it("REQ-11313: cargarGa mete gtag.js una sola vez con consentimiento y config", () => {
    const head: { src: string }[] = [];
    const doc = { createElement: () => ({ async: false, src: "" }), head: { appendChild: (s: { src: string }) => head.push(s) } } as unknown as Document;
    const w = {} as VentanaGa;
    cargarGa(w, doc, "/destinos/pe");
    cargarGa(w, doc, "/destinos/pe");
    expect(head).toHaveLength(1);
    expect(head[0].src).toBe("https://www.googletagmanager.com/gtag/js?id=G-S37E5NNXWQ");
    const llamadas = (w.dataLayer as IArguments[]).map((a) => Array.from(a));
    expect(llamadas[0]).toEqual(["consent", "default", CONSENTIMIENTO_GOOGLE]);
    expect(llamadas[2]).toEqual(["config", "G-S37E5NNXWQ", expect.objectContaining({ content_group: "peru" })]);
  });

  it("REQ-11313: la CSP (solo reporte) permite gtag.js", () => {
    const csp = SECURITY_HEADERS.find((h) => h.key === "Content-Security-Policy-Report-Only")?.value ?? "";
    expect(csp).toContain("https://www.googletagmanager.com");
  });
});
