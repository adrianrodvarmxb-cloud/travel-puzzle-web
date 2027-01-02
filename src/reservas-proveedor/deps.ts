// I/O · REQ-11263…11267: arma las dependencias reales (D1, Resend, bandeja de borradores y avisos al PO) desde el entorno.
// Sin variables nuevas (el Worker está en el tope de 128): firma con MILA_AVISOS_SECRET y reutiliza proveedoresDeps.
// Lo que enciende cada proveedor es su fila (reservaModo); hoy los 8 están en 'apagado'.
// REQ-11317, REQ-11318, REQ-11319: el dinero (settleHold) solo se mueve con cobroAuto=1 en la fila del proveedor (los 8
// en 0); el aviso a Mila va al origen de MILA_AVISOS_URL + /api/avisos/reserva con MILA_AVISOS_SECRET (sin variable nueva).
import type { DepsPagoApi } from "./pago-api"; // REQ-11923
import type { ReservaPorPagar } from "./lib/pago-api";
import { dentroDelTope } from "@/ops/lib/tope";
import { cacheKvText } from "@/cache/kv-binding";
import { getPrisma } from "@/lib/prisma";
import { proveedoresDeps, borradoresEncendido } from "@/proveedores/deps";
import { modoBorradores } from "@/proveedores/lib/borradores";
import { createReservasRepo, type DbReservas } from "./repo";
import { solicitarReserva } from "./solicitar";
import type { DepsResponder } from "./responder";
import type { DepsBarrido } from "./barrido";
import { confirmarAlCobrar, type DepsAvisoCliente, type DepsResolucion } from "./resolucion";
import type { DepsRecordatoriosViaje } from "./recordatorios-viaje";
import type { DepsGestionProveedor } from "./gestion-cliente";
import type { DepsDatosOperador } from "./datos-operador";
import { enviarAvisoMila } from "@/acompanamiento/aviso-mila";
import { TERMINOS } from "@/legal/lib/terminos";
import { confirmarAntesDeIso, fechaHoraCliente } from "./lib/plazo-cliente";
import { idiomaRetencion } from "@/payments/lib/email";
import { leerRefPieza } from "@/cart/lib/ref-pieza"; // REQ-11701
import { avisarPush } from "@/pwa/push"; // REQ-12520

type Env = Record<string, string | undefined>;

function db(): DbReservas {
  const p = getPrisma() as unknown as { $queryRawUnsafe<T>(q: string, ...v: unknown[]): Promise<T>; $executeRawUnsafe(q: string, ...v: unknown[]): Promise<number> };
  return { all: <T,>(sql: string, ...v: unknown[]) => p.$queryRawUnsafe<T[]>(sql, ...v), run: (sql: string, ...v: unknown[]) => p.$executeRawUnsafe(sql, ...v) };
}

const base = (env: Env) => {
  const pv = proveedoresDeps(env);
  return { pv, repo: createReservasRepo(db()), ahora: new Date(), secreto: env.MILA_AVISOS_SECRET ?? "", siteUrl: env.SITE_URL ?? "https://travelpuzzle.com.mx", log: console.log };
};

/** REQ-11319: aviso al viajero: Mila por WhatsApp y, si no lo manda, el correo de respaldo (mismo remitente que los de pago). */
function clienteDeps(env: Env, b: ReturnType<typeof base>): DepsAvisoCliente {
  const site = (env.SITE_URL ?? "https://travelpuzzle.com.mx").replace(/\/+$/, "");
  return {
    cliente: (ref) => b.repo.cliente(ref),
    datosObligatorios: (id) => b.repo.datosObligatorios(id), // REQ-11895
    push: (email) => avisarPush(email, "cambio"), // REQ-12520
    mila: enviarAvisoMila(env), // REQ-11319 (REQ-11415: el mismo envío que las compras con API)
    correo: async (m) => { const { settleDeps } = await import("@/payments/deps"); return settleDeps().sendCustomer(m); },
    logoUrl: `${site}/brand/logo-tp-oscuro.png`,
    ...(env.WHATSAPP_NUMBER?.trim() ? { whatsapp: env.WHATSAPP_NUMBER.trim() } : {}), // REQ-11178 REQ-11389
    log: b.log,
    empresa: TERMINOS.split("\n")[0].trim(), siteUrl: site, // REQ-11371: constancia (mismos datos que el «Recibimos tu pago»)
    itinerario: async (ref) => (await import("@/itinerario/lib/enlace-correo")).urlItinerario(ref, env, new Date()), // REQ-12495
    // REQ-11360
    alternativas: async (ref) => {
      const [{ alternativasPara }, { alternativasDepsFromEnv }] = await Promise.all([import("@/acompanamiento/alternativas"), import("@/acompanamiento/deps")]);
      return alternativasPara(ref, alternativasDepsFromEnv(env));
    },
  };
}

