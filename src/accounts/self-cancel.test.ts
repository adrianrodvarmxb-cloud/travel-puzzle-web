import { describe, it, expect, vi } from "vitest";
import { previewSelfCancel, requestSelfCancel, type SelfCancelDeps } from "./self-cancel";
import { accountBookings, type TripRequestRow } from "./lib/bookings";
import { milaHref, porCliente, selfCancelCode, selfCancelMessage, selfCancelPreview } from "./lib/self-cancel";
import type { CancelDeps, TangolBookingToCancel } from "../tangol/cancel";

const NOW = new Date("2026-12-13T12:00:00Z");
const booking = (o: Partial<TangolBookingToCancel> = {}): TangolBookingToCancel => ({
  bookingReference: "SOL-1", bookingConfirmation: "OX2600", currency: "USD", tourDate: "2026-12-20", hoursCancelation: 48, status: "CONFIRMED", modoTest: false, ...o,
});

function cancelDeps(o: Partial<CancelDeps> = {}, b: TangolBookingToCancel | null = booking()) {
  const team: { subject: string; text: string }[] = [];
  const d: CancelDeps = {
    enabled: true,
    now: () => NOW,
    loadBooking: vi.fn(async () => b),
    claimCancel: vi.fn(async () => true),
    cancelBooking: vi.fn(async () => ({ outcome: "canceled", totalCancelAmount: 0, currency: "USD" }) as never),
    getBookingDetails: vi.fn(async () => ({}) as never),
    markCanceled: vi.fn(async () => undefined),
    notifyTeam: vi.fn(async (m) => { team.push(m); }),
    releaseClaim: vi.fn(async () => undefined),
    notifyCustomer: vi.fn(async () => undefined),
    ...o,
  };
  return { d, team };
}

const deps = (cd: CancelDeps, owner: string | null = "Ana@Correo.com"): SelfCancelDeps => ({
  findOwner: vi.fn(async () => (owner ? { email: owner } : null)),
  cancelDeps: vi.fn(async () => cd),
});

