import { describe, it, expect, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { limitPost } from "./limite-post";

const post = (path: string, headers: Record<string, string> = {}, method = "POST") =>
  new Request(`https://travelpuzzle.com.mx${path}`, { method, headers: { "cf-connecting-ip": "203.0.113.7", ...headers } });
const limiter = (success: boolean) => ({ limit: vi.fn(async (_: { key: string }) => ({ success })) });

describe("REQ-11005: tope de POST por IP", () => {
  it("REQ-11005: pasado el tope responde 429 en el idioma de la página", async () => {
    for (const path of ["/api/freetour/booking", "/api/cuenta/enlace", "/api/admin/contrasena/enlace", "/api/viajes/solicitud", "/api/contacto", "/api/client-error", "/api/auth/callback/credentials"]) {
      const l = limiter(false);
      const r = await limitPost(post(path), l);
      expect(r?.status, path).toBe(429);
      expect(l.limit).toHaveBeenCalledWith({ key: `${path}:203.0.113.7` });
    }
    const en = await limitPost(post("/api/contacto", { referer: "https://travelpuzzle.com.mx/en/ayuda" }), limiter(false));
    expect((await en!.json()).error).toMatch(/Too many attempts/);
    const es = await limitPost(post("/api/contacto/"), limiter(false));
    expect((await es!.json()).error).toMatch(/Demasiados intentos/);
  });
  it("REQ-11767: la plática con Mila también tiene tope por IP", async () => {
    expect((await limitPost(post("/api/reserva/mila"), limiter(false)))?.status).toBe(429);
  });
  it("REQ-11742: el conector tiene tope por IP, más alto porque ChatGPT y Claude llegan por pocas IP, y sin rutas internas en la respuesta", async () => {
    vi.useFakeTimers();
    try {
      const llaves = new Set<string>();
      for (let s = 0; s < 120; s++) {
        vi.setSystemTime(1_800_000_000_000 + s * 1000);
        const l = limiter(true);
        expect(await limitPost(post("/api/mcp"), l)).toBeNull();
        llaves.add(l.limit.mock.calls[0][0].key);
      }
      expect(llaves.size).toBe(12); // 12 contadores de 10 por minuto = 120 por minuto
    } finally { vi.useRealTimers(); }
    const no = await limitPost(post("/api/mcp"), limiter(false));
    expect(no?.status).toBe(429);
    expect(JSON.stringify(await no!.json())).not.toContain("admin");
  });
  it("REQ-11005: dentro del tope, en lectura, en otra ruta, en llamadas internas o con el contador caído, sigue", async () => {
    expect(await limitPost(post("/api/contacto"), limiter(true))).toBeNull();
    expect(await limitPost(post("/api/contacto", {}, "GET"), limiter(false))).toBeNull();
    expect(await limitPost(post("/api/stripe/webhook"), limiter(false))).toBeNull();
    expect(await limitPost(new Request("https://internal/api/contacto", { method: "POST" }), limiter(false))).toBeNull();
    expect(await limitPost(post("/api/contacto"), { limit: async () => { throw new Error("x"); } })).toBeNull();
    expect(await limitPost(post("/api/contacto"), undefined)).toBeNull();
  });
  it("REQ-11005: las rutas existen y el Worker aplica el tope antes del sitio", () => {
    const src = readFileSync("src/ops/lib/limite-post.ts", "utf8");
    for (const [, p] of src.matchAll(/"\/api\/((?!auth)[^"]+)"/g)) expect(existsSync(`src/app/api/${p}/route.ts`), p).toBe(true);
    expect(readFileSync("worker.ts", "utf8")).toMatch(/limitPost\(request, env\.POST_LIMIT\)/);
    expect(readFileSync("wrangler.jsonc", "utf8")).toMatch(/"name": "POST_LIMIT", "namespace_id": "11005", "simple": \{ "limit": 10, "period": 60 \}/);
  });
});
