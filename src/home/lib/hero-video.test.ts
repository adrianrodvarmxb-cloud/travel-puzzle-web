import { describe, it, expect } from "vitest";
import { readFileSync, statSync } from "node:fs";
import sharp from "sharp";
import { HERO_POSTER, HERO_VIDEO, heroVideoHtml } from "./hero-video";

describe("REQ-11772: portada del inicio con video, como la de wtm.com", () => {
  it("REQ-11772: escritorio pide el horizontal y celular el vertical; con «reducir movimiento» ninguno", () => {
    expect(heroVideoHtml()).toContain(`<source src="${HERO_VIDEO.narrow}" type="video/mp4" media="(max-width: 767px) and (prefers-reduced-motion: no-preference)">`);
    expect(heroVideoHtml()).toContain(`<source src="${HERO_VIDEO.wide}" type="video/mp4" media="(min-width: 768px) and (prefers-reduced-motion: no-preference)">`);
  });
  it("REQ-11785: el video va en el HTML del servidor y arranca solo, sin esperar a que cargue la página", () => {
    expect(heroVideoHtml()).toMatch(/^<video autoplay muted loop playsinline preload="auto"/);
    const s = readFileSync("src/components/home/v2/HeroVideo.tsx", "utf8");
    // Objeto fijo: React 19 reescribe el innerHTML (y recrea el video) si el objeto cambia en cada pintado.
    expect(s).toMatch(/^const VIDEO_HTML = \{ __html: heroVideoHtml\(\) \};$/m);
    expect(s).toMatch(/dangerouslySetInnerHTML=\{VIDEO_HTML\}/);
    expect(s).not.toMatch(/addEventListener\('load'|whenIdle/);
  });
  it("REQ-11772: con ahorro de datos se quita el video (queda la imagen); hay botón de pausa", () => {
    const s = readFileSync("src/components/home/v2/HeroVideo.tsx", "utf8");
    expect(s).toMatch(/saveData/);
    expect(s).toMatch(/aria-label=\{paused \?/);
    expect(readFileSync("src/components/home/v2/HeroSearch.tsx", "utf8")).toMatch(/<HeroVideo /);
  });
  it("REQ-11785: la imagen de arranque y el video ocupan la misma caja (LCP en la imagen)", () => {
    const s = readFileSync("src/components/home/v2/HeroVideo.tsx", "utf8");
    expect(s).toMatch(/h-\[55%\] md:inset-0 md:h-full/);
    expect(s).toMatch(/<source media="\(max-width: 767px\)" srcSet=\{HERO_POSTER\.narrow\}/);
  });
  it("REQ-11772: los dos videos existen y pesan poco (≤ 3 MB y ≤ 1 MB)", () => {
    expect(statSync(`public${HERO_VIDEO.wide}`).size).toBeLessThanOrEqual(3_000_000);
    expect(statSync(`public${HERO_VIDEO.narrow}`).size).toBeLessThanOrEqual(1_000_000);
  });
  it("REQ-11785: el video pesa menos (≤ 1.4 MB y ≤ 520 KB) y su índice va al inicio para arrancar sin bajarlo entero", () => {
    expect(statSync(`public${HERO_VIDEO.wide}`).size).toBeLessThanOrEqual(1_400_000);
    expect(statSync(`public${HERO_VIDEO.narrow}`).size).toBeLessThanOrEqual(520_000);
    for (const src of [HERO_VIDEO.wide, HERO_VIDEO.narrow]) {
      const mp4 = readFileSync(`public${src}`);
      expect(mp4.indexOf("moov")).toBeLessThan(mp4.indexOf("mdat"));
    }
  });
  // Mismo tamaño natural y misma caja: Chrome deja el LCP en la imagen de arranque, no en el video.
  it.each(["wide", "narrow"] as const)("REQ-11785: la imagen de arranque (%s) es el primer cuadro del video, del mismo tamaño y ≤ 45 KB", async (k) => {
    const mp4 = readFileSync(`public${HERO_VIDEO[k]}`);
    const tkhd = mp4.indexOf("tkhd") - 4; // ancho y alto: los últimos 8 bytes de la caja, en punto fijo 16.16
    const end = tkhd + mp4.readUInt32BE(tkhd);
    const { width, height } = await sharp(`public${HERO_POSTER[k]}`).metadata();
    expect([width, height]).toEqual([mp4.readUInt16BE(end - 8), mp4.readUInt16BE(end - 4)]);
    expect(statSync(`public${HERO_POSTER[k]}`).size).toBeLessThanOrEqual(45_000);
  });
  it("REQ-11785: la portada no monta fotos de destinos (ocultas, reversible)", () => {
    const s = readFileSync("src/components/home/v2/HeroSearch.tsx", "utf8");
    expect(s).toMatch(/const SHOW_HERO_PHOTOS = false;/);
    expect(s).toMatch(/SHOW_HERO_PHOTOS && heroSlidesToMount/);
  });
});
