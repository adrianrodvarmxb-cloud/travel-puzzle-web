// Puro · REQ-11917: cómo y cuándo se le paga a cada proveedor sin API que todavía no firma, según su config de reservas
// (config-inicial.ts, `terminos.pago`). Solo recordatorios al PO: el agente nunca paga y el cobro al viajero no cambia.
// Detrás de PAGO_PROVEEDOR_ON (apagada). Fantástica China no va aquí: su regla sale del convenio firmado (REQ-11665).
// Extime y Big Bus van por API y su forma de pago sigue en negociación. Los días dan una semana de margen sobre su plazo.
import type { AntesDelViaje } from "./antes-del-viaje";

export const PAGO_PROVEEDOR: Record<string, AntesDelViaje> = {
  "destino-colombia": { alConfirmar: true, fuente: "T&C de Destino Colombia (nov 2023): prepago total en USD antes del ingreso de los pasajeros" },
  "inca-world-peru": { alConfirmar: true, fuente: "T&C B2B de Inca World 2026-2027: prepago; el plazo llega con cada confirmación" },
  "exotic-escapes": { alConfirmar: true, fuente: "Correo de Exotic Escapes del 19 nov 2026: moneda y plazo en cada confirmación" },
  "jordan-experience": { alConfirmar: true, pagoDias: 14, fuente: "Tarifario 2027 de Jordan Experience: pago al menos una semana antes de la llegada" },
  "turismo-asiatico": { alConfirmar: true, pagoDias: 37, fuente: "T&C 2026 de Turismo Asiático: depósito de 30 a 50 % al confirmar y el resto al menos 30 días antes" },
};
