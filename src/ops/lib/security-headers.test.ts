import { describe, it, expect } from "vitest";
import { SECURITY_HEADERS, securityHeaderRules } from "./security-headers";
import nextConfig from "../../../next.config";

const get = (k: string) => SECURITY_HEADERS.find((h) => h.key.toLowerCase() === k.toLowerCase())?.value;

describe("REQ-11004: encabezados de seguridad en todas las respuestas", () => {
  it("REQ-11004: trae HSTS, anti-enmarcado, nosniff, Referrer-Policy, Permissions-Policy y CSP en modo report-only", () => {
    expect(get("Strict-Transport-Security")).toMatch(/max-age=31536000/);
    // Sin includeSubDomains: la pasarela y otros subdominios no se obligan a HTTPS desde aquí.
    expect(get("Strict-Transport-Security")).not.toMatch(/includeSubDomains/);
    expect(get("X-Frame-Options")).toBe("SAMEORIGIN");
    expect(get("X-Content-Type-Options")).toBe("nosniff");
    expect(get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(get("Permissions-Policy")).toMatch(/camera=\(\)/);
    expect(get("Content-Security-Policy-Report-Only")).toMatch(/frame-ancestors 'self'/);
    expect(get("Content-Security-Policy-Report-Only")).toMatch(/object-src 'none'/);
    // Nunca la CSP bloqueante en esta ola (primero se observa).
    expect(get("Content-Security-Policy")).toBeUndefined();
  });

  it("REQ-11004: next.config los aplica a todas las rutas", async () => {
    const rules = await nextConfig.headers!();
    const all = rules.find((r) => r.source === "/:path*");
    expect(all?.headers).toEqual(SECURITY_HEADERS);
    expect(securityHeaderRules()).toEqual([{ source: "/:path*", headers: SECURITY_HEADERS }]);
  });
});
