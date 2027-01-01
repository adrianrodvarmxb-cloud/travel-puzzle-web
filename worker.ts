/**
 * Punto de entrada del Worker en Cloudflare.
 *
 * - fetch: el sitio Next.js que genera OpenNext.
 * - scheduled: cron cada minuto. Llama a la ruta interna con el secreto del cron;
 *   cada llamada procesa una página del catálogo (corrida diaria desde las 3:00 a. m.
 *   hora de México) o, si ya terminó, actualiza reseñas. Cada 5 minutos además
 *   manda los recordatorios y la petición de reseña de las reservas.
 */
// @ts-ignore: lo genera `opennextjs-cloudflare build` (puede no existir aún)
import { default as handler } from "./.open-next/worker.js";
import { serveWithCache, type PageCache } from "./src/perf/worker-cache";
import { enVentanaBigBus } from "./src/octo/lib/sync-window";
import { tocaCorrer as tocaTraducciones } from "./src/traducciones/lib/plan";
import { tocaCorrerDescripciones } from "./src/seo/lib/descripcion-propia";
import { tocaCorrerLargas } from "./src/seo/lib/descripcion-larga"; // REQ-11702
import { tocaResumenDiarioCron } from "./src/proveedores/lib/resumen-diario";
import { conBanderas } from "./src/site/lib/banderas";
import { limitPost, type RateLimiter } from "./src/ops/lib/limite-post";
import { bloqueoTurnstile } from "./src/ops/lib/turnstile";
import { conVersion } from "./src/ops/lib/version-humo";

interface Env {
  CRON_SECRET?: string;
  // REQ-10971 (INC-031): id de la versión publicada (binding version_metadata de wrangler.jsonc); parte de la llave de la caché.
  CF_VERSION_METADATA?: { id?: string; tag?: string };
  POST_LIMIT?: RateLimiter; // REQ-11005
  TURNSTILE_SECRET_KEY?: string; // REQ-12472
}

// Tipos mínimos del runtime de Workers (el archivo de tipos generado solo trae las variables).
interface WorkerContext {
  waitUntil(promise: Promise<unknown>): void;
}

// REQ-1291: correo que llega por Email Routing (copia del reenvío de comercial@ en cPanel).
interface IncomingEmail { raw: ReadableStream; from: string; to: string }

