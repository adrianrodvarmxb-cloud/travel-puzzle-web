import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import { LOCALES } from "@/i18n/lib/locales";
import { COPY_INSTALAR, esIos, modoAviso, rutaSinAviso, textoInstalar } from "./instalar";

const base = { ruta: "/", instalada: false, descartado: false, cookiesAbierto: false, puedePedir: true, ios: false };

describe("app instalable", () => {
  it("REQ-12517: el manifiesto tiene nombre, inicio, pantalla propia e íconos de 192 y 512 que existen", () => {
    const m = manifest();
    expect(m.name).toBe("Travel Puzzle");
    expect(m.start_url).toBe("/");
    expect(m.display).toBe("standalone");
    expect(m.icons?.map((i) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(m.icons?.some((i) => i.purpose === "maskable")).toBe(true);
    for (const i of m.icons ?? []) expect(existsSync(i.src === "/icon.png" ? "src/app/icon.png" : `public${i.src}`)).toBe(true);
  });

  it("REQ-12518: Android y computadora ven el botón; iPhone ve las instrucciones; sin forma de instalar no hay aviso", () => {
    expect(modoAviso(base)).toBe("boton");
    expect(modoAviso({ ...base, puedePedir: false, ios: true })).toBe("ios");
    expect(modoAviso({ ...base, puedePedir: false })).toBeNull();
  });

  it("REQ-12518: no sale instalada, cerrado, con el aviso de cookies abierto ni en la compra (UX-12)", () => {
    expect(modoAviso({ ...base, instalada: true })).toBeNull();
    expect(modoAviso({ ...base, descartado: true })).toBeNull();
    expect(modoAviso({ ...base, cookiesAbierto: true })).toBeNull();
    for (const r of ["/reservar/x", "/en/reservar/x", "/reserva/abc", "/arma-tu-viaje", "/fr/arma-tu-viaje", "/admin"]) expect(rutaSinAviso(r)).toBe(true);
    for (const r of ["/", "/en", "/tours", "/destinos/mx"]) expect(rutaSinAviso(r)).toBe(false);
  });

  it("REQ-12518: textos en los 6 idiomas y detección de iPhone/iPad", () => {
    for (const l of LOCALES) expect(COPY_INSTALAR[l as keyof typeof COPY_INSTALAR]).toBeDefined();
    expect(textoInstalar("xx")).toBe(COPY_INSTALAR.es);
    expect(esIos("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)", 5)).toBe(true);
    expect(esIos("Mozilla/5.0 (Macintosh; Intel Mac OS X)", 5)).toBe(true);
    expect(esIos("Mozilla/5.0 (Macintosh; Intel Mac OS X)", 0)).toBe(false);
    expect(esIos("Mozilla/5.0 (Linux; Android 14)", 5)).toBe(false);
  });

  it("REQ-12518: el aviso está montado en todas las páginas", () => {
    expect(readFileSync("src/app/layout.tsx", "utf8")).toContain("<AvisoInstalar />");
  });
});
