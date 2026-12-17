import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { feedDesdeUrl, postsSinImagen, leerPost, postUrl } from "./reparar-facebook";
import { facebookScrapeRequest, imagenDeScrape, facebookPhotoRequest } from "./api";

const SITE = "https://travelpuzzle.com.mx";
const c = { pageId: "115", graph: "v23.0", token: "PAGE TOK" };
const share = (id: string, link: string, full_picture?: string) => ({ id, created_time: "2026-12-16T19:47:00+0000", ...(full_picture ? { full_picture } : {}), attachments: { data: [{ type: "share", unshimmed_url: link, url: `https://l.facebook.com/l.php?u=${encodeURIComponent(link)}` }] } });

describe("REQ-11466: reparar posts de Facebook sin imagen (INC-038)", () => {
  it("REQ-11466: lee los posts publicados de la página desde la fecha, con su imagen y su enlace", () => {
    const u = feedDesdeUrl(c, new Date("2026-12-06T06:00:00Z"));
    expect(u.startsWith("https://graph.facebook.com/v23.0/115/published_posts?")).toBe(true);
    expect(u).toContain(`since=${Date.parse("2026-12-06T06:00:00Z") / 1000}`);
    expect(decodeURIComponent(u)).toContain("full_picture");
    expect(u).toContain("access_token=PAGE%20TOK");
    expect(postUrl(c, "115_9")).toContain("/v23.0/115_9?fields=");
  });

  it("REQ-11466: solo cuenta los posts de enlace al sitio que salieron sin imagen", () => {
    const data = { data: [
      share("115_1", `${SITE}/blog/china/tren-bala-de-pekin-a-shanghai?utm_source=facebook`),
      share("115_2", `${SITE}/blog/peru/mal-de-altura-en-cusco?utm_source=facebook`, "https://scontent.xx/foto.jpg"),
      share("115_3", "https://otro.com/nota"),
      { id: "115_4", full_picture: "https://scontent.xx/f.jpg", attachments: { data: [{ type: "photo", url: "https://facebook.com/photo" }] } },
      { id: "115_5" },
    ] };
    expect(postsSinImagen(data, SITE).map((p) => p.id)).toEqual(["115_1"]);
    expect(postsSinImagen(data, SITE)[0].link).toContain("utm_source=facebook");
    expect(leerPost(data.data[1])?.conImagen).toBe(true);
    expect(postsSinImagen({}, SITE)).toEqual([]);
  });

  it("REQ-11466: el pedido de volver a leer va a la raíz de la Graph API con id y scrape=true", () => {
    const r = facebookScrapeRequest(c, `${SITE}/blog/x?utm_source=facebook`);
    expect(r).toEqual({ url: "https://graph.facebook.com/v23.0/", method: "POST", form: { id: `${SITE}/blog/x?utm_source=facebook`, scrape: "true", access_token: "PAGE TOK" } });
  });

  it("REQ-11466: reconoce la imagen que lee Facebook (lista u objeto) y nada si no hay og:image", () => {
    expect(imagenDeScrape({ image: [{ url: `${SITE}/blog/img/x/portada-1600.jpg`, width: 1600 }] })).toBe(`${SITE}/blog/img/x/portada-1600.jpg`);
    expect(imagenDeScrape({ image: { url: `${SITE}/a.jpg` } })).toBe(`${SITE}/a.jpg`);
    expect(imagenDeScrape({ title: "travelpuzzle.com.mx" })).toBeUndefined();
    expect(imagenDeScrape(null)).toBeUndefined();
  });

  it("REQ-11466: el respaldo publica como foto en /photos con la imagen y el texto", () => {
    expect(facebookPhotoRequest(c, "texto https://t.mx/x", "https://t.mx/ig-1.jpg")).toEqual({ url: "https://graph.facebook.com/v23.0/115/photos", method: "POST", form: { url: "https://t.mx/ig-1.jpg", message: "texto https://t.mx/x", published: "true", access_token: "PAGE TOK" } });
  });
});

describe("REQ-11466: el workflow de reparación se reintenta solo (Facebook guarda robots.txt hasta ~24 h)", () => {
  const y = readFileSync(".github/workflows/redes-facebook-reparar.yml", "utf8");
  it("REQ-11466: corre cada 3 h desde el 6 dic y sin seco cuando lo lanza el horario", () => {
    expect(y).toMatch(/cron: "15 \*\/3 \* \* \*"/);
    expect(y).toContain("inputs.desde || '2026-12-06'");
    expect(y).toContain("inputs.seco || false");
  });
});
