/**
 * REQ-11508: experiencia propia (E-E-A-T) en cada pilar del blog y biografías de los autores, con las respuestas de
 * Adrián Rodvar en la entrevista del 17-12-2026 y el texto aprobado de /nosotros. Sin cifras inventadas.
 */
import { describe, expect, it } from "vitest";
import { PILLARS } from "./pillars";
import { consejoDelPilar, EEAT_PILARES } from "./eeat";
import { AUTHORS } from "@/blog/content/authors";

const ACTIVOS = PILLARS.filter((p) => p.status === "activo" && p.slug !== "free-tours").map((p) => p.slug);

describe("REQ-11508: consejo de experiencia propia por pilar", () => {
  it("REQ-11508: cada pilar activo de destino tiene su consejo, firmado y con fuente de la entrevista", () => {
    for (const slug of ACTIVOS) {
      const c = consejoDelPilar(slug, "es");
      expect(c, slug).not.toBeNull();
      expect(c!.texto.length).toBeGreaterThan(60);
      expect(c!.autor).toBe("adrian");
      expect(c!.fuente).toContain("17-12-2026");
    }
  });

  it("REQ-11508: el consejo dice el error que eligió Adri para cada pilar", () => {
    expect(consejoDelPilar("europa", "es")!.texto).toMatch(/reservar.*entradas/i);
    expect(consejoDelPilar("china", "es")!.texto).toMatch(/Alipay|WeChat/);
    expect(consejoDelPilar("china", "es")!.texto).toMatch(/VPN/);
    expect(consejoDelPilar("peru", "es")!.texto).toMatch(/Machu Picchu/);
    expect(consejoDelPilar("colombia", "es")!.texto).toMatch(/traslados/i);
    expect(consejoDelPilar("mexico", "es")!.texto).toMatch(/un solo día/i);
    expect(consejoDelPilar("argentina", "es")!.texto).toMatch(/temporada/i);
    expect(consejoDelPilar("chile", "es")!.texto).toMatch(/temporada/i);
    expect(consejoDelPilar("brasil", "es")!.texto).toMatch(/distancias/i);
    expect(consejoDelPilar("ecuador", "es")!.texto).toMatch(/Galápagos/);
    expect(consejoDelPilar("caribe-mexicano", "es")!.texto).toMatch(/sargazo/i);
  });

  it("REQ-11508: sin cifras, sin «gratis» y sin nombrar a FREETOUR", () => {
    for (const c of Object.values(EEAT_PILARES)) {
      expect(c.texto).not.toMatch(/\d/);
      expect(c.texto).not.toMatch(/gratis|gratuit|freetour/i);
    }
  });

  it("REQ-11508: en otro idioma o pilar sin consejo, no se pinta nada", () => {
    expect(consejoDelPilar("europa", "en")).toBeNull();
    expect(consejoDelPilar("free-tours", "es")).toBeNull();
    expect(consejoDelPilar("no-existe", "es")).toBeNull();
  });
});

describe("REQ-11508: biografías de los autores desde /nosotros (texto aprobado)", () => {
  it("REQ-11508: Claudia y Adrián tienen biografía, foto y el cargo de /nosotros", () => {
    expect(AUTHORS.claudia.jobTitle).toBe("CEO & Founder");
    expect(AUTHORS.adrian.jobTitle).toBe("Co-Founder & Growth Marketing Director"); // REQ-11841: el mismo de /nosotros
    expect(AUTHORS.claudia.photo).toBe("/nosotros/claudia-rodriguez.jpg");
    expect(AUTHORS.adrian.photo).toBe("/nosotros/adrian-rodvar.jpg");
    expect(AUTHORS.claudia.bio).toMatch(/más de 40 países/);
    expect(AUTHORS.adrian.bio).toMatch(/socio fundador/i);
    for (const a of [AUTHORS.claudia, AUTHORS.adrian]) expect(a.bio!.split(/\s+/).length).toBeLessThanOrEqual(100);
  });
});
