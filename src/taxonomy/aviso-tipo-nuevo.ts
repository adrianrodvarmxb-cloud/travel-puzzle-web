// I/O · manda al PO el aviso de tipos nuevos (REQ-10730, regla REQ-10698). Recibe los canales por parámetro; nunca los importa.
import { leerDestinos } from "../proveedores/lib/destinos-po"; // REQ-11234
// Todo tras `AVISO_TIPO_NUEVO_ENABLED` (REQ-10731): apagada, solo deja constancia en el log y no manda nada.
import { textoAvisoTipoNuevo, type TipoNuevo } from "./lib/tipo-nuevo";
import { opcionesTipo, textoDecisionTipo, type OpcionTipo } from "../proveedores/lib/decision-tipo"; // REQ-11594
import { categoriasDeMapeo } from "../proveedores/decision-tipo"; // REQ-11594
import { CODIGOS_TANGOL } from "../tangol/lib/taxonomia"; // REQ-11594: sugerir primero las del mismo tipo

export interface DepsAvisoTipoNuevo {
  encendido: boolean;
  hoy: string;
  /** Correo al PO (Resend). Sin canal configurado, se omite y se dice en el resultado. */
  correo?: (c: { asunto: string; texto: string }) => Promise<void>;
  /** WhatsApp al PO por el puente de Mila (REQ-1663). Sin canal configurado, se omite. */
  whatsapp?: (texto: string, opciones?: OpcionTipo[]) => Promise<void>;
  /** REQ-11594: categorías sugeridas de cada tipo (lista de WhatsApp). Sin esto, el WhatsApp sale como hoy (un solo texto). */
  opciones?: (t: TipoNuevo) => OpcionTipo[];
  log?: (linea: string) => void;
}

export interface ResultadoAviso { tipos: number; canales: string[]; omitidos: string[]; errores: string[] }

// REQ-10730, REQ-10731
export async function avisarTipoNuevo(tipos: readonly TipoNuevo[], deps: DepsAvisoTipoNuevo): Promise<ResultadoAviso> {
  const log = deps.log ?? (() => {});
  const r: ResultadoAviso = { tipos: tipos.length, canales: [], omitidos: [], errores: [] };
  if (tipos.length === 0) return r;
  const aviso = textoAvisoTipoNuevo(tipos, { hoy: deps.hoy });
  if (!deps.encendido) {
    log(`AVISO_TIPO_NUEVO_ENABLED apagada: no se manda el aviso de ${tipos.length} tipo(s) nuevo(s). Asunto que saldría: ${aviso.asunto}`);
    r.omitidos.push("bandera apagada");
    return r;
  }
  const canales: [string, (() => Promise<void>) | undefined][] = [
    ["correo", deps.correo && (() => deps.correo!({ asunto: aviso.asunto, texto: aviso.texto }))],
    ["whatsapp", deps.whatsapp && (() => (deps.opciones ? whatsappConDecisiones(tipos, deps.whatsapp!, deps.opciones) : deps.whatsapp!(aviso.whatsapp)))],
  ];
  for (const [nombre, manda] of canales) {
    if (!manda) { r.omitidos.push(`${nombre} sin configurar`); continue; }
    try { await manda(); r.canales.push(nombre); }
    catch (e) { r.errores.push(`${nombre}: ${e instanceof Error ? e.message : String(e)}`); }
  }
  return r;
}

/** REQ-11594: una decisión por tipo (máx. 5, con su lista de categorías); si hay más, una línea que remite al correo. */
export const MAX_DECISIONES_WA = 5;
async function whatsappConDecisiones(tipos: readonly TipoNuevo[], manda: NonNullable<DepsAvisoTipoNuevo["whatsapp"]>, opciones: (t: TipoNuevo) => OpcionTipo[]) {
  for (const t of tipos.slice(0, MAX_DECISIONES_WA)) {
    const o = opciones(t);
    await manda(textoDecisionTipo(t), o.length ? o : undefined);
  }
  if (tipos.length > MAX_DECISIONES_WA) await manda(`Hay ${tipos.length - MAX_DECISIONES_WA} tipos nuevos más; van en el correo y te llegan con botones en la siguiente corrida.`);
}

