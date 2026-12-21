/**
 * REQ-11701 · Dependencias reales de `cobrarPieza` y de la pieza ante su prestador: D1 (CarritoAutorizacion y
 * CarritoCargo), el correo de siempre, Stripe (cargo off_session y enlace de 24 h). Solo arma; la lógica vive en
 * `cobrar-pieza.ts` y `reserva-pieza.ts`.
 */
import type { DbReservas } from "@/reservas-proveedor/repo";
import { createCargoRepo, type CargoRepo } from "./cargo-repo";
import type { CobroDeps } from "./cobrar-pieza";
import { paramsEnlacePieza } from "./lib/enlace-pieza";
import type { DepsResolverPieza } from "./reserva-pieza";

export interface CobroIO {
  enviar(m: { to: string; subject: string; text: string }): Promise<unknown>;
  cobrar: CobroDeps["cobrar"];
  /** Crea la sesión de Stripe y devuelve su URL. */
  sesionPago(params: Record<string, string>): Promise<string>;
  siteUrl: string;
  now: Date;
}

const diaMesAno = (iso: string | null) => (iso ?? "").slice(0, 10).split("-").reverse().join("-");

// REQ-11701
export function cobroDeLaPieza(repo: CargoRepo, io: CobroIO): CobroDeps {
  const base = io.siteUrl.replace(/\/+$/, "");
  return {
    leer: async (folio, itemId) => {
      const a = await repo.leer(folio);
      const cargo = a?.cargos[itemId];
      if (!a || !cargo) return null;
      return { folio: a.folio, email: a.email, estado: a.estado, customer: a.customer, paymentMethod: a.paymentMethod, ultimos4: a.ultimos4, autorizadaEl: diaMesAno(a.autorizadaAt),
        lineas: a.lineas, servicios: a.servicios, cargo, yaCobradas: Object.keys(a.cargos).filter((k) => a.cargos[k].estado === "cobrado") };
    },
    marcarCorreo: (folio, itemId, at) => repo.marcarCorreo(folio, itemId, at),
    enviar: io.enviar,
    cobrar: io.cobrar,
    registrar: (folio, itemId, r) => repo.registrar(folio, itemId, r),
    enlacePago: async (folio, itemId, montoMxn) => {
      const a = await repo.leer(folio);
      if (!a) throw new Error(`carrito: sin autorización ${folio}`);
      return io.sesionPago(paramsEnlacePieza({ customer: a.customer, folio, itemId, servicio: a.servicios[itemId] ?? itemId, montoMxn, now: io.now, siteUrl: base }));
    },
    urlReserva: `${base}/arma-tu-viaje`,
    now: io.now,
  };
}

const html = (t: string) => t.split("\n").map((l) => `<p>${l.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!)}</p>`).join("");

// REQ-11701: la base llega ya armada (la misma de reservas-proveedor); Stripe y el correo, del entorno.
export async function piezaDepsDeEntorno(env: Record<string, string | undefined>, db: DbReservas): Promise<DepsResolverPieza & { repo: CargoRepo }> {
  const [{ cartFlags }, { createStripeClient }, { settleDeps }] = await Promise.all([import("./lib/flags"), import("@/payments/stripe-client"), import("@/payments/deps")]);
  const stripe = createStripeClient({ secretKey: env.STRIPE_SECRET_KEY ?? "", fetch, apiBase: env.STRIPE_API_BASE });
  const repo = createCargoRepo(db);
  const now = new Date();
  const cobro = cobroDeLaPieza(repo, {
    enviar: (m) => settleDeps().sendCustomer({ ...m, html: html(m.text) }),
    // shortcut: el doble cargo lo evita la llave de idempotencia de Stripe (folio+pieza, vale 24 h) y el enlace de un solo uso
    // del prestador; si algún día hay reintentos automáticos, apartar el intento en D1 antes de llamar a Stripe.
    cobrar: (p) => stripe.chargeOffSession(p),
    sesionPago: async (params) => (await stripe.createCheckoutSession(params)).url,
    siteUrl: env.NEXT_PUBLIC_SITE_URL ?? env.SITE_URL ?? "https://travelpuzzle.com.mx", now,
  });
  return { enabled: cartFlags(env).checkout, repo, cobro, now };
}
