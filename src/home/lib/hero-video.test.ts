import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import sharp from "sharp";
import { HERO_VIDEO, heroVideoSrc } from "./hero-video";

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
  it("REQ-11772: arranca solo (sin toque) cuando la página ya cargó, y en celular ocupa menos que la foto (LCP)", () => {
    const s = readFileSync("src/components/home/v2/HeroVideo.tsx", "utf8");
    expect(s).toMatch(/addEventListener\('load'/);
    expect(s).not.toMatch(/pointerdown|touchstart/);
    expect(s).toMatch(/h-\[54%\] md:inset-0 md:h-full/);
    expect(readFileSync("src/components/home/v2/HeroSearch.tsx", "utf8")).toMatch(/h-\[55%\]/);
  });
  it("REQ-11772: los dos videos existen y pesan poco (≤ 3 MB y ≤ 1 MB)", () => {
    expect(statSync(`public${HERO_VIDEO.wide}`).size).toBeLessThanOrEqual(3_000_000);
    expect(statSync(`public${HERO_VIDEO.narrow}`).size).toBeLessThanOrEqual(1_000_000);
  });
  it("REQ-11772: el video de escritorio es más chico que cualquier foto de la portada (si no, se vuelve el LCP)", async () => {
    const mp4 = readFileSync(`public${HERO_VIDEO.wide}`);
    const tkhd = mp4.indexOf("tkhd") - 4; // ancho y alto: los últimos 8 bytes de la caja, en punto fijo 16.16
    const end = tkhd + mp4.readUInt32BE(tkhd);
    const video = mp4.readUInt16BE(end - 8) * mp4.readUInt16BE(end - 4);
    const fotos = readdirSync("public/home/hero").filter((f) => f.endsWith(".webp") && !f.includes("vertical"));
    const areas = await Promise.all(fotos.map(async (f) => {
      const { width, height } = await sharp(`public/home/hero/${f}`).metadata();
      return width! * height!;
    }));
    expect(video).toBeGreaterThan(0);
    expect(video).toBeLessThan(Math.min(...areas));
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
