// REQ-11473: «Visa y requisitos» por país (pasaporte mexicano) para TODOS los viajes, con fuente, fecha y aviso.
import { describe, expect, it } from "vitest";
import datos from "./visa-pais-datos.json";
import { fechaConsulta, lineaFuente, tieneVisaPais, visaPorPaises, VISA_CONSULTADO } from "./visa-pais";

const paises = (datos as { paises: Record<string, { visa: string; es: string[]; en: string[]; fuentes: { nombre: string; url: string }[] }> }).paises;

/** Países con productos activos en el catálogo al 16-12-2026 (Tour + Trip publicados). */
const CATALOGO = "ES AR IT BR CO FR PT CL CN DE MA GB IN EG TR TZ MX GR JP VN PE UZ LK NL CZ RO AL EC PL BE HR US HU KE IE UY GE AZ SCT CH BG NP AT BA AE TH SE SI DK PA BO SK KH CA SG KR ZA AU MT EE NO MK LV TN AM TW GH GT XK UG PH ET KG IS ID NIR NI DO RS ME IL LT FI RW MD BD ZW NA MY JO KZ CR SV DZ MZ LU CV ZM PK OM CY VA NG MO FJ WLS UA RU QA PY GI CI BJ AF VE SA NZ MG LB JM HK PR MM MC TJ SZ SN PS PG MV MQ MN LI HT HN BI AD".split(" ");

describe("REQ-11473: datos de visa por país", () => {
  it("REQ-11473: cada país del catálogo tiene requisitos, con el mismo número de renglones en español e inglés y al menos una fuente con URL", () => {
    for (const c of CATALOGO) {
      const p = paises[c];
      expect(p, c).toBeTruthy();
      expect(p.es.length, c).toBeGreaterThan(0);
      expect(p.en.length, c).toBe(p.es.length);
      expect(p.fuentes.some((f) => /^https?:\/\//.test(f.url)), c).toBe(true);
      expect(["no", "si", "evisa", "eta", "llegada"], c).toContain(p.visa);
    }
  });

  it("REQ-11473: los renglones no traen la fuente ni el aviso (los agrega el sitio) ni renglones vacíos", () => {
    for (const [c, p] of Object.entries(paises)) {
      for (const s of [...p.es, ...p.en]) {
        expect(s.trim().length, c).toBeGreaterThan(0);
        expect(s, c).not.toMatch(/^Fuente:|^Source:/);
      }
    }
  });

  it("REQ-11473: el primer renglón habla de la visa (como pide la regla de redacción)", () => {
    for (const [c, p] of Object.entries(paises)) expect(p.es[0], c).toMatch(/visa|e-Visa|pasaporte|ETA|autorizaci/i);
  });
});

describe("REQ-11473: visaPorPaises", () => {
  it("REQ-11473: un país da sus renglones y cierra con fuente, fecha de consulta y aviso de verificar", () => {
    const v = visaPorPaises(["US"], "es");
    expect(v.slice(0, -1)).toEqual(paises.US.es);
    const f = v[v.length - 1];
    expect(f).toContain("Fuente: Secretaría de Relaciones Exteriores (Guía de Viaje)");
    expect(f).toContain(`Consultado el ${fechaConsulta(VISA_CONSULTADO, "es")}`);
    expect(f).toContain("verifícalos con la embajada o el consulado del destino antes de viajar");
  });

  it("REQ-11768: en pt, fr, it y de sale traducido (reemplaza el inglés de REQ-11473); otro idioma, en inglés", () => {
    const inicio = { pt: /^Fonte: /, fr: /^Source : /, it: /^Fonte: /, de: /^Quelle: / } as const;
    for (const l of ["pt", "fr", "it", "de"] as const) {
      const v = visaPorPaises(["JP"], l);
      expect(v.slice(0, -1)).toEqual((paises.JP as unknown as Record<string, string[]>)[l]);
      expect(v.at(-1)).toMatch(inicio[l]);
    }
    expect(visaPorPaises(["JP"], "ja").slice(0, -1)).toEqual(paises.JP.en);
    expect(fechaConsulta("2026-12-16", "de")).toBe("16. Dezember 2026");
    for (const [c, p] of Object.entries(paises)) for (const l of ["pt", "fr", "it", "de"]) expect((p as unknown as Record<string, string[]>)[l]?.length, `${c} ${l}`).toBe(p.es.length);
  });

  it("REQ-11473: varios países: cada uno con su nombre al frente; los de texto idéntico salen juntos una vez", () => {
    const v = visaPorPaises(["IN", "NP"], "es");
    expect(v[0].startsWith("India: ")).toBe(true);
    expect(v.some((s) => s.startsWith("Nepal: "))).toBe(true);
    const fb = visaPorPaises(["FR", "BE"], "es");
    if (paises.FR.es.join() === paises.BE.es.join()) {
      expect(fb[0]).toMatch(/^Francia y Bélgica: /);
      expect(fb.length).toBe(paises.FR.es.length + 1);
    } else {
      expect(fb[0]).toMatch(/^Francia: /);
    }
  });

  it("REQ-11473: códigos en minúsculas, repetidos o desconocidos; sin datos, nada", () => {
    expect(visaPorPaises(["mx", "MX"], "es").slice(0, -1)).toEqual(paises.MX.es);
    expect(visaPorPaises(["ZZ", null, ""], "es")).toEqual([]);
    expect(visaPorPaises([], "es")).toEqual([]);
    expect(tieneVisaPais("sct")).toBe(true);
    expect(tieneVisaPais("ZZ")).toBe(false);
  });

  it("REQ-11473: la línea de fuente no muestra prensa ni aerolíneas y no repite nombres", () => {
    const l = lineaFuente([
      { nombre: "SRE · Guía de Viaje", url: "https://x" },
      { nombre: "GOV.UK · ETA", url: "https://a" },
      { nombre: "GOV.UK · Visitor", url: "https://b" },
      { nombre: "Emirates · UAE visa information", url: "https://c" },
    ], "es");
    expect(l).toContain("Fuente: Secretaría de Relaciones Exteriores (Guía de Viaje); GOV.UK.");
    expect(l).not.toContain("Emirates");
  });

  it("REQ-11473: fecha fija sin Intl (render determinista)", () => {
    expect(fechaConsulta("2026-12-16", "es")).toBe("16 de diciembre de 2026");
    expect(fechaConsulta("2026-12-16", "de")).toBe("16. Dezember 2026");
  });
});

describe("REQ-11565: la visa aclara que es para pasaporte mexicano (fase 0 de REQ-11549)", () => {
  it("REQ-11565: la línea de fuente dice que los requisitos son para pasaporte mexicano, en español y en inglés", () => {
    expect(visaPorPaises(["FR"], "es").at(-1)).toMatch(/^Fuente: .*Estos requisitos son para pasaporte mexicano; si viajas con otro pasaporte, consulta la embajada o el consulado del destino\.$/);
    expect(visaPorPaises(["FR"], "en").at(-1)).toMatch(/^Source: .*These requirements are for Mexican passport holders; if you travel on another passport, check with the destination's embassy or consulate\.$/);
  });
});
