/**
 * REQ-10837 · Ficha completa para la ventana del agente (Mila), armada desde el lector de Mila del modelo común
 * (`readers/mila.ts`, REQ-10826; `agent-view.ts`, REQ-10825). Rehace la ruta `detalle` de #468 sobre el modelo
 * (decisión 39, REQ-10616). Reglas que nunca se rompen (frente 2): nunca neto ni margen (el modelo no los trae),
 * nunca teléfono ni correo del operador o del guía, FREETOUR nunca llega (el lector da null, decisión 42).
 * Las fotos sí van (REQ-031 de zoefel-mila: todas las disponibles, Mila arma el carrusel). Puro.
 */
import type { FichaModel } from "@/ficha/lib/model";
import type { MilaRead } from "@/ficha/lib/readers/mila";
import { ADICIONALES, type Adicionales } from "./adicionales";
import { enlacePrellenado } from "./catalogo";
import { precioAgente } from "./precio";
import type { FxRates } from "@/trips/lib/money";

export interface DetalleAgente {
  slug: string | null;
  codigo: string;
  titulo: string;
  proveedor: string;
  lugar: string;
  resumen: string | null;
  duracion: string | null;
  idiomas: string[];
  precio: { monto: number; moneda: string; por: "person" | "group" | "total" } | null;
  precioTexto: string | null;
  cancelacion: string | null;
  puntoEncuentro: string | null;
  incluye: string[];
  noIncluye: string[];
  queLlevar: string[];
  requisitos: string[];
  itinerario: { dia: number; titulo: string | null; texto: string }[];
  opciones: { id: string; nombre: string; precio: { monto: number; moneda: string; por: string } | null }[];
  operador: string | null;
  reserva: { modo: string; enlace: string };
  fotos: { url: string; alt: string | null }[];
  enlace: string;
  /** REQ-12287: complementos de aliados con su liga (Mila por WhatsApp y el chat de la reserva). */
  adicionales: Adicionales;
  /** Texto corto para el prompt (mismo dato que la ficha pública). */
  texto: string;
}

/** `proveedores=` de la ventana: `propios` o `agencia:<id>` (REQ-148). */
// REQ-10837
export const proveedorDeViaje = (agencyId: string | null): string => (agencyId ? `agencia:${agencyId}` : "propios");

// REQ-10837
export function detalleAgente(f: FichaModel, read: MilaRead, o: { base: string; agencyId: string | null; /** REQ-10845: id del proveedor de un tour (`tangol`); sin él, el de viajes. */ proveedor?: string; /** REQ-11206: tipo de cambio para dar el precio en pesos. */ rates?: FxRates | null; /** REQ-12290: los del destino. */ adicionales?: Adicionales }): DetalleAgente {
  const v = read.view;
  const enlace = enlacePrellenado(o.base, v.booking.path, {});
  const precio = (p: FichaModel["price"]) => (p ? { monto: p.amount, moneda: p.currency, por: p.per } : null);
  // REQ-11206/11211: precio por persona como lo ve el cliente: pesos finales si cobra Stripe; EUR + pesos aprox. si cobra FREETOUR.
  const enPesos = o.rates !== undefined && v.price && v.price.per === "person" && String(v.price.currency).toUpperCase() !== "MXN"
    ? precioAgente(v.price.amount, v.price.currency, o.rates, f.lang, { providerId: o.proveedor ?? "agencia" }) : null; // REQ-11211: viaje de agencia = Stripe
  return {
    slug: f.slug,
    codigo: v.reference,
    titulo: v.title,
    proveedor: o.proveedor ?? proveedorDeViaje(o.agencyId), // REQ-10845
    lugar: v.place,
    resumen: v.summary,
    duracion: v.duration,
    idiomas: v.languages,
    precio: precio(v.price),
    precioTexto: enPesos ?? read.common.priceText, // REQ-11206
    cancelacion: v.cancellation,
    puntoEncuentro: v.meeting,
    incluye: v.includes,
    noIncluye: v.excludes,
    queLlevar: v.whatToBring,
    requisitos: f.requirements,
    itinerario: f.itinerary.map((d) => ({ dia: d.day, titulo: d.title, texto: d.text })),
    opciones: v.options.map((op) => ({ id: op.id, nombre: op.name, precio: precio(op.price) })),
    operador: v.operator,
    reserva: { modo: v.booking.mode, enlace },
    fotos: f.gallery.filter((g) => /^https:\/\//.test(g.url)).map((g) => ({ url: g.url, alt: g.alt })),
    enlace,
    adicionales: o.adicionales ?? ADICIONALES, // REQ-12287
    texto: enPesos ? `${read.text}\n${f.lang === "en" ? "Price (say it exactly like this)" : "Precio (dalo así al cliente)"}: ${enPesos}` : read.text, // REQ-11206
  };
}
