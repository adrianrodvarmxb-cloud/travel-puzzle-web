import { describe, it, expect } from "vitest";
import { sanitizeHtml } from "./text";

const PELIGROSO = /<script|onerror|onload|onclick|javascript:|<img|<svg|<iframe|<a\b|<style/i;

describe("REQ-11024: sanitizador de HTML de proveedor con librería probada", () => {
  const casos = [
    `<img src=x onerror=alert(1)>hola`,
    `<p onclick="x()">hola</p>`,
    `<scr<script>ipt>alert(1)</script>hola`,
    `<<script>script>alert(1)<</script>/script>hola`,
    `<a href="javascript:alert(1)">hola</a>`,
    `<svg/onload=alert(1)>hola`,
    `<p>hola<iframe src=//x></iframe></p>`,
    `<p style="background:url(javascript:x)">hola</p>`,
    `<p>hola</p><style>body{}</style>`,
    `<p>hola <b onmouseover=x>negrita</b></p>`,
  ];
  for (const c of casos) {
    it(`REQ-11024: limpia ${c.slice(0, 40)}`, () => {
      const out = sanitizeHtml(c) ?? "";
      expect(out).not.toMatch(PELIGROSO);
      expect(out).toMatch(/hola/);
    });
  }
  it("REQ-11024: conserva el formato permitido sin atributos", () => {
    expect(sanitizeHtml(`<p class="a">Uno <strong>dos</strong></p><ul><li>tres</li></ul>`)).toBe(`<p>Uno <strong>dos</strong></p><ul><li>tres</li></ul>`);
  });
});
