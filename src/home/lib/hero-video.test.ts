import { describe, it, expect } from "vitest";
import { readFileSync, statSync } from "node:fs";
import sharp from "sharp";
import { HERO_POSTER, HERO_VIDEO, heroVideoSrc } from "./hero-video";

const base = { width: 1366, reducedMotion: false, saveData: false };

describe("REQ-11772: portada del inicio con video, como la de wtm.com", () => {
  it("REQ-11772: escritorio pide el horizontal y celular el vertical", () => {
    expect(heroVideoSrc(base)).toBe(HERO_VIDEO.wide);
    expect(heroVideoSrc({ ...base, width: 390 })).toBe(HERO_VIDEO.narrow);
  });
  it("REQ-11772: con «reducir movimiento» o ahorro de datos no hay video (queda la foto)", () => {
    expect(heroVideoSrc({ ...base, reducedMotion: true })).toBeNull();
    expect(heroVideoSrc({ ...base, saveData: true })).toBeNull();
  });
  it("REQ-11772: arranca solo (sin toque) cuando la página ya cargó, y ocupa la misma caja que la imagen de arranque (LCP)", () => {
    const s = readFileSync("src/components/home/v2/HeroVideo.tsx", "utf8");
    expect(s).toMatch(/addEventListener\('load'/);
    expect(s).not.toMatch(/pointerdown|touchstart/);
    expect(s).toMatch(/h-\[55%\] md:inset-0 md:h-full/);
    expect(s).toMatch(/<source media="\(max-width: 767px\)" srcSet=\{HERO_POSTER\.narrow\}/);
  });
  it("REQ-11772: los dos videos existen y pesan poco (≤ 3 MB y ≤ 1 MB)", () => {
    expect(statSync(`public${HERO_VIDEO.wide}`).size).toBeLessThanOrEqual(3_000_000);
    expect(statSync(`public${HERO_VIDEO.narrow}`).size).toBeLessThanOrEqual(1_000_000);
  });
  it("REQ-11785: el video pesa menos (≤ 2.2 MB y ≤ 720 KB) y su índice va al inicio para arrancar sin bajarlo entero", () => {
    expect(statSync(`public${HERO_VIDEO.wide}`).size).toBeLessThanOrEqual(2_200_000);
    expect(statSync(`public${HERO_VIDEO.narrow}`).size).toBeLessThanOrEqual(720_000);
    for (const src of [HERO_VIDEO.wide, HERO_VIDEO.narrow]) {
      const mp4 = readFileSync(`public${src}`);
      expect(mp4.indexOf("moov")).toBeLessThan(mp4.indexOf("mdat"));
    }
  });
  // Mismo tamaño natural y misma caja: Chrome deja el LCP en la imagen de arranque, no en el video.
  it.each(["wide", "narrow"] as const)("REQ-11785: la imagen de arranque (%s) es el primer cuadro del video, del mismo tamaño y ≤ 80 KB", async (k) => {
    const mp4 = readFileSync(`public${HERO_VIDEO[k]}`);
    const tkhd = mp4.indexOf("tkhd") - 4; // ancho y alto: los últimos 8 bytes de la caja, en punto fijo 16.16
    const end = tkhd + mp4.readUInt32BE(tkhd);
    const { width, height } = await sharp(`public${HERO_POSTER[k]}`).metadata();
    expect([width, height]).toEqual([mp4.readUInt16BE(end - 8), mp4.readUInt16BE(end - 4)]);
    expect(statSync(`public${HERO_POSTER[k]}`).size).toBeLessThanOrEqual(80_000);
  });
  it("REQ-11785: la portada no monta fotos de destinos (ocultas, reversible)", () => {
    const s = readFileSync("src/components/home/v2/HeroSearch.tsx", "utf8");
    expect(s).toMatch(/const SHOW_HERO_PHOTOS = false;/);
    expect(s).toMatch(/SHOW_HERO_PHOTOS && heroSlidesToMount/);
  });
  it("REQ-11772: se monta con el navegador libre (no compite por el LCP), sin sonido y con botón de pausa", () => {
    const s = readFileSync("src/components/home/v2/HeroVideo.tsx", "utf8");
    expect(s).toMatch(/whenIdle\(\)/);
    expect(s).toMatch(/\bmuted\b/);
    expect(s).toMatch(/\bplaysInline\b/);
    expect(s).toMatch(/aria-label=\{paused \?/);
    expect(readFileSync("src/components/home/v2/HeroSearch.tsx", "utf8")).toMatch(/<HeroVideo /);
  });
});
