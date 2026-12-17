import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { republicarFacebook } from "./republicar-facebook";
import { borrarPostRequest, rutaDelEnlace } from "./lib/reparar-facebook";

const SITE = "https://travelpuzzle.com.mx";
const res = (status: number, body: unknown) => ({ ok: status < 400, status, text: async () => JSON.stringify(body) });
const gris = (id: string, ruta: string, creado: string) => ({ id, created_time: creado, attachments: { data: [{ type: "share", unshimmed_url: `${SITE}${ruta}?utm_source=facebook` }] } });
const feed = { data: [gris("115_2", "/blog/peru/mal-de-altura-en-cusco", "2026-12-15T19:00:00+0000"), gris("115_1", "/blog/europa/londres", "2026-12-06T19:00:00+0000")] };
const pieza = (ruta: string) => ({ texto: `Texto ${ruta} ${SITE}${ruta}?utm_source=facebook`, imagen: `${SITE}/blog/img/x/ig-1.jpg` });
const base = { pageId: "115", token: "SYS", graph: "v23.0", sitio: SITE, desde: new Date("2026-12-06T06:00:00Z"), pieza };

function fake(opts: { fotoFalla?: boolean } = {}) {
  const llamadas: { u: string; method?: string; body?: string }[] = [];
  const fetch = async (u: string, init?: { method?: string; body?: string }) => {
    llamadas.push({ u, method: init?.method, body: init?.body });
    if (u.includes("fields=access_token")) return res(200, { access_token: "PAGE" });
    if (u.includes("/published_posts")) return res(200, feed);
    if (u.endsWith("/photos")) return opts.fotoFalla ? res(400, { error: { message: "no" } }) : res(200, { id: "ph", post_id: `115_n${llamadas.length}` });
    if (init?.method === "DELETE") return res(200, { success: true });
    return res(200, {});
  };
  return { llamadas, fetch };
}

describe("REQ-11466: plan B, republicar como foto los posts grises (INC-038)", () => {
  it("REQ-11466: publica cada gris como foto, del más viejo al más nuevo, y sin «borrar» no borra nada", async () => {
    const f = fake();
    const r = await republicarFacebook({ ...base, borrar: false, seco: false, fetch: f.fetch });
    expect(r.map((x) => x.ruta)).toEqual(["/blog/europa/londres", "/blog/peru/mal-de-altura-en-cusco"]);
    expect(r.every((x) => x.nuevo && !x.borrado)).toBe(true);
    expect(f.llamadas.some((l) => l.method === "DELETE")).toBe(false);
    const foto = new URLSearchParams(f.llamadas.find((l) => l.u.endsWith("/photos"))!.body);
    expect(foto.get("url")).toBe(`${SITE}/blog/img/x/ig-1.jpg`);
    expect(foto.get("access_token")).toBe("PAGE");
    expect(foto.get("backdated_time")).toBe(String(Date.parse("2026-12-06T19:00:00Z") / 1000));
    expect(foto.get("backdated_time_granularity")).toBe("min");
  });

  it("REQ-11466: con «borrar», borra el gris solo después de publicar su foto", async () => {
    const f = fake();
    const r = await republicarFacebook({ ...base, borrar: true, seco: false, fetch: f.fetch });
    expect(r.every((x) => x.borrado)).toBe(true);
    const orden = f.llamadas.filter((l) => l.u.endsWith("/photos") || l.method === "DELETE").map((l) => (l.method === "DELETE" ? l.u.split("?")[0].split("/").pop() : "foto"));
    expect(orden).toEqual(["foto", "115_1", "foto", "115_2"]);
  });

  it("REQ-11466: si la foto no sale, no borra el gris", async () => {
    const f = fake({ fotoFalla: true });
    const r = await republicarFacebook({ ...base, borrar: true, seco: false, fetch: f.fetch });
    expect(r.every((x) => !x.nuevo && !x.borrado)).toBe(true);
    expect(f.llamadas.some((l) => l.method === "DELETE")).toBe(false);
  });

  it("REQ-11466: en seco no publica ni borra", async () => {
    const f = fake();
    const r = await republicarFacebook({ ...base, borrar: true, seco: true, fetch: f.fetch });
    expect(r).toHaveLength(2);
    expect(f.llamadas.some((l) => l.method === "DELETE" || l.u.endsWith("/photos"))).toBe(false);
  });

  it("REQ-11466: ruta del enlace y pedido de borrado", () => {
    expect(rutaDelEnlace(`${SITE}/blog/peru/x?utm_source=facebook`, SITE)).toBe("/blog/peru/x");
    expect(rutaDelEnlace("https://otro.com/blog/x", SITE)).toBeUndefined();
    expect(borrarPostRequest({ graph: "v23.0", token: "T" }, "115_1")).toEqual({ url: "https://graph.facebook.com/v23.0/115_1?access_token=T", method: "DELETE" });
  });

  it("REQ-11466: el workflow solo borra si se escribe SI y por omisión corre en seco", () => {
    const y = readFileSync(".github/workflows/redes-facebook-republicar.yml", "utf8");
    expect(y).toContain('[ "$BORRAR" = "SI" ] && args+=(--borrar)');
    expect(y).toMatch(/seco:[\s\S]*?default: true/);
    expect(y).toMatch(/borrar:[\s\S]*?default: "NO"/);
  });
});
