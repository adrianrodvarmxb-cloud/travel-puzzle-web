import { describe, expect, it } from "vitest";
import { ciudadDe, relatedPosts, pillarForPath } from "./related";
import type { Post } from "./schema";
import type { CalendarItem } from "../content/calendario";

const cal: CalendarItem[] = [
  { id: "CO-01", pillar: "colombia", mix: "pago", term: "x", catalog: "/destinos/co/bogota" },
  { id: "CO-04", pillar: "colombia", mix: "pago", term: "y", catalog: "/destinos/co" },
  { id: "EU-02", pillar: "europa", mix: "pago", term: "z", catalog: "/destinos/es/sevilla" },
  { id: "MX-01", pillar: "mexico", mix: "pago", term: "w", catalog: "/destinos/mx/ciudad-de-mexico" },
];
const post = (slug: string, pillar: string, clusterId: string | null, publishedAt: string, draft = false) =>
  ({ slug, pillar, publishedAt, draft, ...(clusterId ? { tema: { tipo: "calendario", clusterId, fuentes: [] } } : {}) }) as unknown as Post;

const posts = [
  post("bogota", "colombia", "CO-01", "2026-11-09"),
  post("requisitos-co", "colombia", "CO-04", "2026-12-10"),
  post("sevilla", "europa", "EU-02", "2026-11-10"),
  post("cdmx", "mexico", "MX-01", "2026-11-11"),
  post("borrador-co", "colombia", "CO-01", "2026-12-11", true),
  post("trending-co", "colombia", null, "2026-12-01"),
];

describe("artículos del blog en las páginas del sitio (REQ-11268)", () => {
  it("REQ-11731: dice la ciudad del artículo; null si es de un país o no está en el calendario", () => {
    expect(posts.slice(0, 2).map((p) => ciudadDe(p, cal))).toEqual([{ pais: "co", ciudad: "bogota" }, null]);
    expect(ciudadDe(posts[5], cal)).toBeNull();
  });

  it("REQ-11268: la ciudad muestra solo los artículos cuya página del catálogo es esa ciudad, sin borradores", () => {
    expect(relatedPosts(posts, cal, { pais: "co", ciudad: "bogota" }).map((p) => p.slug)).toEqual(["bogota"]);
    expect(relatedPosts(posts, cal, { pais: "es", ciudad: "sevilla" }).map((p) => p.slug)).toEqual(["sevilla"]);
    expect(relatedPosts(posts, cal, { pais: "co", ciudad: "medellin" })).toEqual([]);
  });

  it("REQ-11268: el país junta sus ciudades, el país y el pilar cuya página comercial es el país; lo más nuevo primero", () => {
    expect(relatedPosts(posts, cal, { pais: "co" }).map((p) => p.slug)).toEqual(["requisitos-co", "trending-co", "bogota"]);
    expect(relatedPosts(posts, cal, { pais: "co" }, 2)).toHaveLength(2);
  });

  it("REQ-11268: el inicio muestra los más recientes publicados, sin borradores", () => {
    expect(relatedPosts(posts, cal, null, 3).map((p) => p.slug)).toEqual(["requisitos-co", "trending-co", "cdmx"]);
  });

  it("REQ-11268: el pilar de una página comercial solo si está activo", () => {
    expect(pillarForPath("/destinos/co")?.slug).toBe("colombia");
    expect(pillarForPath("/destinos/mx/ciudad-de-mexico")?.slug).toBe("mexico");
    expect(pillarForPath("/la-primera-pieza")).toBeNull();
    expect(pillarForPath("/destinos/fr")).toBeNull();
  });
});
