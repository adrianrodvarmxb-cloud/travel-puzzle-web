import { describe, it, expect, vi } from "vitest";
import { loadManageView, cancelByToken } from "./manage";

const TOKEN = "tok_abcdefghijklmnopqrstuv";
const record = {
  refNumber: "6782-20261030162746-244", tourExternalId: 6782, eventId: 631716684, adults: 2, children: 1, price: 0,
  email: "ana@example.com", firstName: "Ana", lastName: "P", phone: null,
  eventDate: "2026-11-02 10:00:00", eventUtcDate: "2026-11-02 16:00:00", language: "Spanish",
  status: "active", manageToken: TOKEN, createdAt: new Date(), updatedAt: new Date(),
};

function deps(over = {}) {
  return {
    findByToken: vi.fn(async (t: string) => (t === TOKEN ? record : null)),
    getRemote: vi.fn(async () => ({ status: "active", canBeCanceled: 1, canBeEdited: 1 })),
    setStatus: vi.fn(async () => {}),
    cancel: vi.fn(async () => ({ refNumber: record.refNumber })),
    notify: vi.fn(async () => "sent"),
    ...over,
  };
}

describe("página de la reserva", () => {
  it("token inválido o desconocido: no existe", async () => {
    expect(await loadManageView("x", deps())).toBeNull();
    expect(await loadManageView("tok_desconocido_123456789", deps())).toBeNull();
  });
  it("consulta a Freetour si se puede cancelar", async () => {
    const v = await loadManageView(TOKEN, deps());
    expect(v).toMatchObject({ status: "active", canCancel: true, offline: false });
  });
  it("si Freetour no permite cancelar, no ofrece el botón", async () => {
    const v = await loadManageView(TOKEN, deps({ getRemote: vi.fn(async () => ({ status: "active", canBeCanceled: 0, canBeEdited: 0 })) }));
    expect(v?.canCancel).toBe(false);
  });
  it("sincroniza el estado si Freetour dice otra cosa", async () => {
    const d = deps({ getRemote: vi.fn(async () => ({ status: "rejected", canBeCanceled: 0, canBeEdited: 0 })) });
    const v = await loadManageView(TOKEN, d);
    expect(v?.status).toBe("rejected");
    expect(d.setStatus).toHaveBeenCalledWith(record.refNumber, "rejected");
  });
  it("sin respuesta de Freetour muestra la reserva sin acciones", async () => {
    const v = await loadManageView(TOKEN, deps({ getRemote: vi.fn(async () => null) }));
    expect(v).toMatchObject({ offline: true, canCancel: false });
  });
});

describe("cancelar", () => {
  it("cancela en Freetour, marca la reserva y avisa al cliente", async () => {
    const d = deps();
    expect(await cancelByToken(TOKEN, d)).toBe("canceled");
    expect(d.cancel).toHaveBeenCalledWith({ refNumber: record.refNumber, eventId: 631716684, adults: 2, children: 1 });
    expect(d.setStatus).toHaveBeenCalledWith(record.refNumber, "canceled");
    expect(d.notify).toHaveBeenCalledWith(expect.objectContaining({ status: "canceled" }));
  });
  it("no cancela si no está permitido o ya estaba cancelada", async () => {
    const no = deps({ getRemote: vi.fn(async () => ({ status: "active", canBeCanceled: 0, canBeEdited: 0 })) });
    expect(await cancelByToken(TOKEN, no)).toBe("not_allowed");
    expect(no.cancel).not.toHaveBeenCalled();
    const ya = deps({ getRemote: vi.fn(async () => ({ status: "canceled", canBeCanceled: 0, canBeEdited: 0 })) });
    expect(await cancelByToken(TOKEN, ya)).toBe("already");
  });
  it("REQ-017: si Freetour niega el permiso (403), la cancelación queda solicitada al equipo y el cliente lo sabe", async () => {
    const err = Object.assign(new Error("Bookings are not allowed"), { status: 403, errorCode: 0 });
    const requestManual = vi.fn(async () => {});
    const d = { ...deps({ cancel: vi.fn(async () => { throw err; }) }), requestManual };
    expect(await cancelByToken(TOKEN, d)).toBe("requested");
    expect(requestManual).toHaveBeenCalledWith(expect.objectContaining({ refNumber: record.refNumber }));
    expect(d.setStatus).toHaveBeenCalledWith(record.refNumber, "cancel_requested");
    expect(d.notify).not.toHaveBeenCalled();
  });
  it("REQ-017: si ya es tarde (37) no se solicita a mano", async () => {
    const err = Object.assign(new Error("too late"), { status: 400, errorCode: 37 });
    const requestManual = vi.fn(async () => {});
    const d = { ...deps({ cancel: vi.fn(async () => { throw err; }) }), requestManual };
    expect(await cancelByToken(TOKEN, d)).toBe("not_allowed");
    expect(requestManual).not.toHaveBeenCalled();
  });
  it("REQ-017: con la cancelación solicitada, la página no vuelve a ofrecer cancelar ni cambiar", async () => {
    const d = deps({ findByToken: vi.fn(async () => ({ ...record, status: "cancel_requested" })) });
    const v = await loadManageView(TOKEN, d);
    expect(v).toMatchObject({ status: "cancel_requested", canCancel: false, canEdit: false });
    expect(d.setStatus).not.toHaveBeenCalled();
  });
  it("REQ-017: cuando el equipo la cancela en Freetour, la página muestra cancelada", async () => {
    const d = deps({ findByToken: vi.fn(async () => ({ ...record, status: "cancel_requested" })), getRemote: vi.fn(async () => ({ status: "canceled", canBeCanceled: 0, canBeEdited: 0 })) });
    expect((await loadManageView(TOKEN, d))?.status).toBe("canceled");
  });
  it("si Freetour falla, no marca nada ni avisa", async () => {
    const d = deps({ cancel: vi.fn(async () => { throw new Error("403"); }) });
    expect(await cancelByToken(TOKEN, d)).toBe("error");
    expect(d.setStatus).not.toHaveBeenCalled();
    expect(d.notify).not.toHaveBeenCalled();
  });
  it("token desconocido", async () => {
    expect(await cancelByToken("tok_desconocido_123456789", deps())).toBe("not_found");
  });
});

