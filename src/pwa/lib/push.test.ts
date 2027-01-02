import { llaveAvisosQueFalta } from "../../ops/lib/worker-secrets";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { cabeceraVapid, endpointValido, llaveVapid, textoAviso } from "./push";
import { avisarPush, type PushDb } from "../push";

async function jwkDePrueba() {
  const par = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  return { par, jwk: JSON.stringify(await crypto.subtle.exportKey("jwk", par.privateKey)) };
}
const desde64 = (s: string) => Uint8Array.from(Buffer.from(s, "base64url"));

function baseFalsa(filas: { endpoint: string; lang: string }[]) {
  const escrito: unknown[][] = [];
  const db: PushDb = {
    prepare: (sql: string) => ({
      bind: (...v: unknown[]) => ({
        run: async () => { escrito.push([sql.split(" ")[0], ...v]); },
        all: async () => ({ results: filas }),
        first: async () => null,
      }),
    }),
  } as PushDb;
  return { db, escrito };
}

describe("avisos push", () => {
  it("REQ-12520: solo acepta direcciones de los servicios de aviso de los navegadores (sin SSRF)", () => {
    for (const ok of ["https://fcm.googleapis.com/fcm/send/abc", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://web.push.apple.com/QA", "https://db5p.notify.windows.com/w/?token=a"]) expect(endpointValido(ok)).toBe(true);
    for (const no of ["http://fcm.googleapis.com/x", "https://evil.com/fcm.googleapis.com", "https://fcm.googleapis.com.evil.com/x", "https://localhost/x", "x", 5]) expect(endpointValido(no)).toBe(false);
  });

  it("REQ-12520: firma VAPID válida para el origen del servicio; sin llave no hay avisos", async () => {
    const { par, jwk } = await jwkDePrueba();
    const llave = llaveVapid(jwk)!;
    expect(desde64(llave.publica)).toHaveLength(65);
    const h = await cabeceraVapid(llave, "https://fcm.googleapis.com/fcm/send/abc", 1_000_000);
    const [, jwt, k] = /^vapid t=(.+), k=(.+)$/.exec(h)!;
    expect(k).toBe(llave.publica);
    const [c, p, f] = jwt.split(".");
    expect(JSON.parse(Buffer.from(p, "base64url").toString())).toEqual({ aud: "https://fcm.googleapis.com", exp: 1000 + 43200, sub: "mailto:info@travelpuzzle.com.mx" });
    expect(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, par.publicKey, desde64(f), new TextEncoder().encode(`${c}.${p}`))).toBe(true);
    expect(llaveVapid(undefined)).toBeNull();
    expect(llaveVapid("{}")).toBeNull();
    expect(llaveVapid("no json")).toBeNull();
  });

  it("REQ-12520: textos de recordatorio y de cambio en los 6 idiomas", () => {
    for (const l of ["es", "en", "pt", "fr", "it", "de"]) expect(textoAviso(l, "cambio")).not.toBe(textoAviso(l, "recordatorio"));
    expect(textoAviso("xx", "cambio")).toBe(textoAviso("es", "cambio"));
  });

  it("REQ-12520: avisa a cada dispositivo del correo, borra el que ya no existe y nunca lanza", async () => {
    const { jwk } = await jwkDePrueba();
    const { db, escrito } = baseFalsa([{ endpoint: "https://fcm.googleapis.com/a", lang: "es" }, { endpoint: "https://fcm.googleapis.com/b", lang: "en" }]);
    const pedir = vi.fn(async (u: string) => ({ status: u.endsWith("/b") ? 410 : 201 }));
    await avisarPush(" Ana@Correo.mx ", "cambio", { db, jwk, fetch: pedir });
    expect(pedir).toHaveBeenCalledTimes(2);
    expect(escrito.filter((e) => e[0] === "UPDATE")).toHaveLength(2);
    expect(escrito.find((e) => e[0] === "DELETE")?.[1]).toBe("https://fcm.googleapis.com/b");
    await expect(avisarPush("a@b.mx", "cambio", { db, jwk, fetch: async () => { throw new Error("red"); } })).resolves.toBeUndefined();
    const sin = vi.fn();
    await avisarPush("a@b.mx", "cambio", { db, jwk: undefined, fetch: sin });
    expect(sin).not.toHaveBeenCalled();
  });
});

describe("dónde sale el aviso", () => {
  it("REQ-12520: recordatorios y cambios del operador avisan al teléfono; la reseña no", () => {
    const en = (f: string, t: string) => expect(readFileSync(f, "utf8")).toContain(t);
    en("src/app/api/cron/booking-emails/route.ts", "avisarPush(record.email, 'recordatorio')");
    en("src/app/api/cron/booking-emails/route.ts", "avisarPush(record.email, 'cambio')");
    en("src/app/api/freetour/booking-rejected/route.ts", "avisarPush(record.email, 'cambio')");
    en("src/acompanamiento/viajes-correos.ts", 'if (kind !== "review") await d.push?.(v.email)');
    en("src/acompanamiento/deps.ts", 'avisarPush(m.to, "cambio")');
    en("src/reservas-proveedor/resolucion.ts", '["confirmada", "rechazada", "vencida"].includes(estado)) await d.push?.(c.email)');
    en("src/reservas-proveedor/deps.ts", 'avisarPush(m.to, "recordatorio")');
  });
});

describe("llave de avisos en el deploy", () => {
  it("REQ-12520: el deploy genera VAPID_JWK una sola vez y sirve para firmar", () => {
    const nueva = llaveAvisosQueFalta([]);
    expect(llaveVapid(nueva.VAPID_JWK)?.publica).toHaveLength(87);
    expect(llaveAvisosQueFalta(["VAPID_JWK"])).toEqual({});
  });
});
