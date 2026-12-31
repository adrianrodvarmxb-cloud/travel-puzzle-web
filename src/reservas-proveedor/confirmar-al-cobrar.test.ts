// REQ-12390: cobrar desde el panel cierra la reserva que el operador ya confirmó y esperaba revisión.
import { describe, expect, it, vi } from "vitest";
import { confirmar } from "./lib/estado";
import { avisoRespuestaEnlace } from "./lib/avisos";
import { dbDePrueba, sembrar } from "./prueba-db";
import { createReservasRepo, type Detalle } from "./repo";
import { confirmarAlCobrar } from "./resolucion";
import { settleHold, type SettleDeps } from "@/payments/settle";

const REF = "SOL-20261211-ABCD";
const AHORA = new Date("2026-12-12T08:00:00.000Z");

async function enRevision(motivos: string[], extra: Partial<Detalle> = {}, numero: string | null = "N-1") {
  const { db, sql } = dbDePrueba();
  sembrar(sql, { reservaModo: "directo", aprobadasPrevias: 5 });
  sql.prepare(`UPDATE "Proveedor" SET "id"='fantastica-china'`).run();
  const repo = createReservasRepo(db);
  await repo.crear({ id: "rs_1", ref: REF, proveedorId: "fantastica-china", estado: "revision", messageId: "<m>", tokenHash: null, enviadaAt: "2026-12-11T12:00:00.000Z", corteAt: null, recordatorios: 0,
    confirmacionProveedor: numero, confirmadoPor: "Paula", createdAt: "2026-12-11T12:00:00.000Z",
    detalle: { viaje: "Gran Lujo", proveedor: "Fantástica China", idioma: "es", zonaHoraria: "Asia/Shanghai", para: [], cc: [], contacto: "", fecha: "2027-03-10", hora: "09:00", personas: 3, motivos, ...extra } });
  const correos: { subject: string; text: string }[] = [];
  const cliente = { cliente: (r: string) => repo.cliente(r), correo: async (m: { subject: string; text: string }) => { correos.push(m); }, logoUrl: "l", siteUrl: "https://travelpuzzle.com.mx" };
  return { repo, correos, cliente, cerrar: () => confirmarAlCobrar(REF, { repo, ahora: AHORA, cliente }) };
}

describe("REQ-12390: al cobrar con el OK del PO, la reserva en revisión se confirma", () => {
  it("REQ-12390: Gran Lujo queda confirmada y el comprobante trae número, teléfono e importe de cancelación", async () => {
    const t = await enRevision(["cancelacion"], { cancelacion: "30 % desde el 1 de febrero" });
    expect(await t.cerrar()).toBe(true);
    expect((await t.repo.porFolio(REF))?.estado).toBe("confirmada");
    expect(t.correos).toHaveLength(1);
    expect(t.correos[0].text).toContain("N-1");
    expect(t.correos[0].text).toContain("Importe que el operador fijó para tu reserva: 30 % desde el 1 de febrero");
    expect(await t.cerrar(), "un segundo cobro no repite el correo").toBe(false);
    expect(t.correos).toHaveLength(1);
  });
  it.each([["punto"], ["nota"], ["precio"]])("REQ-12390: el motivo «%s» también se cierra al cobrar", async (m) => {
    expect(await (await enRevision([m])).cerrar()).toBe(true);
  });
  it("REQ-12390: con otra fecha, hora o personas, sin número, por correo o cancelada NO se confirma: el comprobante mentiría", async () => {
    for (const t of [await enRevision(["fecha"]), await enRevision(["cancelacion", "hora"]), await enRevision(["personas"]), await enRevision([]), await enRevision(["cancelacion"], {}, null),
      await enRevision(["nota"], { rechazoPorCorreo: true }), await enRevision(["nota"], { canceladaPorCliente: "2026-12-12" }), await enRevision(["nota"], { cambioDeFecha: { desde: "2027-03-09", pedidoAt: "x" } })]) {
      expect(await t.cerrar()).toBe(false);
      expect((await t.repo.porFolio(REF))?.estado).toBe("revision");
      expect(t.correos).toHaveLength(0);
    }
  });
  it("REQ-12390: el aviso al PO dice qué pasa al cobrar según el motivo", () => {
    const r = { folio: "TP-1", proveedor: "Op", viaje: "V" };
    const pedido = { fecha: "2027-03-10", personas: 2 };
    const c = { numeroConfirmacion: "N", confirmadoPor: "P", fecha: "2027-03-10", personas: 2 };
    const m = (x: typeof c, cancelacion?: string) => { const k = confirmar("enviada", pedido, x, { precioSeMantiene: true, cancelacion }); return k.ok ? k.motivos : []; };
    expect(avisoRespuestaEnlace(r, { estado: "revision", motivos: m(c, "30 %") }).texto).toContain("la reserva queda confirmada y le llega su comprobante");
    expect(avisoRespuestaEnlace(r, { estado: "revision", motivos: m({ ...c, personas: 3 }) }).texto).toContain("solo le llega el recibo del pago");
  });
});

describe("REQ-12390: settleHold", () => {
  const deps = (confirmarAlCobrar: SettleDeps["confirmarAlCobrar"]) => ({
    enabled: true, now: AHORA, siteUrl: "s", logoUrl: "l", confirmarAlCobrar,
    findHeld: async () => ({ payment: { id: "p", paymentIntent: "pi", amountCentavos: 1000000, originalAmount: 500, originalCurrency: "USD", kind: "anticipo" }, request: { id: "r", ref: REF, tripTitle: "V", email: "a@example.com", firstName: "Ana", date: "2027-03-10", adults: 2, children: 0, infants: 0 } }),
    capture: vi.fn(async () => ({})), cancel: vi.fn(), markCaptured: async () => true, markReleased: async () => true, setRequestStatus: async () => {}, sendCustomer: vi.fn(async () => {}), sendTeam: vi.fn(async () => {}),
  }) as unknown as SettleDeps & { sendCustomer: ReturnType<typeof vi.fn>; capture: ReturnType<typeof vi.fn> };
  const cobrar = (d: SettleDeps) => settleHold({ ref: REF, action: "capture", poApproved: true }, d);
  it("REQ-12390: con comprobante no sale el recibo genérico; sin él o si falla, sí", async () => {
    const con = deps(async () => true); await cobrar(con);
    expect(con.sendCustomer).not.toHaveBeenCalled();
    for (const f of [async () => false, async () => { throw new Error("db"); }]) {
      const d = deps(f);
      expect(await cobrar(d)).toMatchObject({ ok: true, result: "captured" });
      expect(d.sendCustomer).toHaveBeenCalledTimes(1);
    }
  });
  it("REQ-12390: si Stripe no cobra, la reserva no se confirma", async () => {
    const f = vi.fn(async () => true);
    const d = deps(f); d.sleep = async () => {}; d.capture.mockRejectedValue(new Error("caído"));
    expect(await cobrar(d)).toMatchObject({ ok: false, code: "stripe_error" });
    expect(f).not.toHaveBeenCalled();
  });
});
