// I/O · REQ-11295, REQ-11299: Mila lee en Gmail (travelpuzzlemexico@gmail.com) los hilos con proveedores que salen de
// adrianrodvar@ y claulet@ (y comercial@). REQ-11299: la lectura corre en GitHub Actions (src/scripts/gmail-proveedores.ts),
// no en el Worker, porque el Worker ya tiene las 128 variables que permite Cloudflare y la credencial de Gmail no cabe.
// El script solo lee Gmail; lo que guarda lo hace el Worker (ruta /api/proveedores/gmail) con el mismo `procesarEntrante`
// que los correos de comercial@, así la lógica de proveedores vive en un solo lugar. Solo lectura (scope gmail.readonly).
// Recibe todo por parámetro (fetch, repos, el cliente del sitio): no importa D1 ni cPanel.
import { procesarEntrante, type DepsEntrante, type ResultadoEntrante } from "./entrante";
import { proveedorDeCorreo, type ContactoProveedor } from "./lib/identificar";
import {
  TOPES, adjuntosABajar, priorizarPlan, rotarPlan, consultaProveedor, decodificarBase64Url, mensajesDeHilo, nuevos,
  type GmailAcceso, type GmailPuente, type GmailHiloApi, type MensajeGmail,
} from "./lib/gmail";
import type { ProveedoresRepo } from "./repository";

const API = "https://gmail.googleapis.com/gmail/v1/users/me";
const TOKEN = "https://oauth2.googleapis.com/token";
const ESPERA_MS = 15_000;

/** REQ-11295: lo que la lectura necesita de D1 además del repo de proveedores. */
export interface GmailLecturaRepo {
  /** Message-ID que ya están en ProveedorMensaje (de los que se le pasan). */
  idsRegistrados(ids: string[]): Promise<string[]>;
  /** Fecha del último mensaje registrado del proveedor que no sea futura (un borrador programado sí lo es). */
  ultimaLectura(proveedorId: string, hasta: string): Promise<string | null>;
}

// --- Lado del Worker (REQ-11299): plan de consultas, deduplicación y registro por procesarEntrante ---

/** REQ-11299: un proveedor que se busca en Gmail, con la consulta ya armada. */
export interface ConsultaGmail extends ContactoProveedor { q: string }

/** REQ-11299: un mensaje de Gmail ya normalizado y con sus adjuntos bajados (base64), como lo manda el script. */
export interface MensajeGmailEntrante {
  messageId: string; fecha: string; de: string; para: string[]; cc: string[]; asunto: string; texto: string;
  encabezados: Record<string, string>; enviadoPorNosotros: boolean;
  adjuntos: { nombre: string; tipo: string; base64: string }[];
}

// REQ-11295, REQ-11299: a quién se busca y con qué consulta (desde su última lectura). Bloqueados y FREETOUR nunca.
export async function planGmail(deps: { repo: ProveedoresRepo; lectura: GmailLecturaRepo; hoy: string }): Promise<ConsultaGmail[]> {
  const out: ConsultaGmail[] = [];
  for (const p of (await deps.repo.todos()).filter((x) => !x.bloqueado)) {
    const q = consultaProveedor(p, await deps.lectura.ultimaLectura(p.id, deps.hoy), deps.hoy);
    if (q) out.push({ id: p.id, correos: p.correos, dominios: p.dominios, q });
  }
  return out;
}

// REQ-11295, REQ-11299: cada mensaje entra por el mismo camino que comercial@ (procesarEntrante), marcado como de Gmail y
// sin regresar el estado del proveedor si es más viejo que su último mensaje.
export function registrarGmail(m: MensajeGmailEntrante, deps: DepsEntrante): Promise<ResultadoEntrante> {
  return procesarEntrante({
    messageId: m.messageId, fecha: m.fecha, de: m.de, para: m.para, cc: m.cc, asunto: m.asunto, texto: m.texto, encabezados: m.encabezados,
    adjuntos: m.adjuntos.map((a) => ({ nombre: a.nombre, tipo: a.tipo, contenido: decodificarBase64Url(a.base64) })),
    origen: "gmail", deNosotros: m.enviadoPorNosotros, noRetroceder: true,
  }, deps);
}

