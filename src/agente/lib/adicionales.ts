/** Puro · REQ-12287: los complementos del registro que tienen liga propia; uno nuevo en el registro llega solo. */
import { DEFAULT_REGISTRY } from "@/companions/lib/registry";

export interface Adicionales { regla: string; opciones: { nombre: string; que: string; detalle: string; enlace: string }[] }

export const ADICIONALES: Adicionales = {
  regla: "Complementos de aliados. Ofrece como máximo uno y solo si encaja con el viaje, con su liga tal cual. Se compra y se paga con el aliado, aparte de la reserva; no inventes precios.",
  opciones: DEFAULT_REGISTRY.filter((e) => e.hubAction === "deeplink" && e.hubUrl).map((e) => ({ nombre: e.provider, que: e.title, detalle: e.description, enlace: e.hubUrl! })),
};
