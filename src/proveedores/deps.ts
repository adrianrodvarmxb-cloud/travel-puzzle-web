// I/O · arma las dependencias reales (D1, Resend y cPanel) desde el entorno. Solo lo usan las rutas.
import { MILA_CORREO, MILA_REMITENTE } from "../notifications/lib/remitente-mila"; // REQ-11284
import { getPrisma } from "@/lib/prisma";
import type { OpcionPO } from "./lib/decision-po"; // REQ-11593
import { sendEmail } from "@/notifications/resend";
import { enviarComoMila } from "@/notifications/mila-envio"; // INC-039
import { createProveedoresRepo, dbDePrisma, guardarHiloProveedor } from "./repository";
import { encabezadosEnvio } from "./lib/hilo"; // REQ-11291
import { subirDocumento } from "./cpanel";
import { COPIAS, REMITENTE, type Correo } from "./lib/correo";
import { createBorradoresRepo } from "./borrador-repo";
import { modoBorradores } from "./lib/borradores"; // REQ-10762
import { dejarBorrador } from "./borradores";
import { leerDestinos } from "./lib/destinos-po"; // REQ-11234
import { consultasDeD1 } from "./resumen-diario"; // REQ-10677
import { avisarAlPO } from "./aviso-po"; // REQ-11234
import { firmaSeguimiento } from "./lib/metodo-seguimiento"; // REQ-11251
import { armarCorreo } from "./lib/correo";
import { createCambiosRepo } from "./cambios-repo";
import type { DepsCambios } from "./cambios";
import { createTarifasRepo } from "./tarifa-repo";
import { createContactoRepo } from "./contacto-repo";
import { createExpedientes } from "./expediente"; // REQ-11296
import { expedientesR2 } from "./expediente-r2"; // REQ-11296
import { createRecordatoriosRepo } from "./recordatorio-repo"; // REQ-11286
import type { DepsTarifa } from "./tarifa";
import type { ViajePrecios } from "./lib/tarifas"; // REQ-11695
import type { MarkupRates } from "../trips/lib/markup";
import { priceFrom } from "../trips/lib/pricing";

// REQ-10885: la entrada de la lista diaria solo registra; aplicar y avisar va tras su propia bandera (REQ-10684).
export const cambiosEncendido = (env: Record<string, string | undefined>) => proveedoresEncendido(env) && env.PROVEEDORES_CAMBIOS_ON === "true";
export const cambiosAplicar = (env: Record<string, string | undefined>) => cambiosEncendido(env) && env.PROVEEDORES_CAMBIOS_APLICAR_ON === "true";
export const propuestasEncendido = (env: Record<string, string | undefined>) => cambiosEncendido(env) && env.PROVEEDORES_CAMBIOS_PROPUESTAS_ON === "true"; // REQ-10670
export function cambiosDeps(env: Record<string, string | undefined>, hoy = new Date().toISOString()): DepsCambios & { esSuyo: (proveedorId: string, tripId: string) => Promise<boolean> } {
  const t = tarifaDeps(env, hoy);
  return {
    repo: createCambiosRepo(dbDePrisma(getPrisma() as never)), hoy, log: console.log, proveedor: t.proveedor, viaje: t.viaje!, guardarViaje: t.guardarViaje!,
    async esSuyo(proveedorId, tripId) {
      const agencyId = (await t.proveedor(proveedorId))?.agencyId;
      return !!agencyId && !!(await getPrisma().trip.findFirst({ where: { id: tripId, agencyId }, select: { id: true } }));
    },
    // REQ-10680: siempre borrador con el sí del PO (REQ-10693), en el hilo del correo donde llegó la tarifa.
    borrador: cambiosAplicar(env) && env.PROVEEDORES_CAMBIOS_CORREO_ON === "true" ? async (proveedorId, cuerpo, mensajeId) => {
      const p = await t.proveedor(proveedorId);
      const correo = p && armarCorreo({ para: p.correos.filter((x) => !p.correosInvalidos.includes(x)), asunto: p.idioma === "en" ? "Your new rates, as recorded by Travel Puzzle" : "Sus nuevas tarifas, como quedaron registradas en Travel Puzzle",
        cuerpo: cuerpo(p.idioma, p.contacto || undefined), idioma: p.idioma, inReplyTo: mensajeId?.startsWith("<") ? mensajeId : undefined });
      if (!correo) throw new Error("el proveedor no tiene un correo válido");
      const { borrador } = proveedoresDeps(env);
      if (!borrador) throw new Error("la bandeja de borradores está apagada");
      await borrador(correo, { proveedorId: p.id, proveedor: p.nombre, tipo: "tarifa", enviarEn: hoy, zonaHoraria: p.zonaHoraria,
        aprobacion: { contexto: "Ya aplicamos sus nuevas tarifas; este correo le confirma cómo quedaron leídas.", idioma: p.idioma } });
    } : undefined,
    avisar: (texto) => proveedoresDeps(env).avisarPO("Cambio de precio de un proveedor", texto),
    hash: async (s) => Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))).toString("hex"),
  };
}

