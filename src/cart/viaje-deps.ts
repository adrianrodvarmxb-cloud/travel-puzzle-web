/**
 * REQ-11701 · Lo que usan la página «Arma tu viaje», Mi cuenta, la ruta de quitar y el cron para los viajes autorizados.
 * Solo arma dependencias; la lógica vive en `autorizar.ts`, `gestionar-viaje.ts` y `barrer-viajes.ts`.
 */
import type { DbReservas } from "@/reservas-proveedor/repo";
import type { ResumenAutorizacion } from "./autorizar";
import { barrerViajes } from "./barrer-viajes";
import { createCargoRepo } from "./cargo-repo";
import { piezaDepsDeEntorno, secretoViaje } from "./cobrar-pieza-deps";
import { quitarDelViaje, verViaje, type ResultadoGestion, type ViajeVista } from "./gestionar-viaje";
import type { CartLang } from "./lib/copy";
import { firmaViaje, urlViaje } from "./lib/enlace-viaje";
import { pagoVisible } from "./lib/flags";
import { parseCartCookie } from "./lib/priced-piece";
import { refDePieza } from "./lib/ref-pieza";

type Env = Record<string, string | undefined>;

export async function base(): Promise<DbReservas> {
  const { getPrisma } = await import("@/lib/prisma");
  const p = getPrisma() as unknown as { $queryRawUnsafe<T>(q: string, ...v: unknown[]): Promise<T>; $executeRawUnsafe(q: string, ...v: unknown[]): Promise<number> };
  return { all: <T,>(q: string, ...v: unknown[]) => p.$queryRawUnsafe<T[]>(q, ...v), run: (q: string, ...v: unknown[]) => p.$executeRawUnsafe(q, ...v) };
}

// REQ-11701
export const barrerCarrito = async (env: Env) => barrerViajes(await piezaDepsDeEntorno(env, await base()));

// REQ-11701
export const quitarDeViaje = async (env: Env, body: unknown): Promise<ResultadoGestion> =>
  quitarDelViaje((body && typeof body === "object" ? body : {}) as Record<string, unknown>, await piezaDepsDeEntorno(env, await base()));

export interface PagoDelViaje {
  resumen: ResumenAutorizacion | null;
  /** Viajes autorizados que ve este visitante: el del enlace firmado y los de su propio carrito. */
  viajes: (ViajeVista & { t: string })[];
}
const NADA: PagoDelViaje = { resumen: null, viajes: [] };

// REQ-11701: con la bandera apagada y sin enlace firmado no toca la base.
export async function pagoDelViaje(env: Env, i: { host: string | null; cookie: string | null; idioma: CartLang; folio?: unknown; t?: unknown }): Promise<PagoDelViaje> {
  const enabled = pagoVisible(env, i.host), secreto = secretoViaje(env);
  if (!secreto || (!enabled && typeof i.folio !== "string")) return NADA;
  const db = await base(), repo = createCargoRepo(db);
  const viajes: PagoDelViaje["viajes"] = [];
  // REQ-11732: en cada pieza cuyo prestador espera datos de los viajeros, el enlace a su formulario. Si falla, solo no sale el enlace.
  const conDatos = async (v: ViajeVista, t: string) => {
    if (v.estado !== "autorizado" && v.estado !== "cerrado") return { ...v, t };
    const [{ datosPendientes }, { datosOperadorDeps }, { createReservasRepo }, { plazoEnFrase }] = await Promise.all([import("@/reservas-proveedor/datos-operador"), import("@/reservas-proveedor/deps"), import("@/reservas-proveedor/repo"), import("./reservas-linea")]);
    const d = datosOperadorDeps(env), reservas = createReservasRepo(db);
    const piezas = await Promise.all(v.piezas.map(async (p, n) => {
      const ref = refDePieza(v.folio, n + 1);
      const falta = await datosPendientes(ref, { t }, d).catch((e) => { console.error("[carrito] datos del viajero:", (e as Error).message); return null; });
      const plazo = p.estado === "pendiente" ? plazoEnFrase(await reservas.corteEnviada(ref).catch(() => null), i.idioma) : null; // REQ-12398
      return { ...p, ...(falta ? { datosHref: `/mi-cuenta/reservas/${ref}/datos?${new URLSearchParams({ t, idioma: i.idioma })}` } : {}), ...(plazo ? { plazo } : {}) };
    }));
    return { ...v, piezas, t };
  };
  const delEnlace = await verViaje(i.folio, i.t, { repo, secreto });
  if (delEnlace) viajes.push(await conDatos(delEnlace, i.t as string));
  if (!enabled) return { ...NADA, viajes };

  const { autorizarDeps } = await import("./autorizar-deps");
  const { resumenAutorizacion } = await import("./autorizar");
  const deps = { ...(await autorizarDeps(i.host)), enabled }; // en el preview solo se pinta: la ruta que autoriza lee su propia bandera
  const cart = parseCartCookie(i.cookie) ? await deps.carrito(i.cookie) : null; // valida que la cookie sea del dueño
  if (!cart) return { ...NADA, viajes };
  for (const folio of await repo.deCarrito(cart.id)) {
    if (viajes.some((v) => v.folio === folio)) continue;
    const t = await firmaViaje(secreto, folio);
    const v = await verViaje(folio, t, { repo, secreto });
    if (v) viajes.push(await conDatos(v, t));
  }
  return { resumen: await resumenAutorizacion(deps, i.cookie, i.idioma), viajes };
}

/** Condición 7: en Mi cuenta, los viajes de esta persona con tarjeta por usar, con el enlace para quitarla. */
// REQ-11701
export async function viajesDeCuenta(env: Env, userId: string): Promise<{ folio: string; ultimos4: string | null; url: string }[]> {
  const secreto = secretoViaje(env);
  if (!secreto) return [];
  const repo = createCargoRepo(await base());
  const out = [];
  for (const folio of await repo.deUsuario(userId)) out.push({ folio, ultimos4: (await repo.leer(folio))?.ultimos4 ?? null, url: await urlViaje("", secreto, folio) });
  return out;
}
