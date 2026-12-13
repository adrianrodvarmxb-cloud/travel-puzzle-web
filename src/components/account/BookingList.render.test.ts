import { describe, it, expect } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BookingList } from "./BookingList";
import { accountBookings } from "@/accounts/lib/bookings";

describe("REQ-11365: la fila de Mis reservas pinta la reserva confirmada con el proveedor", () => {
  it("REQ-11365: número del proveedor, hora, punto de encuentro, voucher y «Pedir cambio o cancelación»", () => {
    const items = accountBookings({
      tours: [],
      requests: [{ ref: "SOL-20261212-106D", tripTitle: "Minitrekking", date: "2026-12-20", status: "paid", createdAt: new Date(), time: "07:30", hotel: "Hotel Mirador", booking: { provider: "tangol", status: "CONFIRMED", supplierReference: "OX2528", delivery: null } }],
      now: new Date("2026-12-12T12:00:00Z"),
      whatsapp: "5215536490320",
    });
    const html = renderToStaticMarkup(h(BookingList, { items }));
    expect(html).toContain("Confirmada · Tangol OX2528");
    expect(html).toContain("2026-12-20 · 07:30 h");
    expect(html).toContain("Hotel Mirador");
    expect(html).toContain('href="/mi-cuenta/reservas/SOL-20261212-106D/voucher"');
    expect(html).toContain("Pedir cambio o cancelación");
    expect(html).toContain("https://wa.me/5215536490320?text=");
  });
});
