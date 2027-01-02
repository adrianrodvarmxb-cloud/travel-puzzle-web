/**
 * REQ-11701 · Dependencias reales de `cobrarPieza` y de la pieza ante su prestador: D1 (CarritoAutorizacion y
 * CarritoCargo), el correo de siempre, Stripe (cargo off_session y enlace de 24 h). Solo arma; la lógica vive en
 * `cobrar-pieza.ts` y `reserva-pieza.ts`.
 */
import type { DbReservas } from "@/reservas-proveedor/repo";
import { createCargoRepo, type CargoRepo } from "./cargo-repo";
import type { CobroDeps } from "./cobrar-pieza";
import { paramsEnlacePieza } from "./lib/enlace-pieza";
import { urlViaje } from "./lib/enlace-viaje";
import type { BarridoDeps } from "./barrer-viajes";
import type { GestionDeps } from "./gestionar-viaje";
import type { DepsResolverPieza } from "./reserva-pieza";

export interface CobroIO {
  enviar(m: { to: string; subject: string; text: string }): Promise<unknown>;
  cobrar: CobroDeps["cobrar"];
  /** Crea la sesión de Stripe y devuelve su URL. */
  sesionPago(params: Record<string, string>): Promise<string>;
  siteUrl: string;
  /** Para el enlace firmado del viaje (condición 7). */
  secreto: string;
  now: Date;
  log?(m: string): void;
}

// REQ-11701
export function cobroDeLaPieza(repo: CargoRepo, io: CobroIO): CobroDeps {
  const base = io.siteUrl.replace(/\/+$/, "");
  return {
    leer: async (folio, itemId) => {
      const a = await repo.leer(folio);
      const cargo = a?.cargos[itemId];
      if (!a || !cargo) return null;
      return { folio: a.folio, email: a.email, idioma: a.idioma, estado: a.estado, customer: a.customer, paymentMethod: a.paymentMethod, ultimos4: a.ultimos4, autorizadaEl: a.autorizadaAt ?? "",
        lineas: a.lineas, servicios: a.servicios, cargo, yaCobradas: Object.keys(a.cargos).filter((k) => a.cargos[k].estado === "cobrado") };
    },
    marcarCorreo: (folio, itemId, at) => repo.marcarCorreo(folio, itemId, at),
    marcarEnlace: (folio, itemId, at) => repo.marcarEnlace(folio, itemId, at),
    apartar: (folio, itemId, montoMxn, at) => repo.apartar(folio, itemId, montoMxn, at),
    enviar: io.enviar,
    cobrar: io.cobrar,
    registrar: (folio, itemId, r) => repo.registrar(folio, itemId, r),
    enlacePago: async (folio, itemId, montoMxn) => {
      const a = await repo.leer(folio);
      if (!a) throw new Error(`carrito: sin autorización ${folio}`);
      return io.sesionPago(paramsEnlacePieza({ customer: a.customer, folio, itemId, servicio: a.servicios[itemId] ?? itemId, montoMxn, now: io.now, siteUrl: base }));
    },
    urlReserva: (folio) => urlViaje(base, io.secreto, folio),
    now: io.now,
    log: io.log,
  };
}

export const htmlDeTexto = (t: string) => t.split("\n").map((l) => `<p>${l.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!)}</p>`).join("");

/** REQ-11701: el secreto que ya firma los enlaces de los prestadores; `enlace-viaje.ts` le antepone su propio contexto. */
export const secretoViaje = (env: Record<string, string | undefined>) => env.MILA_AVISOS_SECRET ?? "";

// REQ-11701: la base llega ya armada (la misma de reservas-proveedor); Stripe y el correo, del entorno.
export async function piezaDepsDeEntorno(env: Record<string, string | undefined>, db: DbReservas): Promise<DepsResolverPieza & BarridoDeps & GestionDeps> {
  const [{ cartFlags }, { createStripeClient }, { settleDeps }] = await Promise.all([import("./lib/flags"), import("@/payments/stripe-client"), import("@/payments/deps")]);
  const stripe = createStripeClient({ secretKey: env.STRIPE_SECRET_KEY ?? "", fetch, apiBase: env.STRIPE_API_BASE });
  const repo = createCargoRepo(db);
  const now = new Date();
  const secreto = secretoViaje(env);
  const cobro = cobroDeLaPieza(repo, {
    enviar: (m) => settleDeps().sendCustomer({ ...m, html: htmlDeTexto(m.text) }),
    // REQ-12537: se cobra lo retenido; sin retención (autorización anterior) no se cobra solo: sale el enlace.
    cobrar: async (p) => p.retencion ? stripe.captureHold(p.retencion, Math.round(p.montoMxn * 100), `cargo-${p.folio}-${p.itemId}`) : { ok: false },
    sesionPago: async (params) => (await stripe.createCheckoutSession(params)).url,
    siteUrl: env.NEXT_PUBLIC_SITE_URL ?? env.SITE_URL ?? "https://travelpuzzle.com.mx", secreto, now, log: console.error,
  });
  return {
    enabled: cartFlags(env).checkout, repo, cobro, now, secreto, log: console.error,
    borrarTarjeta: async (customer) => { await stripe.releaseCustomerHolds(customer); for (const id of await stripe.listCardIds(customer)) await stripe.detachPaymentMethod(id); },
    avisarEquipo: (subject, text) => settleDeps().sendTeam({ subject, text, html: htmlDeTexto(text) }),
  };
}
