import { describe, expect, it } from "vitest";
import { experienceCard } from "./experience-card";
import { fromHomeTour, fromDestinationTour } from "./card-sources";

const brief = '<p>Si querés vivir el tango, <strong>Piazzolla</strong> es único.&nbsp;</p>';

describe("REQ-11397: ninguna tarjeta muestra etiquetas HTML del proveedor", () => {
  it("REQ-11397: experienceCard deja la descripción en texto plano (regla para todas las fuentes)", () => {
    const c = experienceCard({ key: "a", href: "/x", title: "T", image: null, description: brief } as never, "es");
    expect(c.description).toBe("Si querés vivir el tango, Piazzolla es único.");
  });
  it("REQ-11397: «Los más elegidos» y «Excursiones de un día» del inicio (fromHomeTour)", () => {
    const c = fromHomeTour({ id: "1", titles: { es: "T" }, briefs: { es: brief }, image: null, cityNames: {}, isFree: false } as never, { lang: "es" });
    expect(c.description).not.toMatch(/<|&nbsp;/);
    expect(c.description).toContain("Piazzolla");
  });
  it("REQ-11397: tarjetas de destinos (fromDestinationTour)", () => {
    const c = fromDestinationTour({ id: "1", href: "/x", title: "T", image: null, summary: brief, kind: "tour" } as never, { price: null });
    expect(c.description).not.toMatch(/</);
  });
  it("REQ-11397: texto sin HTML y la cita entre comillas no cambian; vacío queda null", () => {
    expect(experienceCard({ key: "a", href: "/x", title: "T", image: null, description: "“Increíble”" } as never, "es").description).toBe("“Increíble”");
    expect(experienceCard({ key: "a", href: "/x", title: "T", image: null, description: "<p> </p>" } as never, "es").description).toBeNull();
  });
});
