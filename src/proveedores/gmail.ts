// I/O · REQ-11295: Mila lee en Gmail (travelpuzzlemexico@gmail.com) los hilos con proveedores que salen de adrianrodvar@ y
// claulet@ (y comercial@), y guarda cada mensaje nuevo en ProveedorMensaje con la misma forma que entrante (procesarEntrante),
// para que la revisión diaria, «ya respondido» y la propuesta de cierre lo usen igual. Solo lectura (scope gmail.readonly).
// Recibe todo por parámetro (fetch, repos, subir): no importa D1 ni cPanel.
import { procesarEntrante, type DepsEntrante } from "./entrante";
import { proveedorDeCorreo } from "./lib/identificar";
import {
  TOPES, adjuntosABajar, consultaProveedor, decodificarBase64Url, mensajesDeHilo, nuevos,
  type GmailCredencial, type GmailHiloApi, type MensajeGmail,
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

export interface DepsGmail extends Omit<DepsEntrante, "repo"> {
  credencial: GmailCredencial | null; fetch: typeof fetch; repo: ProveedoresRepo; lectura: GmailLecturaRepo; hoy: string;
}

export type ReporteGmail = { estado: "sin_credencial" }
  | { estado: "leido"; consultas: number; hilos: number; nuevos: number; registrados: number; historicos: number; documentos: number; errores: string[] };

// REQ-11295: access token con el refresh token (POST oauth2.googleapis.com/token, grant_type=refresh_token).
export async function tokenDeAcceso(c: GmailCredencial, f: typeof fetch): Promise<string> {
  const body = new URLSearchParams({ client_id: c.client_id, client_secret: c.client_secret, refresh_token: c.refresh_token, grant_type: "refresh_token" });
  const res = await f(TOKEN, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body, signal: AbortSignal.timeout(ESPERA_MS) });
  const json = (await res.json().catch(() => null)) as { access_token?: string; error?: string } | null;
  // Nunca se registra el cuerpo de la petición ni el token; solo el código de error de Google.
  if (!res.ok || !json?.access_token) throw new Error(`gmail token ${res.status}: ${json?.error ?? "sin detalle"}`);
  return json.access_token;
}

async function getJson<T>(f: typeof fetch, token: string, url: string): Promise<T> {
  const res = await f(url, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(ESPERA_MS) });
  if (!res.ok) throw new Error(`gmail ${res.status} en ${url.replace(API, "").split("?")[0]}`);
  return (await res.json()) as T;
}

async function bajarAdjunto(f: typeof fetch, token: string, gmailId: string, attachmentId: string): Promise<Uint8Array> {
  const r = await getJson<{ data?: string }>(f, token, `${API}/messages/${encodeURIComponent(gmailId)}/attachments/${encodeURIComponent(attachmentId)}`);
  if (!r.data) throw new Error("adjunto vacío");
  return decodificarBase64Url(r.data);
}

// REQ-11295: lee los hilos de cada proveedor (con topes), registra lo nuevo y sube sus documentos a cPanel.
// Sin la credencial no hace nada (log «gmail sin credencial»). Un hilo o mensaje que falla no detiene a los demás.
export async function leerGmail(deps: DepsGmail): Promise<ReporteGmail> {
  if (!deps.credencial) { deps.log?.("[proveedores] gmail sin credencial"); return { estado: "sin_credencial" }; }
  const r = { estado: "leido" as const, consultas: 0, hilos: 0, nuevos: 0, registrados: 0, historicos: 0, documentos: 0, errores: [] as string[] };
  const token = await tokenDeAcceso(deps.credencial, deps.fetch);
  const buzon = await getJson<{ emailAddress?: string }>(deps.fetch, token, `${API}/profile`).then((p) => p.emailAddress, () => undefined);
  const proveedores = (await deps.repo.todos()).filter((p) => !p.bloqueado);

  // 1. Hilos por proveedor, desde su última lectura (tope por proveedor y por corrida).
  const hilos: string[] = [];
  for (const p of proveedores) {
    if (hilos.length >= TOPES.hilos) break;
    const q = consultaProveedor(p, await deps.lectura.ultimaLectura(p.id, deps.hoy), deps.hoy);
    if (!q) continue;
    try {
      r.consultas++;
      const l = await getJson<{ threads?: { id: string }[] }>(deps.fetch, token, `${API}/threads?maxResults=${TOPES.hilosPorProveedor}&q=${encodeURIComponent(q)}`);
      for (const t of l.threads ?? []) if (!hilos.includes(t.id) && hilos.length < TOPES.hilos) hilos.push(t.id);
    } catch (e) { r.errores.push(`${p.id}: ${(e as Error).message}`); }
  }

  // 2. Mensajes de esos hilos (format=full), sin los ya registrados, del más viejo al más nuevo (tope por corrida).
  let mensajes: MensajeGmail[] = [];
  for (const id of hilos) {
    try {
      mensajes.push(...mensajesDeHilo(await getJson<GmailHiloApi>(deps.fetch, token, `${API}/threads/${encodeURIComponent(id)}?format=full`), buzon));
      r.hilos++;
    } catch (e) { r.errores.push(`hilo ${id}: ${(e as Error).message}`); }
  }
  mensajes = nuevos(mensajes.sort((a, b) => a.fecha.localeCompare(b.fecha)), await deps.lectura.idsRegistrados([...new Set(mensajes.map((m) => m.messageId))]));
  mensajes = mensajes.slice(0, TOPES.mensajes);
  r.nuevos = mensajes.length;

  // 3. Cada mensaje entra por el mismo camino que comercial@ (procesarEntrante), marcado como de Gmail.
  for (const m of mensajes) {
    try {
      const pid = proveedorDeCorreo([m.de, ...m.para, ...m.cc], proveedores);
      if (!pid) continue;
      const adjuntos: { nombre: string; tipo: string; contenido: Uint8Array }[] = [];
      for (const a of adjuntosABajar(m, pid)) {
        try {
          adjuntos.push({ nombre: a.nombre, tipo: a.mime, contenido: a.datos ? decodificarBase64Url(a.datos) : await bajarAdjunto(deps.fetch, token, m.gmailId, a.attachmentId!) });
        } catch (e) { r.errores.push(`adjunto ${a.nombre}: ${(e as Error).message}`); }
      }
      const res = await procesarEntrante({
        messageId: m.messageId, fecha: m.fecha, de: m.de, para: m.para, cc: m.cc, asunto: m.asunto, texto: m.texto, adjuntos,
        encabezados: m.encabezados, origen: "gmail", deNosotros: m.enviadoPorNosotros, noRetroceder: true,
      }, { repo: deps.repo, subir: deps.subir, log: deps.log, tarifa: deps.tarifa, avisarPO: deps.avisarPO });
      if (res.estado === "duplicado" || res.estado === "sin_proveedor") continue;
      r.registrados++;
      if (res.estado === "registrado") { r.documentos += res.documentos; if (res.historico) r.historicos++; }
    } catch (e) { r.errores.push(`${m.messageId}: ${(e as Error).message}`); }
  }
  deps.log?.(`[proveedores] gmail: ${r.hilos} hilos, ${r.nuevos} nuevos, ${r.registrados} registrados, ${r.documentos} documentos, ${r.errores.length} errores`);
  return r;
}
