/** REQ-11187 · Adaptador OCTO (Ventrata/Big Bus) → modelo común de pases. Puro. */
import { normalizarEntrega, type EntregaPases } from "@/booking/lib/pases";
import type { Delivery } from "./booking-flow";

// REQ-11187
export function pasesOcto(d: Delivery, servicio: string, proveedor = "OCTO"): EntregaPases {
  return normalizarEntrega(proveedor, [{
    servicio,
    referenciaProveedor: d.supplierReference,
    simbologia: "QR_CODE",
    codigos: d.items.filter((i) => i.qr).map((i) => ({ valor: i.qr, etiqueta: i.kind === "voucher" ? "Código de la reserva" : null })),
    enlaces: d.items.filter((i) => i.pdfUrl).map((i) => ({ url: i.pdfUrl, formato: "pdf" })),
  }]);
}
