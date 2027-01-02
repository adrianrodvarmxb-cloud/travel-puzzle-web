import { describe, it, expect } from "vitest";
import { CONSENTIMIENTO_GOOGLE, GA_MEASUREMENT_ID, configGa, cookiesGaABorrar, debeCargarGa, grupoContenido } from "./ga";
import { cargarGa, type VentanaGa } from "../ga-cliente";
import { shareLinks } from "@/blog/lib/seo"; // REQ-11750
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

  it("REQ-12281: nunca se carga en el itinerario (la URL firmada no llega a Google)", () => {
    expect(debeCargarGa({ host: "travelpuzzle.com.mx", consentimiento: "aceptadas", path: "/itinerario/SOL-1" })).toBe(false);
    expect(debeCargarGa({ host: "travelpuzzle.com.mx", consentimiento: "aceptadas", path: "/tours" })).toBe(true);
  });

  it("REQ-11313: content_group es el pilar del destino (ciudad primero), blog o otros", () => {
    expect(grupoContenido("/destinos/pe")).toBe("peru");
    expect(grupoContenido("/destinos/mx/cancun")).toBe("caribe-mexicano");
    expect(grupoContenido("/destinos/mx/ciudad-de-mexico")).toBe("mexico");
    expect(grupoContenido("/destinos/zz")).toBe("otros");
    expect(grupoContenido("/blog/algo")).toBe("blog");
    expect(grupoContenido("/blog")).toBe("blog");
    // REQ-11750: el pilar del blog mide junto con su destino, también en otros idiomas.
    expect(grupoContenido("/blog/peru")).toBe("peru");
    expect(grupoContenido("/blog/peru/laguna-humantay-desde-cusco")).toBe("peru");
    expect(grupoContenido("/en/blog/peru/laguna-humantay-desde-cusco")).toBe("peru");
    expect(grupoContenido("/en/destinos/pe")).toBe("peru");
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
    const doc = { createElement: () => ({ async: false, src: "" }), head: { appendChild: (s: { src: string }) => head.push(s) }, addEventListener: () => {} } as unknown as Document;
    const w = {} as VentanaGa;
    cargarGa(w, doc, "/destinos/pe");
    cargarGa(w, doc, "/destinos/pe");
    expect(head).toHaveLength(1);
    expect(head[0].src).toBe("https://www.googletagmanager.com/gtag/js?id=G-S37E5NNXWQ");
    const llamadas = (w.dataLayer as IArguments[]).map((a) => Array.from(a));
    expect(llamadas[0]).toEqual(["consent", "default", CONSENTIMIENTO_GOOGLE]);
    expect(llamadas[2]).toEqual(["config", "G-S37E5NNXWQ", expect.objectContaining({ content_group: "peru" })]);
  });

  it("REQ-11750: compartir en LinkedIn manda share_linkedin con el pilar; otro enlace no manda nada", () => {
    let clic: (e: unknown) => void = () => {};
    const doc = { createElement: () => ({}), head: { appendChild: () => {} }, addEventListener: (_: string, f: typeof clic) => { clic = f; } } as unknown as Document;
    const w = { location: { pathname: "/blog/peru/laguna-humantay-desde-cusco" } } as unknown as VentanaGa;
    cargarGa(w, doc, "/");
    const eventos = () => (w.dataLayer as IArguments[]).map((a) => Array.from(a)).filter((a) => a[0] === "event");
    clic({ target: { closest: () => null } });
    expect(eventos()).toEqual([]);
    const buscados: string[] = [];
    clic({ target: { closest: (q: string) => { buscados.push(q); return {}; } } });
    expect(eventos()).toEqual([["event", "share_linkedin", { content_group: "peru", page_path: "/blog/peru/laguna-humantay-desde-cusco" }]]);
    const linkedin = shareLinks("https://x.mx/blog/peru/a", "t").find((l) => l.name === "LinkedIn")!.href;
    expect(linkedin.startsWith(/"(.+)"/.exec(buscados[0])![1])).toBe(true);
  });

  it("REQ-11313: la CSP (solo reporte) permite gtag.js", () => {
    const csp = SECURITY_HEADERS.find((h) => h.key === "Content-Security-Policy-Report-Only")?.value ?? "";
    expect(csp).toContain("https://www.googletagmanager.com");
  });
});

describe("itinerario fuera de Google Analytics", () => {
  it("REQ-12510: la propuesta tampoco (su enlace abre datos del viajero)", () => {
    expect(debeCargarGa({ host: "travelpuzzle.com.mx", consentimiento: "aceptadas", path: "/propuesta?t=x" })).toBe(false);
  });
  it("REQ-12281: tampoco en el login que regresa al itinerario", () => {
    const path = "/mi-cuenta/entrar?volver=%2Fitinerario%2FSOL-1%3Fs%3Dx";
    expect(debeCargarGa({ host: "travelpuzzle.com.mx", consentimiento: "aceptadas", path })).toBe(false);
  });
});
