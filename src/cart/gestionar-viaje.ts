/**
 * REQ-11701 (dictamen 21-12-2026, condición 7): «Quitar servicio» y «Quitar tarjeta» de un viaje autorizado, con el enlace
 * firmado (también sin cuenta). Funciona aunque CART_CHECKOUT_ON se apague: el cliente siempre puede retirar lo autorizado.
 * Orquesta; todo llega por parámetro.
 */
import type { CargoRepo } from "./cargo-repo";
import { firmaValida } from "./lib/enlace-viaje";
import { leerRefPieza } from "./lib/ref-pieza";

export type EstadoPieza = "pendiente" | "cobrando" | "cobrado" | "rechazado" | "no_confirmada" | "no_pagada" | "quitada" | "revisar";
export interface PiezaVista { itemId: string; servicio: string; opera: string; fecha: string; montoMxn: number; politica: string; estado: EstadoPieza; quitable: boolean; /** REQ-11732: el prestador espera datos de los viajeros. */ datosHref?: string; /** REQ-12398: a más tardar cuándo se confirma. */ plazo?: string }
export interface ViajeVista { folio: string; estado: "verificando" | "autorizado" | "tarjeta_quitada" | "cerrado"; ultimos4: string | null; totalMxn: number; piezas: PiezaVista[] }

export interface GestionDeps {
  repo: Pick<CargoRepo, "leer" | "quitarPieza" | "quitarTarjeta" | "tarjetaBorrada">;
  secreto: string;
  /** Desvincula en Stripe todas las tarjetas del cliente de este viaje (es exclusivo del viaje). */
  borrarTarjeta(customer: string): Promise<unknown>;
  avisarEquipo(asunto: string, texto: string): Promise<unknown>;
  now: Date;
  log?(m: string): void;
}

/** Lo que ya no se va a cobrar no suma en el total máximo. */
const SIN_CARGO = ["quitada", "no_confirmada", "no_pagada"];

// REQ-11701
export async function verViaje(folio: unknown, firma: unknown, d: Pick<GestionDeps, "repo" | "secreto">): Promise<ViajeVista | null> {
  if (!(await firmaValida(d.secreto, folio, firma))) return null;
  const a = await d.repo.leer(folio as string);
  if (!a) return null;
  const abierta = a.estado === "autorizada";
  return {
    folio: a.folio, ultimos4: a.ultimos4, totalMxn: Math.round(a.lineas.filter((l) => !SIN_CARGO.includes(a.cargos[l.itemId]?.estado ?? "")).reduce((s, l) => s + l.montoMxn, 0) * 100) / 100,
    estado: a.estado === "pendiente" ? "verificando" : abierta ? "autorizado" : a.estado === "tarjeta_quitada" ? "tarjeta_quitada" : "cerrado",
    piezas: a.lineas.map((l) => {
      const estado = (a.cargos[l.itemId]?.estado ?? (a.estado === "cerrada" ? "quitada" : "pendiente")) as EstadoPieza;
      return { itemId: l.itemId, servicio: a.servicios[l.itemId] ?? l.itemId, opera: l.opera, fecha: l.fecha, montoMxn: l.montoMxn, politica: l.politica, estado, quitable: abierta && estado === "pendiente" };
    }),
  };
}

/** El enlace firmado abre esa pieza y la pieza sigue en pie: lo que ya no va no le manda datos personales a nadie. */
// REQ-11732
export async function piezaAbierta(ref: string, firma: unknown, d: Pick<GestionDeps, "repo" | "secreto">): Promise<boolean> {
  const r = leerRefPieza(ref);
  const p = r ? (await verViaje(r.folio, firma, d))?.piezas[r.n - 1] : undefined;
  return !!p && !SIN_CARGO.includes(p.estado);
}

export type ResultadoGestion = { status: 200 | 404 | 409 | 502; ok: boolean };

// REQ-11701: con itemId quita ese servicio; sin él, la tarjeta y con ella todo lo que falte por confirmar.
export async function quitarDelViaje(p: { folio?: unknown; t?: unknown; itemId?: unknown }, d: GestionDeps): Promise<ResultadoGestion> {
  if (!(await firmaValida(d.secreto, p.folio, p.t))) return { status: 404, ok: false };
  const folio = p.folio as string;
  const a = await d.repo.leer(folio);
  if (!a) return { status: 404, ok: false };
  const nombre = (id: string) => { const l = a.lineas.find((x) => x.itemId === id); return `${a.servicios[id] ?? id} (${l?.opera ?? "?"}, ${l?.fecha ?? "?"})`; };
  const avisar = (asunto: string, ids: string[]) => ids.length === 0 ? null : d.avisarEquipo(asunto,
    `${ids.map((i) => `- ${nombre(i)}`).join("\n")}\nNo se cobró nada de esto. Si ya se le pidió al prestador, avísale que se cancela; su enlace de confirmación ya no cobra.`)
    .catch((e) => d.log?.(`[carrito] aviso ${folio}: ${(e as Error).message}`));

  if (p.itemId !== undefined) {
    if (typeof p.itemId !== "string" || a.estado !== "autorizada" || !(await d.repo.quitarPieza(folio, p.itemId, d.now))) return { status: 409, ok: false }; // ya se confirmó, se cobró o no existe
    await avisar(`Viaje ${folio}: el cliente quitó un servicio`, [p.itemId]);
    // REQ-12537: sin nada más por confirmar, lo retenido se libera ya; si Stripe falla, lo repite el barrido de cada hora.
    if (a.paymentMethod && !Object.entries(a.cargos).some(([id, c]) => id !== p.itemId && ["pendiente", "cobrando"].includes(c.estado)))
      await d.borrarTarjeta(a.customer).then(() => d.repo.tarjetaBorrada(folio)).catch((e) => d.log?.(`[carrito] liberar ${folio}: ${(e as Error).message}`));
    return { status: 200, ok: true };
  }
  // Primero la base (desde aquí nada se cobra) y luego Stripe; si Stripe falla, el barrido de cada hora la vuelve a borrar.
  const quitadas = await d.repo.quitarTarjeta(folio, d.now);
  await avisar(`Viaje ${folio}: el cliente quitó su tarjeta`, quitadas);
  if (!a.paymentMethod) return { status: 200, ok: true };
  try { await d.borrarTarjeta(a.customer); await d.repo.tarjetaBorrada(folio); }
  catch (e) { d.log?.(`[carrito] borrar tarjeta ${folio}: ${(e as Error).message}`); return { status: 502, ok: false }; }
  return { status: 200, ok: true };
}