// --- Lado de GitHub Actions (REQ-11299): lee Gmail y le manda al sitio lo nuevo ---

/** REQ-11299: lo que el script necesita del sitio (ruta /api/proveedores/gmail del Worker). */
export interface SitioGmail {
  plan(hoy: string): Promise<ConsultaGmail[]>;
  registrados(ids: string[]): Promise<string[]>;
  registrar(m: MensajeGmailEntrante): Promise<ResultadoEntrante>;
}

export interface DepsGmail {
  credencial: GmailAcceso | null; fetch: typeof fetch; sitio: SitioGmail; hoy: string; log?: (m: string) => void;
}

export type ReporteGmail = { estado: "sin_credencial" }
  | { estado: "leido"; consultas: number; hilos: number; nuevos: number; registrados: number; historicos: number; documentos: number; noGuardados: number; errores: string[] };

// REQ-11295: access token con el refresh token (POST oauth2.googleapis.com/token, grant_type=refresh_token).
export async function tokenDeAcceso(c: GmailAcceso, f: typeof fetch): Promise<string> {
  if ("llave" in c) return tokenDelPuente(c, f);
  const body = new URLSearchParams({ client_id: c.client_id, client_secret: c.client_secret, refresh_token: c.refresh_token, grant_type: "refresh_token" });
  const res = await f(TOKEN, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body, signal: AbortSignal.timeout(ESPERA_MS) });
  const json = (await res.json().catch(() => null)) as { access_token?: string; error?: string } | null;
  // Nunca se registra el cuerpo de la petición ni el token; solo el código de error de Google.
  if (!res.ok || !json?.access_token) throw new Error(`gmail token ${res.status}: ${json?.error ?? "sin detalle"}`);
  return json.access_token;
}

// REQ-12536: el permiso de una hora que presta el puente. Nunca se registran la llave, la dirección ni el cuerpo.
async function tokenDelPuente(p: GmailPuente, f: typeof fetch): Promise<string> {
  const res = await f(p.url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ llave: p.llave }), signal: AbortSignal.timeout(ESPERA_MS) });
  const json = (await res.json().catch(() => null)) as { access_token?: string; error?: string } | null;
  if (!res.ok || !json?.access_token) throw new Error(`gmail puente ${res.status}: ${json?.error === "no_autorizado" ? json.error : "sin detalle"}`);
  return json.access_token;
}

async function getJson<T>(f: typeof fetch, token: string, url: string): Promise<T> {
  const res = await f(url, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(ESPERA_MS) });
  if (!res.ok) throw new Error(`gmail ${res.status} en ${url.replace(API, "").split("?")[0]}`);
  return (await res.json()) as T;
}

async function bajarAdjunto(f: typeof fetch, token: string, gmailId: string, attachmentId: string): Promise<string> {
  const r = await getJson<{ data?: string }>(f, token, `${API}/messages/${encodeURIComponent(gmailId)}/attachments/${encodeURIComponent(attachmentId)}`);
  if (!r.data) throw new Error("adjunto vacío");
  return r.data;
}

// REQ-11661: proveedores a los que les escribimos en los últimos 3 días (cubre el fin de semana sin corridas) y cuyo
// envío aún no está en ProveedorMensaje. Si Gmail falla, la corrida sigue solo con la rotación.
async function conEnvioSinRegistrar(deps: DepsGmail, token: string, plan: ConsultaGmail[], errores: string[]): Promise<string[]> {
  try {
    const l = await getJson<{ messages?: { id: string }[] }>(deps.fetch, token, `${API}/messages?maxResults=${TOPES.enviados}&q=${encodeURIComponent("in:sent newer_than:3d")}`);
    const enviados: { messageId: string; para: string[] }[] = [];
    for (const { id } of l.messages ?? []) {
      const m = await getJson<{ payload?: { headers?: { name: string; value: string }[] } }>(deps.fetch, token,
        `${API}/messages/${encodeURIComponent(id)}?format=metadata&metadataHeaders=Message-ID&metadataHeaders=To&metadataHeaders=Cc`);
      const h = (n: string) => m.payload?.headers?.find((x) => x.name.toLowerCase() === n)?.value ?? "";
      const para = `${h("to")},${h("cc")}`.split(",").map((x) => (/<([^>]+)>/.exec(x)?.[1] ?? x).trim()).filter(Boolean);
      if (h("message-id")) enviados.push({ messageId: h("message-id"), para });
    }
    if (!enviados.length) return [];
    const ya = new Set(await deps.sitio.registrados(enviados.map((e) => e.messageId)));
    return [...new Set(enviados.filter((e) => !ya.has(e.messageId)).map((e) => proveedorDeCorreo(e.para, plan)).filter((x): x is string => !!x))];
  } catch (e) { errores.push(`enviados: ${(e as Error).message}`); return []; }
}

