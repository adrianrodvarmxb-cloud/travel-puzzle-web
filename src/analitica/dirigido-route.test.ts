// REQ-11567: GA4 no mide al EEE ni al Reino Unido («Dejar de dirigirnos a Europa», Adri 18-12-2026 14:56 UTC).
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/dirigido/route";
import { esNoDirigido } from "@/geo/lib/no-dirigidos";

const req = (pais?: string) => new NextRequest("https://travelpuzzle.com.mx/api/dirigido", { headers: pais ? { "cf-ipcountry": pais } : {} });

describe("REQ-11567: /api/dirigido dice si el visitante es de un país al que nos dirigimos", () => {
  it("REQ-11567: Alemania, Francia, Noruega y Reino Unido → false; México, Colombia, EE. UU. y sin país → true; no se guarda en caché", async () => {
    for (const p of ["DE", "FR", "NO", "GB"]) expect((await (await GET(req(p))).json()).dirigido, p).toBe(false);
    for (const p of ["MX", "CO", "US", undefined]) expect((await (await GET(req(p))).json()).dirigido, String(p)).toBe(true);
    expect((await GET(req("MX"))).headers.get("cache-control")).toBe("private, no-store");
  });
  it("REQ-11567: esNoDirigido distingue «país europeo» de «país desconocido»", () => {
    expect(esNoDirigido("es")).toBe(true);
    expect(esNoDirigido(null)).toBe(false);
    expect(esNoDirigido("CH")).toBe(false);
  });
});