/** Canales reales desde el entorno (Actions o Worker). Sin variables, sin canal: el aviso se omite y queda en el log. */
// REQ-10730
/** REQ-11234: correos del PO cuando no hay AVISO_PO_EMAIL (los mismos de las copias de proveedores). */
export const AVISO_PO_POR_DEFECTO = ["adrianrodvar@travelpuzzle.com.mx", "claulet@travelpuzzle.com.mx"];

/** REQ-10744: lista de correos de `AVISO_PO_EMAIL` (separados por coma o punto y coma), sin vacíos ni repetidos. */
export function destinatarios(valor: string | undefined): string[] {
  return [...new Set((valor ?? "").split(/[,;]/).map((x) => x.trim().toLowerCase()).filter(Boolean))];
}

export function avisoTipoNuevoDeps(
  env: Record<string, string | undefined>,
  io: { fetch: typeof fetch; sendEmail: (o: { apiKey: string; fetch: typeof fetch }, e: { from: string; to: string; subject: string; text: string; html: string }) => Promise<string>; hoy?: string; log?: (l: string) => void },
): DepsAvisoTipoNuevo {
  const encendido = env.AVISO_TIPO_NUEVO_ENABLED === "true";
  // REQ-11234 (PO, 11-12-2026): sin AVISO_PO_EMAIL (el Worker no lo tiene y no admite variables nuevas), van a Adri y Claudia.
  const destinos = destinatarios(env.AVISO_PO_EMAIL).length ? destinatarios(env.AVISO_PO_EMAIL) : AVISO_PO_POR_DEFECTO;
  const correo = env.RESEND_API_KEY
    ? async (c: { asunto: string; texto: string }) => {
        // REQ-10744: varios destinatarios separados por coma; uno por envío, y uno que falla no detiene a los demás.
        const r = await Promise.allSettled(destinos.map((to) =>
          io.sendEmail({ apiKey: env.RESEND_API_KEY!, fetch: io.fetch }, { from: env.AVISO_FROM ?? "Travel Puzzle <no-reply@travelpuzzle.com.mx>", to, subject: c.asunto, text: c.texto, html: "" })));
        const fallos = r.filter((x) => x.status === "rejected").length;
        if (fallos > 0) io.log?.(`[aviso-tipo-nuevo] correo: ${fallos} de ${destinos.length} destinatarios fallaron`);
        if (fallos === destinos.length) throw new Error("el correo falló para todos los destinatarios");
      }
    : undefined;
  // REQ-11234: a todos los números del PO (antes de «|» en RESUMEN_DESTINOS); uno que rebota no detiene a los demás.
  const numeros = env.AVISO_PO_WHATSAPP ? [env.AVISO_PO_WHATSAPP] : leerDestinos(env.RESUMEN_DESTINOS).po;
  const whatsapp = env.MILA_AVISOS_URL && numeros.length
    ? async (texto: string, opciones?: OpcionTipo[]) => {
        const r = await Promise.allSettled(numeros.map(async (numero) => {
          const res = await io.fetch(env.MILA_AVISOS_URL!, { method: "POST", headers: { authorization: `Bearer ${env.MILA_AVISOS_SECRET ?? ""}`, "content-type": "application/json" },
            body: JSON.stringify({ negocio: "travel-puzzle", numero, texto, plantilla: "resumen_proveedores", ...(opciones?.length ? { opciones } : {}) /* REQ-11594 */ }) });
          if (!res.ok) throw new Error(`avisos ${res.status}`);
        }));
        if (r.every((x) => x.status === "rejected")) throw new Error("avisos: falló para todos los números");
      }
    : undefined;
  // REQ-11594: categorías del mapeo del proveedor; en Tangol primero las de su mismo TypeCode.
  const opciones = (t: TipoNuevo) => { const cats = categoriasDeMapeo(t.proveedor); return cats ? opcionesTipo(t, cats, t.proveedor === "tangol" ? CODIGOS_TANGOL : undefined) : []; };
  return { encendido, hoy: io.hoy ?? new Date().toISOString().slice(0, 10), correo, whatsapp, opciones, log: io.log };
}
