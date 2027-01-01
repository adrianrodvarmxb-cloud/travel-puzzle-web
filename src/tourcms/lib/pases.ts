/**
 * REQ-11187 · Adaptador TourCMS → modelo común de pases (src/booking/lib/pases.ts). Puro.
 * Lee de cada componente de Commit new booking o Show Booking: operator_reference, barcode_symbology,
 * tickets/ticket (value, label, seat: un código por pasajero) y urls/url (type "voucher", mime_type, link, label).
 */
import { normalizarEntrega, type EntregaPases } from "@/booking/lib/pases";
import { asArray, text, type XmlNode } from "./xml";

const MIME: Record<string, "pdf" | "html"> = { "application/pdf": "pdf", "text/html": "html" };

function asiento(seat: unknown): string | null {
  if (!seat || typeof seat !== "object") return text(seat) || null;
  const s = seat as XmlNode;
  const partes = [text(s.section) && `Sección ${text(s.section)}`, text(s.row) && `Fila ${text(s.row)}`, text(s.seat)].filter(Boolean);
  return partes.length ? partes.join(" · ") : null;
}

// REQ-11187
export function pasesTourcms(booking: XmlNode, proveedor = "TourCMS"): EntregaPases {
  const box = (booking.components ?? {}) as XmlNode;
  const servicios = asArray(box.component as XmlNode | XmlNode[]).map((c) => {
    const sym = text(c.barcode_symbology);
    return {
      servicio: text(c.component_name) || text(c.product_code) || "Servicio",
      referenciaProveedor: text(c.operator_reference) || null,
      simbologia: sym === "CODE_128" ? "CODE_128" : "QR_CODE",
      codigos: asArray(((c.tickets ?? {}) as XmlNode).ticket as XmlNode | XmlNode[]).map((t) => ({
        valor: text(t.value), etiqueta: text(t.label) || null, asiento: asiento(t.seat),
      })),
      enlaces: asArray(((c.urls ?? {}) as XmlNode).url as XmlNode | XmlNode[])
        .filter((u) => (text(u.type) || "voucher") === "voucher")
        .map((u) => ({ url: text(u.link), formato: MIME[text(u.mime_type)] ?? "html", etiqueta: text(u.label) || null })),
    };
  });
  // REQ-12493: sin código ni enlace por componente, el voucher lleva el barcode_data de la reserva (Palisis, 31-12-2026).
  const valor = text(booking.barcode_data);
  if (valor && !servicios.some((s) => s.codigos.length || s.enlaces.length)) {
    const base = servicios[0] ?? { servicio: "Reserva", referenciaProveedor: null, simbologia: "QR_CODE", enlaces: [] };
    return normalizarEntrega(proveedor, [{ ...base, codigos: [{ valor, etiqueta: null, asiento: null }] }, ...servicios.slice(1)]);
  }
  return normalizarEntrega(proveedor, servicios);
}