// REQ-11295, REQ-11299: lee los hilos de cada proveedor (con topes) y le manda al sitio cada mensaje nuevo con sus documentos.
// Sin la credencial no hace nada (log «gmail sin credencial»). Un hilo o mensaje que falla no detiene a los demás.
export async function leerGmail(deps: DepsGmail): Promise<ReporteGmail> {
  if (!deps.credencial) { deps.log?.("[proveedores] gmail sin credencial"); return { estado: "sin_credencial" }; }
  const r = { estado: "leido" as const, consultas: 0, hilos: 0, nuevos: 0, registrados: 0, historicos: 0, documentos: 0, noGuardados: 0, errores: [] as string[] };
  const token = await tokenDeAcceso(deps.credencial, deps.fetch);
  const buzon = await getJson<{ emailAddress?: string }>(deps.fetch, token, `${API}/profile`).then((p) => p.emailAddress, () => undefined);
  const rotado = rotarPlan(await deps.sitio.plan(deps.hoy), deps.hoy); // REQ-11638
  const plan = priorizarPlan(rotado, await conEnvioSinRegistrar(deps, token, rotado, r.errores)); // REQ-11661

  // 1. Hilos por proveedor, desde su última lectura (tope por proveedor y por corrida).
  const hilos: string[] = [];
  for (const p of plan) {
    if (hilos.length >= TOPES.hilos) break;
    try {
      r.consultas++;
      const l = await getJson<{ threads?: { id: string }[] }>(deps.fetch, token, `${API}/threads?maxResults=${TOPES.hilosPorProveedor}&q=${encodeURIComponent(p.q)}`);
      for (const t of l.threads ?? []) if (!hilos.includes(t.id) && hilos.length < TOPES.hilos) hilos.push(t.id);
    } catch (e) { r.errores.push(`${p.id}: ${(e as Error).message}`); }
  }

  // REQ-12254: lo recibido en los últimos 2 días se lee en cada corrida, además del turno de la rotación (un contacto
  // nuevo o un proveedor sin turno esperaba horas). Lo que no es de un proveedor se descarta en el paso 3, como siempre.
  try {
    const l = await getJson<{ messages?: { threadId?: string }[] }>(deps.fetch, token, `${API}/messages?maxResults=${TOPES.recibidos}&q=${encodeURIComponent("newer_than:2d -in:sent -category:promotions -category:social")}`);
    for (const { threadId } of l.messages ?? []) if (threadId && !hilos.includes(threadId)) hilos.push(threadId);
  } catch (e) { r.errores.push(`recibidos: ${(e as Error).message}`); }

  // 2. Mensajes de esos hilos (format=full), sin los ya registrados, del más viejo al más nuevo (tope por corrida).
  let mensajes: MensajeGmail[] = [];
  for (const id of hilos) {
    try {
      mensajes.push(...mensajesDeHilo(await getJson<GmailHiloApi>(deps.fetch, token, `${API}/threads/${encodeURIComponent(id)}?format=full`), buzon));
      r.hilos++;
    } catch (e) { r.errores.push(`hilo ${id}: ${(e as Error).message}`); }
  }
  const ids = [...new Set(mensajes.map((m) => m.messageId))];
  const ya: string[] = [];
  for (let i = 0; i < ids.length; i += 500) ya.push(...await deps.sitio.registrados(ids.slice(i, i + 500))); // tope de la ruta
  mensajes = nuevos(mensajes.sort((a, b) => a.fecha.localeCompare(b.fecha)), ya);
  r.nuevos = mensajes.length;

  // 3. Solo lo de un proveedor conocido; sus documentos se bajan aquí y el sitio los sube a cPanel.
  let enviadosAlSitio = 0;
  for (const m of mensajes) {
    if (enviadosAlSitio >= TOPES.mensajes) break; // REQ-12254: el tope cuenta lo que va al sitio, no lo ajeno
    try {
      const pid = proveedorDeCorreo([m.de, ...m.para, ...m.cc], plan);
      // REQ-11840: un contacto nuevo que contesta un hilo ya registrado también va al sitio, que sabe de quién es.
      const refs = [m.inReplyTo, ...m.references].filter((x): x is string => !!x).slice(-10);
      if (!pid && (m.enviadoPorNosotros || !refs.length || !(await deps.sitio.registrados(refs)).length)) continue;
      const adjuntos: MensajeGmailEntrante["adjuntos"] = [];
      for (const a of adjuntosABajar(m, pid ?? "nuevo-contacto")) {
        try {
          adjuntos.push({ nombre: a.nombre, tipo: a.mime, base64: a.datos ?? await bajarAdjunto(deps.fetch, token, m.gmailId, a.attachmentId!) });
        } catch (e) { r.errores.push(`adjunto de ${m.gmailId}: ${(e as Error).name}`); } // REQ-12267: el registro es público
      }
      enviadosAlSitio++;
      const res = await deps.sitio.registrar({
        messageId: m.messageId, fecha: m.fecha, de: m.de, para: m.para, cc: m.cc, asunto: m.asunto, texto: m.texto,
        encabezados: m.encabezados, enviadoPorNosotros: m.enviadoPorNosotros, adjuntos,
      });
      if (res.estado === "duplicado" || res.estado === "sin_proveedor") continue;
      r.registrados++;
      if (res.estado === "registrado") { r.documentos += res.documentos; if (res.historico) r.historicos++; }
    } catch (e) { r.noGuardados++; r.errores.push(`${m.messageId}: ${(e as Error).message}`); }
  }
  deps.log?.(`[proveedores] gmail: ${r.hilos} hilos, ${r.nuevos} nuevos, ${r.registrados} registrados, ${r.documentos} documentos, ${r.errores.length} errores`);
  return r;
}

