// REQ-11284: guardián del buzón de Mila. Truena si un correo de Mila sale de otra dirección.
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { MILA_CORREO, MILA_REMITENTE, ENVIOS_DE_MILA, CARPETAS_DE_MILA } from "./remitente-mila";
import { REMITENTE, armarCorreo } from "../../proveedores/lib/correo";

const leer = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const archivos = (dir: string): string[] => {
  const abs = join(process.cwd(), dir);
  if (!existsSync(abs)) return [];
  return readdirSync(abs).flatMap((n) => {
    const p = `${dir}/${n}`;
    return statSync(join(process.cwd(), p)).isDirectory() ? archivos(p) : /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
  });
};

describe("REQ-11284: todo correo de Mila sale de comercial@", () => {
  it("REQ-11284: el buzón de Mila es comercial@travelpuzzle.com.mx", () => {
    expect(MILA_CORREO).toBe("comercial@travelpuzzle.com.mx");
    expect(MILA_REMITENTE).toBe("Mila · Travel Puzzle <comercial@travelpuzzle.com.mx>");
  });

  it("REQ-11284: el seguimiento a proveedores usa ese remitente", () => {
    expect(REMITENTE).toBe(MILA_REMITENTE);
    expect(armarCorreo({ para: ["ventas@proveedor.com"], asunto: "Seguimiento", cuerpo: "Hola" })?.from).toBe(MILA_REMITENTE);
  });

  it("REQ-11284: cada envío de Mila fija MILA_REMITENTE y MILA_CORREO como respuesta, y no usa otro remitente", () => {
    for (const f of ENVIOS_DE_MILA) {
      const s = leer(f);
      expect(s, f).toMatch(/from:\s*MILA_REMITENTE/);
      expect(s, f).toMatch(/replyTo:\s*MILA_CORREO/);
      expect(s, f).not.toMatch(/EMAIL_FROM|AVISO_FROM|from:\s*c\.from/);
    }
  });

  it("REQ-11284: en las carpetas de Mila, todo archivo que llama a sendEmail usa MILA_REMITENTE y ninguno escribe otro remitente de travelpuzzle", () => {
    for (const f of CARPETAS_DE_MILA.flatMap(archivos)) {
      const s = leer(f);
      if (/sendEmail\s*\(/.test(s)) expect(s, f).toMatch(/MILA_REMITENTE/);
      expect(s, f).not.toMatch(/<(?!comercial@)[a-z0-9._-]+@travelpuzzle\.com\.mx>/i);
      expect(s, f).not.toMatch(/EMAIL_FROM|AVISO_FROM/);
    }
  });
});
