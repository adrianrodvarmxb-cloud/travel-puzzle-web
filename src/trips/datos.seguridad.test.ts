import { describe, expect, it } from "vitest";
import { scrubTourRow } from "../tours/lib/provider-text";
import { esUrlPrivada } from "../analitica/lib/decision";
import { actualizarGrupo, cargarGa, type VentanaGa } from "../analitica/ga-cliente";
import { GA_MEASUREMENT_ID } from "../analitica/lib/ga";
import { cookieDeFolio, folioPropio } from "./lib/folio-cookie";

const env = { LINK_SECRET: "secreto-de-prueba" };
const valor = (c: string) => c.split(";")[0].split("=")[1];

describe("REQ-12263: datos expuestos", () => {
  it("REQ-12263: la fila de un tour sale sin el teléfono del guía", () => {
    const fila: { id: string; providerPhone: string | null; includes?: unknown } = { id: "1", providerPhone: "+52 55 5555 0000" };
    expect(scrubTourRow(fila)).toEqual({ id: "1", providerPhone: null });
  });
  it("REQ-12263: un folio solo lo abre el navegador que lo creó", async () => {
    const c = (await cookieDeFolio(env, "SOL-20261223-AB12"))!;
    expect(c).toContain("HttpOnly");
    expect(await folioPropio(env, "SOL-20261223-AB12", valor(c))).toBe(true);
    expect(await folioPropio(env, "SOL-20261223-AB13", valor(c))).toBe(false);
    expect(await folioPropio(env, "SOL-20261223-AB12", undefined)).toBe(false);
    expect(await folioPropio({}, "SOL-20261223-AB12", valor(c))).toBe(false);
  });
  it("REQ-12263: las páginas con enlace privado no se miden", () => {
    for (const u of ["/reserva/abc", "/en/reserva/abc", "/lista-de-espera/abc", "/arma-tu-viaje?reserva=abc", "/x?sig=1"]) expect(esUrlPrivada(u), u).toBe(true);
    for (const u of ["/reservar/tour", "/tours?utm_source=x", "/viajes/gracias?folio=SOL-1", "/"]) expect(esUrlPrivada(u), u).toBe(false);
    const agregados: unknown[] = [];
    const w = { location: { href: "https://travelpuzzle.com.mx/reserva/abc" } } as unknown as VentanaGa;
    cargarGa(w, { head: { appendChild: (x: unknown) => agregados.push(x) } } as unknown as Document, "/reserva/abc");
    expect(w.gtag).toBeUndefined();
    expect(agregados).toEqual([]);
    actualizarGrupo(w, "/reserva/abc");
    expect((w as unknown as Record<string, unknown>)[`ga-disable-${GA_MEASUREMENT_ID}`]).toBe(true);
  });
});
