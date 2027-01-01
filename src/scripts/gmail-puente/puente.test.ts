// npx vitest run src/scripts/gmail-puente/puente.test.ts
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { tokenDeAcceso } from "../../proveedores/gmail";

const URL_PUENTE = "https://script.google.com/macros/s/abc/exec";
const LLAVE = "llave-".repeat(8);
const respuesta = (cuerpo: string, status = 200) => vi.fn(async () => new Response(cuerpo, { status })) as unknown as typeof fetch;

describe("REQ-12536: el lector pide el permiso al puente", () => {
  it("REQ-12536: manda la llave por POST (nunca en la dirección) y usa el permiso que recibe", async () => {
    const f = respuesta(JSON.stringify({ access_token: "t1" }));
    await expect(tokenDeAcceso({ url: URL_PUENTE, llave: LLAVE }, f)).resolves.toBe("t1");
    const [url, init] = vi.mocked(f).mock.calls[0];
    expect(url).toBe(URL_PUENTE);
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({ llave: LLAVE });
  });
  it("REQ-12536: sin permiso o con una página de error, falla sin repetir la llave ni el cuerpo", async () => {
    for (const f of [respuesta(JSON.stringify({ error: "no_autorizado" })), respuesta(`<html>${LLAVE}</html>`, 500)]) {
      const e = await tokenDeAcceso({ url: URL_PUENTE, llave: LLAVE }, f).then(() => null, (x: Error) => x.message);
      expect(e).toMatch(/^gmail puente \d+: (no_autorizado|sin detalle)$/);
    }
  });
});

describe("REQ-12536: el script de Apps Script", () => {
  const correr = (guardada: string | null, cuerpo: string) => {
    const ctx = {
      PropertiesService: { getScriptProperties: () => ({ getProperty: () => guardada }) },
      ScriptApp: { getOAuthToken: () => "permiso" },
      ContentService: { MimeType: { JSON: "json" }, createTextOutput: (t: string) => ({ setMimeType: () => t }) },
      e: { postData: { contents: cuerpo } },
    };
    return JSON.parse(runInNewContext(`${readFileSync("src/scripts/gmail-puente/Code.gs", "utf8")}\ndoPost(e)`, ctx) as string);
  };
  it("REQ-12536: solo entrega el permiso con la llave exacta", () => {
    expect(correr(LLAVE, JSON.stringify({ llave: LLAVE }))).toEqual({ access_token: "permiso" });
    for (const [g, c] of [[LLAVE, JSON.stringify({ llave: "otra" })], [LLAVE, "basura"], [null, "{}"], [null, JSON.stringify({ llave: null })], ["", JSON.stringify({ llave: "" })]] as const)
      expect(correr(g, c)).toEqual({ error: "no_autorizado" });
  });
  it("REQ-12536: el permiso es solo de lectura", () => {
    const m = JSON.parse(readFileSync("src/scripts/gmail-puente/appsscript.json", "utf8"));
    expect(m.oauthScopes).toEqual(["https://www.googleapis.com/auth/gmail.readonly"]);
  });
});
