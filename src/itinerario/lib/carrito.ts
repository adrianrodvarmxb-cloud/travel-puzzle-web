/** Puro · REQ-12495: lo comprado en el carrito (TPV-), pieza por pieza, para el itinerario. */
import type { AutorizacionLeida } from "@/cart/cargo-repo";
import { refDePieza } from "@/cart/lib/ref-pieza";
import type { EstadoPieza } from "./view";

export interface PiezaCarrito { ref: string; titulo: string; fecha: string; estado: EstadoPieza; proveedor: string; operador: string | null }

// shortcut: el carrito no guarda la ficha de la línea (sin foto ni punto de encuentro); agregarlo cuando la autorización guarde su slug.
// REQ-12495
export function piezasDeCarrito(autorizaciones: AutorizacionLeida[], confirmadas: Map<string, { proveedor: string | null }>, desde: string, canceladas: Set<string> = new Set()): PiezaCarrito[] {
  return autorizaciones
    .filter((a) => a.estado !== "pendiente") // sin tarjeta autorizada no hubo compra
    .flatMap((a) => a.lineas.map((l, i): PiezaCarrito => {
      const ref = refDePieza(a.folio, i + 1);
      const cargo = a.cargos[l.itemId]?.estado;
      const sol = confirmadas.get(ref);
      const caida = canceladas.has(ref) || ["quitada", "no_confirmada", "no_pagada"].includes(cargo ?? "") || (a.estado === "tarjeta_quitada" && cargo !== "cobrado");
      return {
        ref, titulo: a.servicios[l.itemId] ?? l.itemId, fecha: l.fecha, proveedor: l.providerId, operador: sol?.proveedor ?? null,
        estado: caida ? "cancelada" : cargo === "cobrado" || sol ? "confirmada" : "pendiente",
      };
    }))
    .filter((p) => p.fecha >= desde);
}