describe("REQ-066: modo 2, consultar antes de cancelar o editar", () => {
  it("REQ-066: antes de cancelar consulta GET /booking/{ref} en Freetour", async () => {
    const d = deps();
    await cancelByToken(TOKEN, d);
    expect(d.getRemote).toHaveBeenCalledWith(record.refNumber);
    expect(d.getRemote.mock.invocationCallOrder[0]).toBeLessThan(d.cancel.mock.invocationCallOrder[0]);
  });

  it("REQ-066: si la consulta dice que ya no se puede cancelar, no llama a cancelar", async () => {
    const d = deps({ getRemote: vi.fn(async () => ({ status: "active", canBeCanceled: 0, canBeEdited: 1 })) });
    expect(await cancelByToken(TOKEN, d)).toBe("not_allowed");
    expect(d.cancel).not.toHaveBeenCalled();
  });

  it("REQ-066: editar solo se ofrece en reservas gratis", async () => {
    expect((await loadManageView(TOKEN, deps()))?.canEdit).toBe(true);
    const paidRecord = { ...record, price: 20 };
    const v = await loadManageView(TOKEN, deps({ findByToken: vi.fn(async () => paidRecord) }));
    expect(v?.canEdit).toBe(false);
    expect(v?.canCancel).toBe(true);
  });

  it("REQ-066: pago a la llegada (cobro hoy 0, tour de pago) tampoco se edita", async () => {
    const arrival = { ...record, price: 0, fullPrice: 45 };
    expect((await loadManageView(TOKEN, deps({ findByToken: vi.fn(async () => arrival) })))?.canEdit).toBe(false);
  });
});

describe("REQ-12267: aviso de cancelación a mano", () => {
  const rechaza = () => vi.fn(async () => { throw Object.assign(new Error("403"), { status: 403 }); });
  it("REQ-12267: si otro envío ya apartó la solicitud, no se manda otro aviso", async () => {
    const requestManual = vi.fn(async () => {});
    const d = deps({ cancel: rechaza(), requestManual, setStatus: vi.fn(async () => false) });
    expect(await cancelByToken(TOKEN, d)).toBe("requested");
    expect(requestManual).not.toHaveBeenCalled();
  });
  it("REQ-12267: si el aviso falla, el estado regresa para poder reintentar", async () => {
    const setStatus = vi.fn(async () => true);
    const d = deps({ cancel: rechaza(), setStatus, requestManual: vi.fn(async () => { throw new Error("correo"); }) });
    await expect(cancelByToken(TOKEN, d)).rejects.toThrow("correo");
    expect(setStatus).toHaveBeenLastCalledWith(record.refNumber, "active");
  });
});
