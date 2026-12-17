import { describe, expect, it } from "vitest";
import { repararFacebook } from "./reparar-facebook";

const SITE = "https://travelpuzzle.com.mx";
const res = (status: number, body: unknown) => ({ ok: status < 400, status, text: async () => JSON.stringify(body) });
const link = `${SITE}/blog/china/tren-bala-de-pekin-a-shanghai?utm_source=facebook&utm_medium=social&utm_campaign=blog`;
const post = (img?: string) => ({ id: "115_1", created_time: "2026-12-16T19:47:00+0000", ...(img ? { full_picture: img } : {}), attachments: { data: [{ type: "share", unshimmed_url: link }] } });

describe("REQ-11466: raíz que repara las tarjetas de Facebook (INC-038)", () => {
  const base = { pageId: "115", token: "SYS", graph: "v23.0", sitio: SITE, desde: new Date("2026-12-06T06:00:00Z"), wait: async () => {} };

  it("REQ-11466: vuelve a leer el enlace con el token de página y confirma que la tarjeta ya trae imagen", async () => {
    const llamadas: { u: string; body?: string }[] = [];
    const r = await repararFacebook({ ...base, seco: false, fetch: async (u, init) => {
      llamadas.push({ u, body: init?.body });
      if (u.includes("fields=access_token")) return res(200, { access_token: "PAGE" });
      if (u.includes("/published_posts")) return res(200, { data: [post()] });
      if (init?.method === "POST") return res(200, { image: [{ url: `${SITE}/blog/img/t/portada-1600.jpg` }] });
      return res(200, post("https://scontent.xx/t.jpg"));
    } });
    expect(r).toEqual([expect.objectContaining({ id: "115_1", conImagen: true, detalle: "tarjeta con imagen" })]);
    const scrape = llamadas.find((l) => l.body?.includes("scrape=true"))!;
    expect(new URLSearchParams(scrape.body).get("access_token")).toBe("PAGE");
    expect(new URLSearchParams(scrape.body).get("id")).toBe(link);
    expect(llamadas.some((l) => /DELETE/.test(String(l.body)))).toBe(false);
  });

  it("REQ-11466: si Facebook sigue sin ver la imagen, lo reporta y no hace nada más", async () => {
    const r = await repararFacebook({ ...base, seco: false, fetch: async (u, init) => {
      if (u.includes("fields=access_token")) return res(200, { access_token: "PAGE" });
      if (u.includes("/published_posts")) return res(200, { data: [post()] });
      if (init?.method === "POST") return res(200, { title: "travelpuzzle.com.mx" });
      return res(200, post());
    } });
    expect(r[0]).toMatchObject({ conImagen: false, imagenLeida: null });
    expect(r[0].detalle).toMatch(/^Facebook sigue sin ver la imagen \(leyó: .*travelpuzzle\.com\.mx/);
  });

  it("REQ-11466: en seco solo lista, sin pedir nada a Facebook", async () => {
    const posts: string[] = [];
    const r = await repararFacebook({ ...base, seco: true, fetch: async (u, init) => {
      if (init?.method === "POST") posts.push(u);
      if (u.includes("fields=access_token")) return res(200, { access_token: "PAGE" });
      return res(200, { data: [post(), post("https://scontent.xx/x.jpg")] });
    } });
    expect(posts).toEqual([]);
    expect(r).toHaveLength(1);
    expect(r[0].detalle).toBe("en seco: sin cambios");
  });
});
