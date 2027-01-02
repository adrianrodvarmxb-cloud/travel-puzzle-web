/**
 * REQ-11701 (dictamen 21-12-2026, condiciones 4 y 6): barrido de cada hora de los viajes autorizados.
 * 1) cargos sin respuesta de Stripe: se concilian con la misma llave; pasado el plazo de la llave, los revisa una persona.
 *    REQ-11809: cargo rechazado cuyo correo con el enlace no salió: se manda otra vez cada hora; a las 3 h lo revisa una persona.
 * 2) enlaces de 24 h vencidos sin pago: la pieza se cancela sin cargo.
 * 3) la tarjeta se borra de Stripe al resolverse la última pieza o el día en que inicia el viaje, y si el cliente la quitó.
 * Corre aunque CART_CHECKOUT_ON esté apagada: borrar tarjetas y cerrar cargos no puede depender de la bandera.
 */
import type { CargoRepo } from "./cargo-repo";
import { conciliarCargo, enviarEnlace, type CobroDeps } from "./cobrar-pieza";
import { correoDePieza } from "./lib/correos-cargo";

export interface BarridoDeps {
  repo: CargoRepo;
  cobro: CobroDeps;
  borrarTarjeta(customer: string): Promise<unknown>;
  avisarEquipo(asunto: string, texto: string): Promise<unknown>;
  now: Date;
  log?(m: string): void;
}

const MIN = 60_000, H = 60 * MIN;
/** La llave de idempotencia de Stripe vale al menos 24 h; se deja de repetir antes. */
const CONCILIAR_HASTA = 22 * H;
/** El enlace vence a las 23 h 55 min; se espera a que llegue el aviso de un pago de última hora. */
const ENLACE_VENCIDO = 25 * H;
/** Sin el enlace, el cliente no sabe que debe pagar: pasado esto, le avisa una persona. */
const ENLACE_SIN_ENVIAR = 3 * H;
/** REQ-12537: Stripe suelta la retención a los 7 días; a los 6 se cierra y se libera, como en las fichas. */
const RETENCION_HASTA = 6 * 24 * H;