/** REQ-11317, REQ-11318: cobrar o liberar con settleHold real, detrás de cobroAuto (import diferido: payments/deps importa este módulo). */
function resolucionDeps(env: Env, b: ReturnType<typeof base>): DepsResolucion {
  return {
    cobroAuto: (id) => b.repo.cobroAuto(id),
    settle: async (i) => {
      const [{ settleHold }, { settleDeps }] = await Promise.all([import("@/payments/settle"), import("@/payments/deps")]);
      return settleHold(i, settleDeps());
    },
    cliente: clienteDeps(env, b),
    log: b.log,
    // REQ-11701: la pieza del carrito no tiene retención: se cobra con cobrarPieza o queda «no confirmada». Lo demás ni carga el módulo.
    pieza: async (s, e, auto) => {
      if (!leerRefPieza(s.ref)) return null;
      const [{ resolverPieza }, { piezaDepsDeEntorno }] = await Promise.all([import("@/cart/reserva-pieza"), import("@/cart/cobrar-pieza-deps")]);
      return resolverPieza(s, e, auto, await piezaDepsDeEntorno(env, db()));
    },
  };
}

/**
 * REQ-11701 (dictamen 21-12-2026): tras autorizar el viaje del carrito, cada pieza se le pide a su prestador con el mismo
 * `solicitarReserva` de la retención (candado, config, gate B y bandeja); solo cambia de dónde se lee el viaje. Sin
 * `heldAt`: no hay retención que venza. Al viajero no se le manda el aviso de «recibida»: ya tiene su comprobante.
 */
export function reservaPiezasHook(env: Env): (folio: string) => Promise<{ ref: string; resultado: string }[]> {
  return async (folio) => {
    const [{ solicitarPiezas, viajeYProveedorDePieza }, { createCargoRepo }, { cartFlags }] = await Promise.all([import("@/cart/reserva-pieza"), import("@/cart/cargo-repo"), import("@/cart/lib/flags")]);
    const b = base(env);
    const d = db();
    const cargos = createCargoRepo(d);
    const conBandeja = borradoresEncendido(env) && modoBorradores(env) !== "auto" && b.pv.borrador; // gate B, igual que reservaHeldHook
    const proveedor = async (id: string) => (await d.all<Record<string, unknown>>(`SELECT * FROM "Proveedor" WHERE "id"=? LIMIT 1`, id))[0] ?? null;
    const r = await solicitarPiezas(folio, {
      enabled: cartFlags(env).checkout, repo: cargos, log: b.log,
      solicitar: (ref) => solicitarReserva(ref, {
        repo: { ...b.repo, viajeYProveedor: (x) => viajeYProveedorDePieza(x, { repo: cargos, proveedor }) },
        ahora: b.ahora, secreto: b.secreto, siteUrl: b.siteUrl, log: b.log,
        nuevoId: () => `rs_${crypto.randomUUID().replace(/-/g, "")}`, nonce: () => crypto.randomUUID(),
        enviar: b.pv.enviar, avisarPO: b.pv.avisarPO,
        dejarBorrador: conBandeja ? (c, p) => b.pv.borrador!(c, p) : undefined,
        origen: "tarjeta autorizada del carrito, sin retención: se cobra cuando el prestador confirme",
      }),
    });
    console.log(`[reserva-proveedor] carrito ${folio} → ${r.map((x) => `${x.ref}: ${x.resultado}`).join(", ") || "nada"}`);
    return r;
  };
}

