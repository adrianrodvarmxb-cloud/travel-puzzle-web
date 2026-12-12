// I/O · REQ-11263…11267: arma las dependencias reales (D1, Resend, bandeja de borradores y avisos al PO) desde el entorno.
// Sin variables nuevas (el Worker está en el tope de 128): firma con MILA_AVISOS_SECRET y reutiliza proveedoresDeps.
// Lo que enciende cada proveedor es su fila (reservaModo); hoy los 8 están en 'apagado'.
import { getPrisma } from "@/lib/prisma";
import { proveedoresDeps, borradoresEncendido } from "@/proveedores/deps";
import { modoBorradores } from "@/proveedores/lib/borradores";
import { createReservasRepo, type DbReservas } from "./repo";
import { solicitarReserva } from "./solicitar";
import type { DepsResponder } from "./responder";
import type { DepsBarrido } from "./barrido";

type Env = Record<string, string | undefined>;

function db(): DbReservas {
  const p = getPrisma() as unknown as { $queryRawUnsafe<T>(q: string, ...v: unknown[]): Promise<T>; $executeRawUnsafe(q: string, ...v: unknown[]): Promise<number> };
  return { all: <T,>(sql: string, ...v: unknown[]) => p.$queryRawUnsafe<T[]>(sql, ...v), run: (sql: string, ...v: unknown[]) => p.$executeRawUnsafe(sql, ...v) };
}

const base = (env: Env) => {
  const pv = proveedoresDeps(env);
  return { pv, repo: createReservasRepo(db()), ahora: new Date(), secreto: env.MILA_AVISOS_SECRET ?? "", siteUrl: env.SITE_URL ?? "https://travelpuzzle.com.mx", log: console.log };
};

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
    });
    console.log(`[reserva-proveedor] ${ref} → ${r}`);
    return r;
  };
}

/** REQ-11264, REQ-11266: página del proveedor y respuesta por correo. */
export function responderDeps(env: Env): DepsResponder {
  const b = base(env);
  return { repo: b.repo, ahora: b.ahora, secreto: b.secreto, avisarPO: b.pv.avisarPO, log: b.log }; // alResolver: TODO PR 4 (gate C/D)
}

/** REQ-11265, REQ-11267: barrido del cron de retenciones. */
export function barridoDeps(env: Env): DepsBarrido {
  const b = base(env);
  return {
    repo: b.repo, ahora: b.ahora, enviar: b.pv.enviar, avisarPO: b.pv.avisarPO, log: b.log,
    borrador: borradoresEncendido(env) ? (id) => b.pv.borradores.porId(id) : undefined,
  };
}