// REQ-1291: todo detrás de PROVEEDORES_MILA_ON (apagada hasta que el PO apruebe las plantillas).
export const proveedoresEncendido = (env: Record<string, string | undefined>) => env.PROVEEDORES_MILA_ON === "true";

export function proveedoresDeps(env: Record<string, string | undefined>) {
  const db = dbDePrisma(getPrisma() as never);
  const repo = createProveedoresRepo(db);
  const contacto = createContactoRepo(db); // REQ-3430: lista compartida con la revisión cada 6 h
  const enviar = async (c: Correo) => {
    // REQ-11291: Message-ID propio (antes `<id@resend.dev>`, que no era el real) y References con la cadena del hilo.
    const { messageId, headers } = encabezadosEnvio(c);
    // INC-039 (REQ-11470…11472): firma de Mila, presentación la primera vez y copia a Adri y Claudia (enviarComoMila).
    await enviarComoMila(c, { db, ahora: new Date().toISOString(), enviar: (f) =>
      sendEmail({ apiKey: env.RESEND_API_KEY ?? "", fetch }, { from: MILA_REMITENTE /* REQ-11284: siempre comercial@, aunque el llamador pase otro */, to: f.to[0], subject: f.subject, text: f.text, html: "", cc: f.cc, replyTo: MILA_CORREO, idempotencyKey: f.idempotencyKey, headers }) });
    return messageId;
  };
  const subir = (ruta: string, contenido: Uint8Array, tipo: string) =>
    subirDocumento({ host: env.CPANEL_HOST ?? "", user: env.CPANEL_USER ?? "", token: env.CPANEL_TOKEN ?? "", fetch }, ruta, contenido, tipo);
  // REQ-1568, REQ-1663: el sitio no tiene WhatsApp; le pide a Mila (zoefel-mila) que mande el aviso desde el número de Travel Puzzle.
  const avisar = async (numero: string, texto: string, opciones?: OpcionPO[]) => {
    const res = await fetch(env.MILA_AVISOS_URL ?? "", { method: "POST", headers: { authorization: `Bearer ${env.MILA_AVISOS_SECRET ?? ""}`, "content-type": "application/json" },
      body: JSON.stringify({ negocio: "travel-puzzle", numero, texto, plantilla: "resumen_proveedores", ...(opciones?.length ? { opciones } : {}) /* REQ-11593 */ }) });
    if (!res.ok) throw new Error(`avisos ${res.status}`);
  };
  const { todos: destinos, po: numerosPO } = leerDestinos(env.RESUMEN_DESTINOS); // REQ-11234
  // REQ-10693: nunca directo. El borrador queda en la bandeja del sitio (D1, migración 0034; /admin/borradores) y sale por
  // Resend a su hora desde el cron. Solo con PROVEEDORES_BORRADORES_ON; apagada, la revisión se detiene (nunca envía).
  const avisoCorreo = (env.PROVEEDORES_AVISO_EMAIL ?? "adrianrodvar@travelpuzzle.com.mx").split(",").map((x) => x.trim()).filter((x) => x.includes("@"));
  // REQ-11234 (PO, 11-12-2026): cada aviso al PO va por WhatsApp a todos sus números (antes de «|» en RESUMEN_DESTINOS; o
  // TARIFAS_AVISO_A) y además por correo a adrianrodvar@ con copia a Claudia. Antes el correo era solo respaldo.
  const avisarPO = async (asunto: string, texto: string, opciones?: OpcionPO[], textoWa?: string) => {
    await avisarAlPO(asunto, texto, { numeros: env.TARIFAS_AVISO_A ? [env.TARIFAS_AVISO_A] : numerosPO, whatsapp: env.MILA_AVISOS_URL ? avisar : undefined, log: console.log,
      correo: async (a, t) => { await enviar({ from: REMITENTE, to: [avisoCorreo[0] ?? COPIAS[1]], cc: COPIAS.filter((c) => c !== (avisoCorreo[0] ?? COPIAS[1])), subject: a, text: t }); } }, opciones, textoWa); // REQ-11593, REQ-11671
  };
  const borradores = createBorradoresRepo(db);
  const borrador = borradoresEncendido(env)
    ? async (c: Correo, p: Parameters<typeof dejarBorrador>[1]) => // REQ-11156: lleva `aprobacion`
        dejarBorrador(c, p, { repo: borradores, enviar, hoy: new Date().toISOString(), siteUrl: env.SITE_URL ?? "https://travelpuzzle.com.mx", avisarPO, log: console.log, modo: modoBorradores(env) /* REQ-10762 */ })
    : undefined;
  // REQ-11251: en modo «whatsapp», cada correo lleva la firma del método (INC-039: desde el 16-12-2026, siempre la de Mila).
  const firma = modoBorradores(env) === "whatsapp" ? firmaSeguimiento : undefined;
  // REQ-11296: el expediente de cada proveedor en R2 privado (bucket del archivo crudo, prefijo proveedores/expedientes/; ver expediente-r2.ts), solo con
  // PROVEEDORES_MILA_ON. Sin binding queda `undefined` y todo sigue como hoy.
  const almacen = proveedoresEncendido(env) ? expedientesR2() : undefined;
  const expedientes = almacen ? createExpedientes(almacen) : undefined;
  // REQ-11286, REQ-11287: hilo del proveedor (ProveedorMensaje) y recordatorio con fecha (migración 0042; sin ella no se escribe).
  const recordatorios = createRecordatoriosRepo(db);
  // REQ-11291: tras enviar un borrador, el hilo del proveedor queda en el Message-ID real (cadena acumulada).
  const guardarHilo = (proveedorId: string, hilo: string, ahora: string) => guardarHiloProveedor(db, proveedorId, hilo, ahora);
  const consultas = consultasDeD1(db); // REQ-10677: ventas y reservas del resumen diario
  return { repo, enviar, subir, avisar, destinos, contacto, borrador, borradores, avisarPO, firma, expedientes, recordatorios, guardarHilo, consultas };
}