/** REQ-11263: gancho tras la retención. Se compone con el de Tangol (src/payments/lib/after-held.ts). */
export function reservaHeldHook(env: Env): (ref: string) => Promise<unknown> {
  return async (ref) => {
    const b = base(env);
    // Gate B: solo con la bandeja en «whatsapp» o «manual» (en «auto» el borrador saldría sin el «sí»).
    const conBandeja = borradoresEncendido(env) && modoBorradores(env) !== "auto" && b.pv.borrador;
    const r = await solicitarReserva(ref, {
      repo: b.repo, ahora: b.ahora, heldAt: b.ahora, secreto: b.secreto, siteUrl: b.siteUrl, log: b.log,
      nuevoId: () => `rs_${crypto.randomUUID().replace(/-/g, "")}`, nonce: () => crypto.randomUUID(),
      enviar: b.pv.enviar, avisarPO: b.pv.avisarPO,
      dejarBorrador: conBandeja ? (c, p) => b.pv.borrador!(c, p) : undefined,
      cliente: clienteDeps(env, b), // REQ-11319
    });
    console.log(`[reserva-proveedor] ${ref} → ${r}`);
    return r;
  };
}

/**
 * REQ-11348, REQ-11349, REQ-11352: lo que usa Mila (src/agente/gestion-deps.ts) al cancelar o cambiar de fecha: sincroniza
 * la solicitud al proveedor y le escribe por su canal autorizado. La solicitud nueva de un cambio sigue el mismo gate B.
 */
export function gestionProveedorDeps(env: Env): DepsGestionProveedor {
  const b = base(env);
  const conBandeja = borradoresEncendido(env) && modoBorradores(env) !== "auto" && b.pv.borrador;
  return {
    repo: b.repo, ahora: b.ahora, enviar: b.pv.enviar, avisarPO: b.pv.avisarPO, log: b.log,
    permitirCambio: (ref) => dentroDelTope(cacheKvText(), `cambio-fecha:${ref}`, 3), // REQ-12267
    solicitar: (ref, cambio) => solicitarReserva(ref, {
      repo: b.repo, ahora: b.ahora, secreto: b.secreto, siteUrl: b.siteUrl, log: b.log,
      nuevoId: () => `rs_${crypto.randomUUID().replace(/-/g, "")}`, nonce: () => crypto.randomUUID(),
      enviar: b.pv.enviar, avisarPO: b.pv.avisarPO,
      dejarBorrador: conBandeja ? (c, p) => b.pv.borrador!(c, p) : undefined,
    }, cambio),
  };
}

/** REQ-11667: «Datos para el operador» en Mi cuenta: reenvío por el hilo de la reserva (enviar real) y aviso al PO. */
export function datosOperadorDeps(env: Env): DepsDatosOperador {
  const b = base(env);
  return { repo: b.repo, enviar: b.pv.enviar, avisarPO: b.pv.avisarPO, ahora: b.ahora, log: b.log,
    piezaAbierta: async (ref, t) => { // REQ-11732
      const [{ piezaAbierta }, { createCargoRepo }, { secretoViaje }] = await Promise.all([import("@/cart/gestionar-viaje"), import("@/cart/cargo-repo"), import("@/cart/cobrar-pieza-deps")]);
      return piezaAbierta(ref, t, { repo: createCargoRepo(db()), secreto: secretoViaje(env) });
    } };
}

/** REQ-11353: lectura de las solicitudes de un folio para /api/agente/cliente. */
export const solicitudesDeFolio = (ref: string) => createReservasRepo(db()).todasDe(ref);

/** REQ-11264, REQ-11266: página del proveedor y respuesta por correo. */
export function responderDeps(env: Env): DepsResponder {
  const b = base(env);
  return { repo: b.repo, ahora: b.ahora, secreto: b.secreto, avisarPO: b.pv.avisarPO, log: b.log, resolucion: resolucionDeps(env, b), // REQ-11317, REQ-11318, REQ-11319
    // REQ-11701: una pieza del carrito no tiene TripRequest; está «cerrada» si ya no está autorizada o su cargo ya no está pendiente.
    viaje: { estado: async (ref) => {
        if (!leerRefPieza(ref)) return b.repo.estadoViaje(ref);
        const [{ estadoDePieza }, { createCargoRepo }] = await Promise.all([import("@/cart/reserva-pieza"), import("@/cart/cargo-repo")]);
        return estadoDePieza(ref, createCargoRepo(db()));
      }, aplicarCambio: (ref, c, ahora) => b.repo.aplicarCambioFecha(ref, c, ahora) } }; // REQ-11348, REQ-11349
}

/** REQ-12390: gancho de settleHold al cobrar con el OK del PO. */
export function confirmarAlCobrarHook(env: Env): (ref: string) => Promise<boolean> {
  return async (ref) => {
    const b = base(env);
    return confirmarAlCobrar(ref, { repo: b.repo, ahora: b.ahora, cliente: clienteDeps(env, b) });
  };
}

