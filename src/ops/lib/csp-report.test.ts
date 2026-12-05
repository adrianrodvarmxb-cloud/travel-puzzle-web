import { describe, it, expect } from "vitest";
import { SECURITY_HEADERS } from "./security-headers";
import { resumenCsp, CSP_REPORT_MAX_BYTES } from "./csp-report";

const csp = SECURITY_HEADERS.find((h) => h.key === "Content-Security-Policy-Report-Only")!.value;

describe("REQ-11108: CSP report-only que sí reporta (reemplaza REQ-11093)", () => {
  it("REQ-11108: sigue en report-only, con default-src, script-src por dominios y destino de reportes", () => {
    expect(SECURITY_HEADERS.some((h) => h.key === "Content-Security-Policy")).toBe(false);
    expect(csp).toMatch(/default-src 'self'/);
    expect(csp).toMatch(/script-src 'self'/);
    expect(csp).toContain("report-uri /api/csp-report");
    expect(csp).toContain("frame-ancestors 'self'");
  });

  it("REQ-11108: resume un reporte clásico (application/csp-report)", () => {
    const body = JSON.stringify({ "csp-report": { "document-uri": "https://travelpuzzle.com.mx/tours?x=1", "violated-directive": "script-src-elem", "blocked-uri": "https://evil.example/x.js" } });
    expect(resumenCsp(body)).toEqual({ documento: "/tours", directiva: "script-src-elem", bloqueado: "https://evil.example/x.js" });
  });

  it("REQ-11108: resume la Reporting API (application/reports+json, arreglo)", () => {
    const body = JSON.stringify([{ type: "csp-violation", body: { documentURL: "https://travelpuzzle.com.mx/", effectiveDirective: "img-src", blockedURL: "data" } }]);
    expect(resumenCsp(body)).toEqual({ documento: "/", directiva: "img-src", bloqueado: "data" });
  });

  it("REQ-11108: descarta basura, cuerpos enormes y no copia la query (puede llevar datos)", () => {
    expect(resumenCsp("no json")).toBeNull();
    expect(resumenCsp(JSON.stringify({ x: 1 }))).toBeNull();
    expect(resumenCsp("x".repeat(CSP_REPORT_MAX_BYTES + 1))).toBeNull();
    const r = resumenCsp(JSON.stringify({ "csp-report": { "document-uri": "https://travelpuzzle.com.mx/reserva/a1b2c3d4e5f6g7h8i9j0?email=a@b", "violated-directive": "x".repeat(500), "blocked-uri": "inline" } }))!;
    expect(r.documento).toBe("/reserva/:id"); // tokens de reserva fuera de los logs
    expect(r.directiva.length).toBeLessThanOrEqual(80);
  });
});