/** REQ-10693: la bandeja de borradores programados; exige la migración 0034 aplicada. */
export const borradoresEncendido = (env: Record<string, string | undefined>) => env.PROVEEDORES_BORRADORES_ON === "true";

// REQ-1672: márgenes desde el secreto MARKUP_RATES (JSON {"pct":{"programa":…,"tour":…,"privado":…,"traslado":…},"minTourUsd":…}); no viven en el repo (REQ-038).
export function leerRates(raw?: string): MarkupRates | null {
  try {
    const v = JSON.parse(raw ?? "");
    const ok = ["programa", "tour", "privado", "traslado"].every((k) => Number.isFinite(v?.pct?.[k]) && v.pct[k] >= 0) && Number.isFinite(v?.minTourUsd);
    return ok ? v : null;
  } catch { return null; }
}

type OpcionGuardada = { id: string; adult: number | null };

// REQ-1672, REQ-1580: dependencias reales del cambio de tarifa.
export function tarifaDeps(env: Record<string, string | undefined>, hoy = new Date().toISOString()): DepsTarifa & { proveedor: (id: string) => Promise<import("./repository").ProveedorFila | null> } {
  const base = proveedoresDeps(env);
  const prisma = getPrisma();
  // El aviso va al PO (sus números en RESUMEN_DESTINOS o TARIFAS_AVISO_A), solo con el puente de Mila configurado (REQ-1663).
  // REQ-11234: a todos los números del PO (y por correo, vía avisarPO).
  return {
    repo: createTarifasRepo(dbDePrisma(prisma as never)), enviar: base.enviar, hoy,
    // REQ-11156: sin la bandeja de borradores no sale nada; el aviso queda en /admin/tarifas.
    preguntar: async (c, p) => base.borrador?.(c, { proveedorId: p.id, proveedor: p.nombre, tipo: "tarifa", enviarEn: hoy, zonaHoraria: p.zonaHoraria,
      aprobacion: { contexto: "Avisó un cambio de tarifa y falta un dato para aplicarlo.", idioma: p.idioma } }),
    rates: leerRates(env.MARKUP_RATES), nuevoId: () => crypto.randomUUID(), log: console.log,
    avisarPO: env.MILA_AVISOS_URL ? (texto: string) => base.avisarPO("Aviso de tarifa de proveedor", texto) : undefined, // REQ-11234
    async precioOpcion(tripId, optionId) {
      const t = await prisma.trip.findUnique({ where: { id: tripId }, select: { currency: true, options: true } });
      const o = ((t?.options ?? []) as OpcionGuardada[]).find((x) => x.id === optionId);
      return t && o ? { moneda: t.currency, adult: o.adult } : null;
    },
    // REQ-11695: precios públicos del viaje (opciones, extras y temporadas) para el cambio de tarifa por precio nombrado.
    async viaje(tripId) {
      const t = await prisma.trip.findUnique({ where: { id: tripId }, select: { titleEs: true, currency: true, options: true, extras: true, availability: true } });
      if (!t) return null;
      const disp = (t.availability ?? {}) as { seasons?: ViajePrecios["seasons"] };
      return { titulo: t.titleEs, moneda: t.currency, options: (t.options ?? []) as unknown as ViajePrecios["options"], extras: (t.extras ?? []) as unknown as ViajePrecios["extras"], seasons: Array.isArray(disp.seasons) ? disp.seasons : [] };
    },
    async guardarViaje(tripId, v) {
      const t = await prisma.trip.findUnique({ where: { id: tripId }, select: { availability: true } });
      const availability = { ...((t?.availability ?? {}) as Record<string, unknown>), seasons: v.seasons };
      await prisma.trip.update({ where: { id: tripId }, data: { options: v.options as never, extras: v.extras as never, availability: availability as never, priceFrom: priceFrom(v.options) } });
    },
    async guardarPrecio(tripId, optionId, adult) {
      const t = await prisma.trip.findUnique({ where: { id: tripId }, select: { options: true } });
      const options = ((t?.options ?? []) as OpcionGuardada[]).map((o) => (o.id === optionId ? { ...o, adult } : o));
      await prisma.trip.update({ where: { id: tripId }, data: { options, priceFrom: priceFrom(options) } });
    },
    proveedor: async (id) => (await base.repo.todos()).find((p) => p.id === id) ?? null,
  };
}
