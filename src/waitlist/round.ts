// I/O · REQ-11409 (REQ-11165, PR 4 de 4): la ronda de la lista de espera. La llama el cron cada 5 minutos.
// 1) Cierra lo de fechas que ya pasaron. 2) Por cada fecha con gente esperando, pregunta en vivo cuántos lugares hay,
// decide con las reglas puras (`decideRound`: vence ofertas de más de 2 h y ofrece en orden de llegada al primero que
// cabe) y 3) avisa por correo y, si está encendido, por WhatsApp (Mila), con un enlace de un solo dueño válido 2 h.
// Todo llega por parámetro (DIP); un fallo en una fecha no tumba las demás.
import { decideRound } from "./lib/queue";
import { buildOfferEmail } from "./lib/offer-email";
import { hashToken } from "./lib/token";
import { toQueueEntry, type EntryRow, type WaitlistRepo } from "./repo";

export interface RoundDeps {
  repo: Pick<WaitlistRepo, "openGroups" | "group" | "closePast" | "setStatus" | "logAviso">;
  /** Lugares de adulto libres hoy en ese evento; null si el evento ya no existe (se trata como 0). */
  seats(producto: string): Promise<number | null>;
  correo(m: { to: string; subject: string; html: string; text: string }): Promise<unknown>;
  /** Aviso por WhatsApp (Mila). Sin él, solo correo. Devuelve si salió. */
  whatsapp?: (e: EntryRow & { reservarUrl: string; expiresAt: string; oferta: number }) => Promise<boolean>;
  token(): string;
  now: Date;
  siteUrl: string;
  /** REQ-11178 REQ-11389: número de WhatsApp del sitio (WHATSAPP_NUMBER) para el botón de Mila del correo. */
  numeroWhatsapp?: string;
  log?: (m: string) => void;
  /** REQ-11984: aviso al PO cuando una oferta no le llegó a nadie por ningún canal. */
  avisarPO?: (x: { asunto: string; texto: string }) => Promise<unknown>;
}

export interface RoundSummary { grupos: number; ofertas: number; vencidas: number; correos: number; whatsapps: number; errores: number; cerradas: number }

/** Día de hoy en la zona más atrasada del mundo (UTC−12): antes de eso, ninguna fecha local ha terminado. */
const hoyUtcMenos12 = (now: Date) => new Date(now.getTime() - 12 * 3600_000).toISOString().slice(0, 10);

// REQ-11409
export async function runWaitlistRound(d: RoundDeps): Promise<RoundSummary> {
  const s: RoundSummary = { grupos: 0, ofertas: 0, vencidas: 0, correos: 0, whatsapps: 0, errores: 0, cerradas: 0 };
  const nowIso = d.now.toISOString();
  const site = d.siteUrl.replace(/\/+$/, "");
  const desde = hoyUtcMenos12(d.now);
  s.cerradas = await d.repo.closePast(desde, nowIso);
  for (const g of await d.repo.openGroups("freetour", desde)) {
    s.grupos++;
    try {
      const rows = await d.repo.group("freetour", g.producto, g.fecha, g.hora);
      const free = (await d.seats(g.producto)) ?? 0;
      // Sin WhatsApp conectado, quien solo dejó WhatsApp no recibe oferta (no se le aparta un lugar que nadie le avisa).
      const queue = rows.map(toQueueEntry).map((q) => (d.whatsapp ? q : { ...q, whatsapp: null }));
      const decision = decideRound(queue, free, d.now);
      for (const u of decision.updates.filter((x) => x.status === "expired")) {
        if (await d.repo.setStatus(u.id, "offered", "expired", u.expiresAt, null, nowIso)) s.vencidas++;
      }
      for (const o of decision.offers) {
        const e = rows.find((r) => r.id === o.id)!;
        const token = d.token();
        if (!(await d.repo.setStatus(e.id, "waiting", "offered", o.expiresAt, await hashToken(token), nowIso))) continue; // otra ronda ya la tomó
        s.ofertas++;
        const reservarUrl = `${site}/lista-de-espera/${token}`;
        let salio = false;
        if (o.channels.includes("email") && e.email) {
          try {
            await d.correo(buildOfferEmail({ to: e.email, nombre: e.nombre, titulo: e.titulo, fecha: e.fecha, hora: e.hora, personas: e.adultos + e.menores, idioma: e.idioma,
              expiresAt: o.expiresAt, reservarUrl, bajaUrl: `${reservarUrl}?baja=1`, logoUrl: `${site}/brand/logo-tp-oscuro.png`, siteUrl: site, whatsapp: d.numeroWhatsapp /* REQ-11178 */ }));
            s.correos++;
            salio = true;
            await d.repo.logAviso(e.id, { canal: "email", resultado: "enviado", at: nowIso });
          } catch (x) {
            s.errores++;
            await d.repo.logAviso(e.id, { canal: "email", resultado: `error: ${(x as Error).message.slice(0, 120)}`, at: nowIso });
          }
        }
        if (o.channels.includes("whatsapp") && d.whatsapp) {
          const ok = await d.whatsapp({ ...e, reservarUrl, expiresAt: o.expiresAt, oferta: e.ofertas + 1 }).catch(() => false);
          if (ok) { s.whatsapps++; salio = true; }
          await d.repo.logAviso(e.id, { canal: "whatsapp", resultado: ok ? "enviado" : "no salió", at: nowIso });
        }
        // REQ-11984: nadie se enteró. Vuelve a la fila (3 intentos; al tercero la oferta vence sola para no atorar a los demás).
        if (!salio) {
          if (!o.channels.includes("email")) s.errores++; // el fallo del correo ya se contó
          const ultimo = e.ofertas >= 2;
          if (!ultimo) await d.repo.setStatus(e.id, "offered", "waiting", null, null, nowIso);
          if (e.ofertas === 0 || ultimo) await d.avisarPO?.({
            asunto: `Lista de espera: no salió el aviso (${e.titulo}, ${e.fecha})`,
            texto: `${e.nombre} no recibió su oferta por ningún canal. ${ultimo ? "Fue el tercer intento: contáctale a mano." : "Volvió a la fila y se reintenta."} Registro: ${e.id}.`,
          })?.catch((x) => d.log?.(`[lista-espera] aviso al PO: ${(x as Error).message}`));
        }
      }
    } catch (x) {
      s.errores++;
      d.log?.(`[lista-espera] ${g.producto} ${g.fecha}: ${(x as Error).message}`);
    }
  }
  return s;
}