// REQ-11299: cliente HTTP del sitio para el script (Bearer compartido; nunca se registra).
// Con PROVEEDORES_MILA_ON apagado el sitio contesta `skipped`: el plan queda vacío y no se lee nada.
export function sitioHttp(cfg: { url: string; secreto: string; fetch: typeof fetch; log?: (m: string) => void }): SitioGmail {
  const post = async <T>(cuerpo: unknown): Promise<T> => {
    const res = await cfg.fetch(`${cfg.url.replace(/\/$/, "")}/api/proveedores/gmail`, {
      method: "POST", headers: { authorization: `Bearer ${cfg.secreto}`, "content-type": "application/json" }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(60_000),
    });
    const json = (await res.json().catch(() => null)) as (T & { error?: string; skipped?: string }) | null;
    if (!res.ok || !json) throw new Error(`sitio ${res.status}: ${json?.error ?? "sin detalle"}`);
    return json;
  };
  return {
    plan: async (hoy) => {
      const r = await post<{ proveedores?: ConsultaGmail[]; skipped?: string }>({ accion: "plan", hoy });
      if (r.skipped) cfg.log?.(`[proveedores] el sitio no lee gmail: ${r.skipped}`);
      return r.proveedores ?? [];
    },
    registrados: async (ids) => (await post<{ ids: string[] }>({ accion: "registrados", ids })).ids,
    registrar: async (mensaje) => (await post<{ resultado: ResultadoEntrante }>({ accion: "registrar", mensaje })).resultado,
  };
}
