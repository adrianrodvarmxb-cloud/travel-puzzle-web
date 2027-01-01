/** Puro · REQ-12495: lo comprado en el carrito (TPV-), pieza por pieza, para el itinerario. */
import type { AutorizacionLeida } from "@/cart/cargo-repo";
import { refDePieza } from "@/cart/lib/ref-pieza";
import type { EstadoPieza } from "./view";

export interface PiezaCarrito { ref: string; titulo: string; fecha: string; estado: EstadoPieza; proveedor: string; operador: string | null; /** REQ-12529 */ ruta: string | null }

// REQ-12495 REQ-12529: las compras autorizadas antes de guardar la ruta salen sin foto ni punto de encuentro.
export function piezasDeCarrito(autorizaciones: AutorizacionLeida[], confirmadas: Map<string, { proveedor: string | null }>, desde: string, canceladas: Set<string> = new Set()): PiezaCarrito[] {
  return autorizaciones
    .filter((a) => a.estado !== "pendiente") // sin tarjeta autorizada no hubo compra
    .flatMap((a) => a.lineas.map((l, i): PiezaCarrito => {
      const ref = refDePieza(a.folio, i + 1);
      const cargo = a.cargos[l.itemId]?.estado;
      const sol = confirmadas.get(ref);
      const caida = canceladas.has(ref) || ["quitada", "no_confirmada", "no_pagada"].includes(cargo ?? "") || (a.estado === "tarjeta_quitada" && cargo !== "cobrado");
      return {
        ref, titulo: a.servicios[l.itemId] ?? l.itemId, fecha: l.fecha, proveedor: l.providerId, operador: sol?.proveedor ?? null, ruta: a.fichas?.[l.itemId] ?? null,
        estado: caida ? "cancelada" : cargo === "cobrado" || sol ? "confirmada" : "pendiente",
      };
    }))
    .filter((p) => p.fecha >= desde);
}