export default {
  // REQ-3318 + REQ-3498: páginas públicas sin sesión salen de la Cache API (5 min); solo un 200 se guarda.
  // REQ-10971 (INC-031): la llave lleva la versión del Worker: una copia de la versión anterior nunca sale desde la nueva.
  async fetch(request: Request, rawEnv: Env, ctx: WorkerContext): Promise<Response> {
    const env = conBanderas(rawEnv); // REQ-11662: banderas de FLAGS; la variable vieja manda
    const limited = await limitPost(request, env.POST_LIMIT); // REQ-11005
    if (limited) return limited;
    const sinPersona = await bloqueoTurnstile(request, { secret: env.TURNSTILE_SECRET_KEY }); // REQ-12472
    if (sinPersona) return sinPersona;
    const res = await serveWithCache(request, () => handler.fetch(request, env, ctx), (caches as unknown as { default: PageCache }).default, ctx, { build: env.CF_VERSION_METADATA?.id ?? "" });
    return conVersion(res, env.CF_VERSION_METADATA?.id ?? ""); // REQ-12236
  },

  async email(message: IncomingEmail, rawEnv: Env, ctx: WorkerContext) {
    const env = conBanderas(rawEnv);
    if (!env.CRON_SECRET) return;
    const req = new Request("https://internal/api/proveedores/correo", {
      method: "POST",
      headers: { authorization: `Bearer ${env.CRON_SECRET}`, "content-type": "message/rfc822" },
      body: await new Response(message.raw).arrayBuffer(),
    });
    const res: Response = await handler.fetch(req, env, ctx);
    console.log(`[correo] proveedores → ${res.status} ${await res.text()}`);
  },

  async scheduled(_event: unknown, rawEnv: Env, ctx: WorkerContext) {
    const env = conBanderas(rawEnv);
    if (!env.CRON_SECRET) {
      console.warn("[cron] CRON_SECRET no configurado; se omite la sincronización");
      return;
    }
    const request = new Request("https://internal/api/cron/sync-tours", {
      headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    });
    ctx.waitUntil(
      handler.fetch(request, env, ctx).then(async (res: Response) => {
        console.log(`[cron] sync-tours → ${res.status} ${await res.text()}`);
      })
    );
    // Cada 10 minutos: pagos pendientes de tours de pago (REQ-012; la ruta no hace nada con PAID_TOURS_ENABLED apagado).
    if (new Date().getUTCMinutes() % 10 === 0) {
      const payments = new Request("https://internal/api/cron/payments", { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
      ctx.waitUntil(handler.fetch(payments, env, ctx).then(async (res: Response) => console.log(`[cron] payments → ${res.status} ${await res.text()}`)));
    }
    // REQ-586: una vez al día (12:10 UTC, ya cerrado el sync de las 3:00 de CDMX), IndexNow. La ruta no hace nada
    // mientras INDEXNOW_ENABLED no sea "true".
    const now = new Date();
    if (now.getUTCHours() === 12 && now.getUTCMinutes() === 10) {
      const indexnow = new Request("https://internal/api/cron/indexnow", {
        headers: { authorization: `Bearer ${env.CRON_SECRET}` },
      });
      ctx.waitUntil(
        handler.fetch(indexnow, env, ctx).then(async (res: Response) => {
          console.log(`[cron] indexnow → ${res.status} ${await res.text()}`);
        })
      );
    }
    // REQ-1293, REQ-1566: cada hora en punto; a cada proveedor solo se le escribe en su horario hábil.
    const ahora = new Date();
    if (ahora.getUTCMinutes() === 0) {
      const proveedores = new Request("https://internal/api/cron/proveedores", { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
      ctx.waitUntil(handler.fetch(proveedores, env, ctx).then(async (res: Response) => console.log(`[cron] proveedores → ${res.status} ${await res.text()}`)));
    }

    // REQ-10670: el resumen diario de Mila a Adri y Claudia, solo y en su propio turno (8:05 CDMX), para que la revisión
    // de la hora en punto no lo deje sin tiempo (18-12-2026 no llegó).
    if (tocaResumenDiarioCron(ahora)) {
      const resumen = new Request("https://internal/api/cron/proveedores?etapa=resumen-diario", { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
      ctx.waitUntil(handler.fetch(resumen, env, ctx).then(async (res: Response) => console.log(`[cron] resumen-diario → ${res.status} ${await res.text()}`)));
    }

    // REQ-11691: cada hora (minuto 15), el único recordatorio de Mila a quien mandó el formulario y no abrió el WhatsApp.
    // La ruta no hace nada mientras RECORDATORIO_CONTACTO_ON sea false.
    if (ahora.getUTCMinutes() === 15) {
      const contacto = new Request("https://internal/api/cron/contacto", { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
      ctx.waitUntil(handler.fetch(contacto, env, ctx).then(async (res: Response) => console.log(`[cron] contacto → ${res.status} ${await res.text()}`)));
    }

    // REQ-3484: cada hora (minuto 30), aviso del día 5 y liberación de retenciones de tarjeta vencidas.
    // La ruta no hace nada mientras STRIPE_HOLD_ENABLED no sea "true".
    if (ahora.getUTCMinutes() === 30) {
      const retenciones = new Request("https://internal/api/cron/retenciones", { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
      ctx.waitUntil(handler.fetch(retenciones, env, ctx).then(async (res: Response) => console.log(`[cron] retenciones → ${res.status} ${await res.text()}`)));
    }

    // REQ-3416: una vez al día, catálogo de Big Bus por Ventrata OCTO. La ruta no hace nada mientras
    // BIGBUS_OCTO_ENABLED no sea "true". REQ-11051: ventana 12:20–12:50 UTC cada 10 min; la ruta corre hasta que sale bien.
    if (enVentanaBigBus(now)) {
      const bigbus = new Request("https://internal/api/cron/bigbus-sync", { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
      ctx.waitUntil(handler.fetch(bigbus, env, ctx).then(async (res: Response) => console.log(`[cron] bigbus-sync → ${res.status} ${await res.text()}`)));
    }
    // REQ-11427 / REQ-11033: cada 3 minutos (1, 4, 7…), traducciones de viajes y de tours de Tangol con Workers AI.
    // La ruta no hace nada mientras LOCALE_URLS_ENABLED no traiga «traducir-viajes» o «traducir-tours».
    if (tocaTraducciones(now)) {
      const traducciones = new Request("https://internal/api/cron/traducciones", { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
      ctx.waitUntil(handler.fetch(traducciones, env, ctx).then(async (res: Response) => console.log(`[cron] traducciones → ${res.status} ${await res.text()}`)));
    }
    // REQ-11519: cada 3 minutos (2, 5, 8…), descriptions propias de las fichas con Workers AI.
    // La ruta no hace nada mientras LOCALE_URLS_ENABLED no traiga «descripciones-propias».
    if (tocaCorrerDescripciones(now)) {
      const descripciones = new Request("https://internal/api/cron/descripciones", { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
      ctx.waitUntil(handler.fetch(descripciones, env, ctx).then(async (res: Response) => console.log(`[cron] descripciones → ${res.status} ${await res.text()}`)));
    }
    // REQ-11702: minutos 3, 6, 9… (sin el 0 ni el 30), descripciones largas de las fichas con reseñas, con Workers AI.
    // La ruta no hace nada mientras LOCALE_URLS_ENABLED no traiga «descripciones-largas».
    if (tocaCorrerLargas(now)) {
      const largas = new Request("https://internal/api/cron/descripciones-largas", { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
      ctx.waitUntil(handler.fetch(largas, env, ctx).then(async (res: Response) => console.log(`[cron] descripciones-largas → ${res.status} ${await res.text()}`)));
    }
    // REQ-12275: cada 10 minutos (5, 15, 25…), lo que escribió el guía en la conversación de las reservas en curso.
    if (ahora.getUTCMinutes() % 10 === 5) {
      const chat = new Request("https://internal/api/cron/conversaciones", { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
      ctx.waitUntil(handler.fetch(chat, env, ctx).then(async (res: Response) => console.log(`[cron] conversaciones → ${res.status} ${await res.text()}`)));
    }
    // Cada 5 minutos: recordatorios y reseña post-tour.
    if (new Date().getUTCMinutes() % 5 === 0) {
      const emails = new Request("https://internal/api/cron/booking-emails", {
        headers: { authorization: `Bearer ${env.CRON_SECRET}` },
      });
      ctx.waitUntil(
        handler.fetch(emails, env, ctx).then(async (res: Response) => {
          console.log(`[cron] booking-emails → ${res.status} ${await res.text()}`);
        })
      );
    }
  },
};
