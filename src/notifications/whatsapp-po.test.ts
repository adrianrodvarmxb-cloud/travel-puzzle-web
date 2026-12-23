// REQ-11342: aviso al PO por WhatsApp de venta, cobro, cancelación y reembolso. npx vitest run src/notifications/whatsapp-po.test.ts
import { describe, it, expect, vi } from "vitest";
import { textoWhatsAppPO, vaPorWhatsAppPO } from "./lib/whatsapp-po";
import { whatsappAlPO, conWhatsAppPO } from "./whatsapp-po";

const env = { MILA_AVISOS_URL: "https://mila/api/avisos", MILA_AVISOS_SECRET: "s", RESUMEN_DESTINOS: "5215550000001,5215550000002|5215536490320" };

describe("REQ-11342: aviso al PO por WhatsApp de cada venta, cobro, cancelación y reembolso", () => {
  it("REQ-11342: la venta pagada (caso real SOL-20261212-106D) va a los dos números del PO, no al de Claudia, con el asunto en negritas", async () => {
    const f = vi.fn(async () => ({ ok: true, status: 200 }));
    const n = await whatsappAlPO("Pago recibido SOL-20261212-106D · Total $308.00", "Pago recibido SOL-20261212-106D · Total $308.00\n\nCementerio de la Recoleta", env, f, () => {});
    expect(n).toBe(2);
    const cuerpos = f.mock.calls.map((c) => JSON.parse((c as unknown as [string, { body: string }])[1].body));
    expect(cuerpos.map((b) => b.numero)).toEqual(["5215550000001", "5215550000002"]);
    expect(cuerpos[0]).toMatchObject({ negocio: "travel-puzzle", texto: "*Pago recibido SOL-20261212-106D · Total $308.00*\nCementerio de la Recoleta" });
  });
  it("REQ-11342: cancelación y reembolso de Mila también salen; la tarjeta retenida no se duplica (ya tiene REQ-11252)", async () => {
    const f = vi.fn(async () => ({ ok: true, status: 200 }));
    expect(await whatsappAlPO("Mila canceló SOL-1", "x", env, f, () => {})).toBe(2);
    expect(await whatsappAlPO("Reembolso hecho SOL-1", "x", env, f, () => {})).toBe(2);
    expect(await whatsappAlPO("Tarjeta retenida SOL-1 · $308.00", "x", env, f, () => {})).toBe(0);
    expect(vaPorWhatsAppPO("Retención liberada SOL-1")).toBe(true);
  });
  it("REQ-11342: el correo al equipo sale aunque el WhatsApp falle; sin puente no se llama a nadie", async () => {
    const correo = vi.fn(async () => "ok");
    const malo = vi.fn(async () => { throw new Error("red"); });
    const send = conWhatsAppPO(correo, env, malo);
    await expect(send({ subject: "Pago recibido SOL-1", text: "t", html: "" } as never)).resolves.toBe("ok");
    expect(correo).toHaveBeenCalledOnce();
    const f = vi.fn(async () => ({ ok: true, status: 200 }));
    expect(await whatsappAlPO("Pago recibido SOL-1", "t", { RESUMEN_DESTINOS: env.RESUMEN_DESTINOS }, f, () => {})).toBe(0);
    expect(f).not.toHaveBeenCalled();
  });
  it("REQ-11342: texto corto: sin repetir el asunto, sin líneas vacías de más y con tope de 900", () => {
    expect(textoWhatsAppPO("A", "A\n\n\n\nuno\n\n\n\ndos")).toBe("*A*\nuno\n\ndos");
    expect(textoWhatsAppPO("A", "x".repeat(2000)).length).toBe(900);
  });
});

describe("REQ-11641: el aviso al PO no depende del correo", () => {
  const dest = { RESUMEN_DESTINOS: "5215550000001:correo,5215550000002", WA_AVISOS_URL: "https://mila.example", WA_AVISOS_SECRET: "s".repeat(20) };
  it("REQ-11641: si el correo falla, el WhatsApp sale igual; solo falla si fallan los dos", async () => {
    const correo = vi.fn(async () => { throw new Error("Resend 500"); });
    const ok = vi.fn(async () => ({ ok: true, status: 200 }));
    await expect(conWhatsAppPO(correo, env, ok)({ subject: "Pago recibido SOL-1", text: "t" })).resolves.toBeUndefined();
    expect(ok).toHaveBeenCalled();
    const malo = vi.fn(async () => { throw new Error("red"); });
    await expect(conWhatsAppPO(correo, env, malo)({ subject: "Pago recibido SOL-1", text: "t" })).rejects.toThrow("Resend 500");
  });
});