// REQ-11701
export async function barrerViajes(d: BarridoDeps): Promise<{ conciliados: number; porRevisar: number; noPagadas: number; tarjetasBorradas: number; errores: number }> {
  const out = { conciliados: 0, porRevisar: 0, noPagadas: 0, tarjetasBorradas: 0, errores: 0 };
  const hace = (ms: number) => new Date(d.now.getTime() - ms);
  const cada = async <T,>(xs: T[], que: string, f: (x: T) => Promise<void>) => {
    for (const x of xs) try { await f(x); } catch (e) { out.errores++; d.log?.(`[carrito] ${que}: ${(e as Error).message}`); } // una que falla no frena a las demás
  };

  await cada(await d.repo.quietos("cobrando", hace(5 * MIN)), "conciliar", async (c) => {
    if (c.desde > hace(CONCILIAR_HASTA).toISOString()) {
      const r = await conciliarCargo(d.cobro, c.folio, c.itemId);
      if (r === "incierto" || r === "no_cobrar") return;
      out.conciliados++;
      await d.avisarEquipo(`Viaje ${c.folio}: Stripe ya contestó`, r === "cobrado" ? `La pieza ${c.itemId} sí se cobró. El cliente ya recibió su comprobante.` : `El banco no autorizó la pieza ${c.itemId}. Al cliente se le manda un enlace para pagarla en 24 h.`);
    } else if (await d.repo.porRevisar(c.folio, c.itemId, d.now)) {
      out.porRevisar++;
      await d.avisarEquipo(`Viaje ${c.folio}: revisa un cargo en Stripe`, `Stripe no confirmó si pasó el cargo de la pieza ${c.itemId}. Búscalo en Stripe por el folio ${c.folio} antes de cobrar o cancelar: podría estar cobrado.`);
    }
  });

  // REQ-11809
  await cada((await d.repo.quietos("rechazado", hace(5 * MIN))).filter((c) => !c.correoEnviado), "enlace sin enviar", async (c) => {
    const a = await d.repo.leer(c.folio);
    if (!a) return;
    try { await enviarEnlace(d.cobro, a, c.itemId, a.cargos[c.itemId].montoMxn); }
    catch (e) {
      if (c.desde <= hace(ENLACE_SIN_ENVIAR).toISOString() && (await d.repo.porRevisar(c.folio, c.itemId, d.now, "rechazado"))) {
        out.porRevisar++;
        await d.avisarEquipo(`Viaje ${c.folio}: el cliente no sabe que su cobro no pasó`, `El banco rechazó ${a.servicios[c.itemId] ?? c.itemId} y el correo con el enlace de pago no sale desde hace más de 3 h. No se cobró nada. Escríbele al cliente (${a.email}) y al prestador antes de cancelar.`);
      }
      throw e;
    }
  });

  await cada((await d.repo.quietos("rechazado", hace(ENLACE_VENCIDO))).filter((c) => c.correoEnviado), "enlace vencido", async (c) => {
    if (!(await d.repo.noPagada(c.folio, c.itemId, d.now))) return;
    out.noPagadas++;
    const a = await d.repo.leer(c.folio);
    const l = a?.lineas.find((x) => x.itemId === c.itemId);
    if (!a || !l) return;
    const servicio = a.servicios[c.itemId] ?? c.itemId;
    await d.avisarEquipo(`Viaje ${c.folio}: una pieza se canceló por falta de pago`, `${servicio} (${l.opera}, ${l.fecha}): el banco rechazó el cargo y el cliente no pagó el enlace en 24 h. No se cobró nada. Avísale al prestador que se cancela.`);
    const m = correoDePieza("no_pagada", { servicio, prestador: l.opera, fecha: l.fecha, montoMxn: l.montoMxn, folio: a.folio, urlReserva: await d.cobro.urlReserva(a.folio) }, a.idioma);
    await d.cobro.enviar({ to: a.email, subject: m.asunto, text: m.texto });
  });

  await cada(await d.repo.conTarjeta(), "borrar tarjeta", async (folio) => {
    const a = await d.repo.leer(folio);
    if (!a || a.estado === "pendiente") return;
    if (a.estado === "autorizada") {
      const estados = a.lineas.map((l) => a.cargos[l.itemId]?.estado);
      if (estados.some((e) => !e || e === "cobrando")) return; // un cargo en el aire, o los cargos aún no se crean
      const inicia = a.lineas.map((l) => l.fecha).sort()[0] ?? "9999";
      const vigente = !a.autorizadaAt || a.autorizadaAt > hace(RETENCION_HASTA).toISOString(); // REQ-12537
      if (estados.includes("pendiente") && vigente && inicia > d.now.toISOString().slice(0, 10)) return;
      const sinCobro = await d.repo.cerrar(folio, d.now);
      if (sinCobro.length) await d.avisarEquipo(`Viaje ${folio}: venció con servicios sin confirmar`, `Quedaron sin confirmar y sin cobro: ${sinCobro.map((i) => a.servicios[i] ?? i).join(", ")}. Lo retenido se libera y la tarjeta se borra. Avísale al prestador.`);
      for (const id of sinCobro) {
        const l = a.lineas.find((x) => x.itemId === id)!;
        const m = correoDePieza("no_confirmada", { servicio: a.servicios[id] ?? id, prestador: l.opera, fecha: l.fecha, montoMxn: l.montoMxn, folio, urlReserva: await d.cobro.urlReserva(folio) }, a.idioma);
        await d.cobro.enviar({ to: a.email, subject: m.asunto, text: m.texto }).catch((e) => d.log?.(`[carrito] aviso no confirmada ${folio}: ${(e as Error).message}`));
      }
    }
    await d.borrarTarjeta(a.customer);
    await d.repo.tarjetaBorrada(folio);
    out.tarjetasBorradas++;
  });
  return out;
}