/** REQ-11265, REQ-11267: barrido del cron de retenciones. */
export function barridoDeps(env: Env): DepsBarrido {
  const b = base(env);
  return {
    repo: b.repo, ahora: b.ahora, enviar: b.pv.enviar, avisarPO: b.pv.avisarPO, log: b.log,
    borrador: borradoresEncendido(env) ? (id) => b.pv.borradores.porId(id) : undefined,
    resolucion: resolucionDeps(env, b), // REQ-11318, REQ-11319
  };
}

/** REQ-11378: estado de la solicitud al proveedor y buzón de la config para el aviso al PO de la retención (solo lectura). */
export function avisoPOReservaDeps(): (ref: string) => ReturnType<ReturnType<typeof createReservasRepo>["paraAvisoPO"]> {
  return (ref) => createReservasRepo(db()).paraAvisoPO(ref);
}

/** REQ-11383: «te confirmamos antes del …» para el correo de la retención, solo si la solicitud ya salió al operador. */
export function plazoRetencionDeps(): (ref: string, heldAt: Date, idioma?: string | null) => Promise<string | null> {
  return async (ref, heldAt, idioma) => {
    const corteAt = await createReservasRepo(db()).corteEnviada(ref);
    return corteAt ? fechaHoraCliente(confirmarAntesDeIso({ corteAt, heldAt }), idiomaRetencion(idioma)) : null; // REQ-11475: fecha en el idioma del cliente
  };
}

/** REQ-11385: recordatorios antes del viaje con el mismo remitente que los correos de pago. */
export function recordatoriosViajeDeps(env: Env): DepsRecordatoriosViaje {
  const b = base(env);
  const site = (env.SITE_URL ?? "https://travelpuzzle.com.mx").replace(/\/+$/, "");
  const conBandeja = borradoresEncendido(env) && modoBorradores(env) !== "auto" && b.pv.borrador; // gate B: el guía sale con «sí B-…»
  return { repo: b.repo, ahora: b.ahora, log: b.log, logoUrl: `${site}/brand/logo-tp-oscuro.png`,
    operador: { pagoProveedor: env.PAGO_PROVEEDOR_ON === "true", /* REQ-11917 */ avisarPO: b.pv.avisarPO, dejarBorrador: conBandeja ? (c, p) => b.pv.borrador!(c, p) : undefined }, // REQ-11665 REQ-11666
    ...(env.WHATSAPP_NUMBER?.trim() ? { whatsapp: env.WHATSAPP_NUMBER.trim() } : {}), // REQ-11178 REQ-11389
    correo: async (m) => { const { settleDeps } = await import("@/payments/deps"); await settleDeps().sendCustomer(m); await avisarPush(m.to, "recordatorio"); } }; // REQ-12520
}

// REQ-11923
export function pagoApiDeps(env: Env): DepsPagoApi {
  const b = base(env);
  return { env, ahora: b.ahora, log: b.log, avisarPO: b.pv.avisarPO,
    saldo: async (provider, r) => { // REQ-11924
      if (provider === "bigbus-octo") {
        const { octoApiFromEnv } = await import("@/octo/deps");
        const x = await octoApiFromEnv()?.getBooking(r.uuid);
        if (x?.status === "CANCELLED") return "cancelada";
        const p = x?.pricing;
        return p?.net != null ? { monto: p.net / 10 ** p.currencyPrecision, moneda: p.currency } : null;
      }
      const [{ createTourcmsApi }, { tourcmsConfig }] = await Promise.all([import("@/tourcms/api"), import("@/tourcms/lib/config")]);
      const config = tourcmsConfig(env);
      return config && r.supplierReference ? (await createTourcmsApi({ config, fetch }).showBooking(r.supplierReference)).porPagar : null;
    },
    confirmadas: async (provider, desde, hasta) => {
      const { getD1 } = await import("@/lib/prisma");
      const d1 = getD1() as unknown as { prepare(sql: string): { bind(...v: unknown[]): { all(): Promise<{ results: unknown[] }> } } };
      return (await d1.prepare(`SELECT r."ref", b."uuid", b."supplierReference" FROM "OctoBooking" b JOIN "TripRequest" r ON r."id" = b."requestId"
        WHERE b."provider" = ? AND b."status" = 'CONFIRMED' AND b."updatedAt" >= ? AND b."updatedAt" < ?`).bind(provider, desde, hasta).all()).results as ReservaPorPagar[];
    } };
}
