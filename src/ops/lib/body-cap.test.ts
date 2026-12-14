import { describe, it, expect } from "vitest";
import { leerCuerpoConTope } from "./body-cap";

const req = (body: BodyInit | null, headers: Record<string, string> = {}) => new Request("https://x.test/api", { method: "POST", body, headers, ...(body instanceof ReadableStream ? { duplex: "half" } : {}) } as RequestInit);

function enTrozos(total: number, trozo = 1024): ReadableStream<Uint8Array> {
  let enviado = 0;
  return new ReadableStream({
    pull(c) {
      if (enviado >= total) return c.close();
      const n = Math.min(trozo, total - enviado);
      enviado += n;
      c.enqueue(new Uint8Array(n).fill(97));
    },
  });
}

describe("REQ-11294: los reportes del navegador no se leen sin tope", () => {
  it("REQ-11294: un cuerpo dentro del tope se lee completo", async () => {
    expect(await leerCuerpoConTope(req('{"a":1}'), 100)).toBe('{"a":1}');
  });
  it("REQ-11294: Content-Length mayor al tope se rechaza sin leer", async () => {
    expect(await leerCuerpoConTope(req("x", { "content-length": "999999" }), 100)).toBeNull();
  });
  it("REQ-11294: sin Content-Length (envío por trozos) se corta al pasar el tope", async () => {
    expect(await leerCuerpoConTope(req(enTrozos(50_000)), 16_000)).toBeNull();
    expect(await leerCuerpoConTope(req(enTrozos(10_000)), 16_000)).toBe("a".repeat(10_000));
  });
  it("REQ-11294: sin cuerpo da texto vacío", async () => {
    expect(await leerCuerpoConTope(req(null), 100)).toBe("");
  });
});