describe("REQ-11398: el cliente cancela su reserva de Tangol desde Mi cuenta", () => {
  it("REQ-11398: el titular dentro del plazo cancela; el PO recibe que la pidió el cliente y que el reembolso lo aprueba él", async () => {
    const { d, team } = cancelDeps();
    const code = await requestSelfCancel("SOL-1", " ana@correo.com ", deps(d));
    expect(code).toBe("ok");
    expect(d.cancelBooking).toHaveBeenCalledTimes(1);
    expect(d.notifyCustomer).toHaveBeenCalledTimes(1);
    expect(team).toHaveLength(1);
    expect(team[0].subject).toContain("la pidió el cliente desde Mi cuenta");
    expect(team[0].text).toMatch(/apruébalo tú cuando Tangol devuelva/);
  });

  it("REQ-11398: otro correo no ve ni cancela la reserva (como si no existiera)", async () => {
    const { d } = cancelDeps();
    expect(await requestSelfCancel("SOL-1", "otro@correo.com", deps(d))).toBeNull();
    expect(await previewSelfCancel("SOL-1", "otro@correo.com", deps(d))).toBeNull();
    expect(await requestSelfCancel("SOL-1", "ana@correo.com", deps(d, null))).toBeNull();
    expect(d.cancelBooking).not.toHaveBeenCalled();
  });

  it("REQ-11398: con la cancelación apagada no se llama a Tangol", async () => {
    const { d } = cancelDeps({ enabled: false });
    expect(await requestSelfCancel("SOL-1", "ana@correo.com", deps(d))).toBeNull();
    expect(await previewSelfCancel("SOL-1", "ana@correo.com", deps(d))).toBeNull();
    expect(d.cancelBooking).not.toHaveBeenCalled();
  });

  it("REQ-11398: fuera del plazo sin cargo no se cancela solo: lo atiende Mila", async () => {
    const { d } = cancelDeps({}, booking({ tourDate: "2026-12-14", hoursCancelation: 48 }));
    expect(await previewSelfCancel("SOL-1", "ana@correo.com", deps(d))).toEqual({ action: "advisor", reason: expect.stringMatching(/Ya pasó el plazo/) });
    expect(await requestSelfCancel("SOL-1", "ana@correo.com", deps(d))).toBe("advisor");
    expect(d.cancelBooking).not.toHaveBeenCalled();
  });

  it("REQ-11398: la vista previa da la fecha límite sin cargo en palabras", async () => {
    const { d } = cancelDeps();
    expect(await previewSelfCancel("SOL-1", "ana@correo.com", deps(d))).toEqual({ action: "cancel", deadlineLabel: "18 de diciembre de 2026, 00:00 (hora UTC)" });
    expect(selfCancelPreview({ action: "advisor", reason: "no_window" })).toEqual({ action: "advisor", reason: expect.stringMatching(/la atiende Mila/) });
  });

  it("REQ-11398: un doble envío no cancela dos veces", async () => {
    const { d } = cancelDeps({ claimCancel: vi.fn(async () => false) });
    expect(await requestSelfCancel("SOL-1", "ana@correo.com", deps(d))).toBe("duplicate");
    expect(d.cancelBooking).not.toHaveBeenCalled();
  });

  it("REQ-11398: si Tangol rechaza, la reserva sigue y el cliente va con Mila; un error no truena", async () => {
    const { d } = cancelDeps({ cancelBooking: vi.fn(async () => ({ outcome: "rejected", error: { code: "X", message: "no" } }) as never) });
    expect(await requestSelfCancel("SOL-1", "ana@correo.com", deps(d))).toBe("rejected");
    expect(d.releaseClaim).toHaveBeenCalled();
    const { d: d2 } = cancelDeps({ loadBooking: vi.fn(async () => { throw new Error("red"); }) });
    expect(await requestSelfCancel("SOL-1", "ana@correo.com", deps(d2))).toBe("error");
  });

  it("REQ-11398: mensajes al cliente sin montos ni penalidades; códigos desconocidos no muestran nada", () => {
    for (const c of ["ok", "advisor", "duplicate", "rejected", "review", "error"]) {
      const m = selfCancelMessage(c);
      expect(m).toBeTruthy();
      expect(m).not.toMatch(/\$|USD|MXN|penalidad|neto|comisi/i);
    }
    expect(selfCancelMessage("<script>")).toBeNull();
    expect(selfCancelMessage(undefined)).toBeNull();
    expect(selfCancelCode(null)).toBe("error");
    expect(selfCancelCode({ ok: false, code: "not_found" })).toBe("error");
  });

  it("REQ-11398: un solo escalón de retención: Mila con el folio para cambiar la fecha; sin WhatsApp, /contacto", () => {
    const h = milaHref("+52 1 55 3649 0320", "SOL-1", "fecha");
    expect(h.startsWith("https://wa.me/5215536490320?text=")).toBe(true);
    expect(decodeURIComponent(h)).toContain("cambiar la fecha de mi reserva SOL-1");
    expect(milaHref(null, "SOL-1", "ayuda")).toBe("/contacto");
  });

  it("REQ-11398: porCliente solo cambia el aviso al PO", async () => {
    const { d } = cancelDeps();
    const w = porCliente(d);
    expect(w.cancelBooking).toBe(d.cancelBooking);
    await w.notifyTeam({ subject: "S", text: "T" });
    expect(d.notifyTeam).toHaveBeenCalledWith({ subject: "S (la pidió el cliente desde Mi cuenta)", text: expect.stringContaining("T") });
  });
});

describe("REQ-11398: «Cancelar mi reserva» en la lista de Mis reservas", () => {
  const now = new Date("2026-12-13T12:00:00Z");
  const row = (o: Partial<TripRequestRow> = {}): TripRequestRow => ({
    ref: "SOL-1", tripTitle: "Minitrekking", date: "2026-12-20", status: "paid", createdAt: now,
    booking: { provider: "tangol", status: "CONFIRMED", supplierReference: "OX2600", delivery: null }, ...o,
  });

  it("REQ-11398: Tangol confirmada y próxima con la cancelación encendida → enlace", () => {
    const [b] = accountBookings({ tours: [], requests: [row()], now, selfCancel: true });
    expect(b.cancelHref).toBe("/mi-cuenta/reservas/SOL-1/cancelar");
  });

  it("REQ-11398: sin bandera, pasada, Big Bus, cancelada o sin número de Tangol → sin enlace", () => {
    const sin = (r: TripRequestRow, selfCancel = true) => accountBookings({ tours: [], requests: [r], now, selfCancel })[0].cancelHref;
    expect(sin(row(), false)).toBeUndefined();
    expect(sin(row({ date: "2026-12-01" }))).toBeUndefined();
    expect(sin(row({ booking: { provider: "bigbus-octo", status: "CONFIRMED", supplierReference: "BB-1", delivery: null } }))).toBeUndefined();
    expect(sin(row({ booking: { provider: "tangol", status: "CANCELLED", supplierReference: "OX2600", delivery: null } }))).toBeUndefined();
    expect(sin(row({ booking: { provider: "tangol", status: "CONFIRMED", supplierReference: null, delivery: null } }))).toBeUndefined();
  });
});
