import { describe, it, expect, vi } from "vitest";
import { POST as clientError } from "@/app/api/client-error/route";
import { POST as cspReport } from "@/app/api/csp-report/route";

function trozos(total: number): ReadableStream<Uint8Array> {
  let n = 0;
  return new ReadableStream({ pull(c) { if (n >= total) return c.close(); n += 4096; c.enqueue(new Uint8Array(4096).fill(97)); } });
}
const post = (body: BodyInit) => new Request("https://travelpuzzle.com.mx/api/x", { method: "POST", body, duplex: "half" } as RequestInit);

describe("REQ-11294: rutas de reportes del navegador con tope de cuerpo", () => {
  it("REQ-11294: /api/client-error responde 413 a un cuerpo por trozos de 1 MB sin registrar nada", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await clientError(post(trozos(1_000_000)) as never);
    expect(res.status).toBe(413);
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });
  it("REQ-11294: /api/client-error sigue registrando un reporte normal (204), sin el token de la ruta", async () => {
    const lines: string[] = [];
    const log = vi.spyOn(console, "error").mockImplementation((l: string) => { lines.push(l); });
    const res = await clientError(post(JSON.stringify({ message: "boom", path: "/reserva/AbCdEfGhIjKlMnOpQrStUvWxYz012345" })) as never);
    expect(res.status).toBe(204);
    expect(lines.join()).toContain('"/reserva/:id"');
    log.mockRestore();
  });
  it("REQ-11294: /api/csp-report ignora un cuerpo por trozos enorme y responde 204", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await cspReport(post(trozos(1_000_000)))).status).toBe(204);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
