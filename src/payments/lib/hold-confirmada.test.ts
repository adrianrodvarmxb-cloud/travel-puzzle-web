import { describe, it, expect } from "vitest";
import { reservaVivaConProveedor, diaAvisoConfirmada, buildAvisoConfirmadaPO } from "./hold-confirmada";

const DAY = 86_400_000;
const heldAt = new Date("2026-12-01T18:00:00Z");

describe("REQ-11344: reserva viva con el proveedor", () => {
  it("REQ-11344: OctoBooking de Tangol en CONFIRMED, CONFIRM_FAILED, PENDING_REVIEW o RESERVING cuenta como viva", () => {
    for (const status of ["CONFIRMED", "CONFIRM_FAILED", "PENDING_REVIEW", "RESERVING"]) {
      const v = reservaVivaConProveedor([{ provider: "tangol", status, supplierReference: "OX2528" }], []);
      expect(v, status).toMatchObject({ proveedor: "Tangol" });
    }
    expect(reservaVivaConProveedor([{ provider: "tangol", status: "CONFIRMED", supplierReference: "OX2528" }], [])?.numero).toBe("OX2528");
  });
  it("REQ-11344: Big Bus confirmada también cuenta", () => {
    expect(reservaVivaConProveedor([{ provider: "bigbus-octo", status: "CONFIRMED", supplierReference: "BB-1" }], [])).toMatchObject({ proveedor: "Big Bus", numero: "BB-1" });
  });
  it("REQ-11344: REJECTED, CANCELLED o EXPIRED no atan la retención", () => {
    for (const status of ["REJECTED", "CANCELLED", "EXPIRED"]) {
      expect(reservaVivaConProveedor([{ provider: "tangol", status, supplierReference: null }], []), status).toBeNull();
    }
  });
  it("REQ-11344: ReservaSolicitud 'confirmada' cuenta como viva con su número y proveedor", () => {
    const v = reservaVivaConProveedor([], [{ estado: "confirmada", confirmacionProveedor: "CONF-9", proveedor: "Exotic Escapes" }]);
    expect(v).toEqual({ proveedor: "Exotic Escapes", numero: "CONF-9", estado: "confirmada por el proveedor" });
  });
  it("REQ-11344: solicitudes abiertas, rechazadas o vencidas no cuentan", () => {
    for (const estado of ["enviada", "recordada", "rechazada", "vencida", "revision", "pendiente_aprobacion"]) {
      expect(reservaVivaConProveedor([], [{ estado, confirmacionProveedor: null, proveedor: "X" }]), estado).toBeNull();
    }
  });
  it("REQ-11344: una confirmada gana sobre una en revisión (el aviso da el número real)", () => {
    const v = reservaVivaConProveedor([{ provider: "tangol", status: "RESERVING", supplierReference: null }, { provider: "tangol", status: "CONFIRMED", supplierReference: "OX1" }], []);
    expect(v?.numero).toBe("OX1");
  });
});

describe("REQ-11344: día del aviso urgente", () => {
  const at = (d: number) => new Date(heldAt.getTime() + d * DAY);
  it("REQ-11344: antes del día 5 no avisa; días 5 y 6 avisan; 7 en adelante, aviso de vencida", () => {
    expect(diaAvisoConfirmada(heldAt, at(4.9))).toBeNull();
    expect(diaAvisoConfirmada(heldAt, at(5))).toBe(5);
    expect(diaAvisoConfirmada(heldAt, at(5.9))).toBe(5);
    expect(diaAvisoConfirmada(heldAt, at(6.1))).toBe(6);
    expect(diaAvisoConfirmada(heldAt, at(7.2))).toBe(7);
    expect(diaAvisoConfirmada(heldAt, at(12))).toBe(7);
    expect(diaAvisoConfirmada(new Date("x"), at(6))).toBeNull();
  });
});

describe("REQ-11344: texto del aviso al PO", () => {
  const base = { ref: "SOL-20261212-106D", tripTitle: "Tour Tigre", centavos: 250000, heldAt, adminUrl: "https://tp.test/admin/solicitudes", viva: { proveedor: "Tangol", numero: "OX2528", estado: "confirmada" } };
  it("REQ-11344: días 5 y 6 llevan folio, proveedor, número, fecha límite y que el barrido no libera ni cobra", () => {
    const { asunto, texto } = buildAvisoConfirmadaPO({ ...base, dia: 5 });
    expect(asunto).toContain("URGENTE");
    expect(asunto).toContain("SOL-20261212-106D");
    expect(texto).toContain("Tangol");
    expect(texto).toContain("OX2528");
    expect(texto).toContain("$2,500");
    expect(texto).toMatch(/Fecha límite de la retención: \S+ 8 de diciembre/);
    expect(texto).toContain("no la libera ni la cobra");
    expect(texto).toContain("https://tp.test/admin/solicitudes");
  });
  it("REQ-11344: sin número del proveedor lo dice", () => {
    expect(buildAvisoConfirmadaPO({ ...base, dia: 6, viva: { proveedor: "Tangol", numero: null, estado: "reservando" } }).texto).toContain("Número del proveedor: sin número todavía");
  });
  it("REQ-11344: día 7 avisa que venció sin liberarla", () => {
    const { asunto, texto } = buildAvisoConfirmadaPO({ ...base, dia: 7 });
    expect(asunto).toContain("VENCIDA");
    expect(texto).toContain("no la liberó");
  });
});
