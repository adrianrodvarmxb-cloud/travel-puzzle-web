import { pedidoDePregunta, yaRespondido } from "./ya-respondido"; // REQ-11287
// Puro · REQ-10648: preguntas abiertas por proveedor (plan REQ-3457, G1-A, G2-A, G3-A, G4-A, PO 14 nov 2026).
// Mila pide solo lo que falta, en el idioma del proveedor, en un solo correo con dos secciones:
// arriba, hasta 5 puntos agrupados por tema (lo que desbloquea vender); abajo, «Para cerrar el alta» en 2 o 3 líneas.
// Sin red, sin base, sin reloj: el día de hoy entra por parámetro (INC-001). Nunca montos ni datos fiscales.

export type Idioma = "es" | "en";
/** Los temas que desbloquean vender van arriba; `alta` va abajo. */
export type Tema = "tarifas" | "calendario" | "pago" | "cancelacion" | "alta";

export interface Pregunta {
  id: string;
  tema: Tema;
  es: string;
  en: string;
  /** Folio del tablero que la originó, si lo hay. */
  req: string | null;
  /** Día en que se abrió (AAAA-MM-DD). */
  desde: string;
  /** Día en que se cerró, o null si sigue abierta. Cerrar no borra: queda el historial (G3). */
  cerrada: string | null;
}

export interface Recordatorio {
  /** Hasta 5 puntos, uno por tema, en el orden tarifas → calendario → pago → cancelación. */
  arriba: string[];
  /** «Para cerrar el alta»: preguntas de alta propias y la lista genérica, en 2 o 3 líneas. */
  cierre: string[];
}

const ORDEN_VENTA: Tema[] = ["tarifas", "calendario", "pago", "cancelacion"];
const MAX_ARRIBA = 5;
const MAX_CIERRE = 3;

const ETIQUETA: Record<Idioma, Record<Tema, string>> = {
  es: { tarifas: "Tarifas", calendario: "Calendario", pago: "Pago", cancelacion: "Cancelación", alta: "Para cerrar el alta" },
  en: { tarifas: "Rates", calendario: "Calendar", pago: "Payment", cancelacion: "Cancellation", alta: "To complete onboarding" },
};

const texto = (p: Pregunta, idioma: Idioma) => (idioma === "en" ? p.en : p.es).trim();

// REQ-10648: solo las que siguen sin cerrar, en el orden en que se abrieron.
export function abiertas(preguntas: readonly Pregunta[]): Pregunta[] {
  return preguntas.filter((p) => !p.cerrada).slice().sort((a, b) => (a.desde < b.desde ? -1 : a.desde > b.desde ? 1 : 0));
}

// REQ-10648 (G3-A): cerrar marca la fecha; no borra ni reordena. Un id desconocido no cambia nada.
export function cerrar(preguntas: readonly Pregunta[], id: string, hoyIso: string): Pregunta[] {
  return preguntas.map((p) => (p.id === id && !p.cerrada ? { ...p, cerrada: hoyIso } : p));
}

/** Une las preguntas de un tema en un solo punto: «Tarifas: a; b; c.» */
function puntoDeTema(tema: Tema, lista: Pregunta[], idioma: Idioma): string {
  const partes = lista.map((p) => texto(p, idioma)).filter(Boolean);
  const cuerpo = partes.map((t) => t.replace(/\.$/, "")).join("; ");
  return `${ETIQUETA[idioma][tema]}: ${cuerpo}.`;
}

/**
 * REQ-10648: el texto del recordatorio. Arriba, un punto por tema de venta con todas sus preguntas (máximo 5 puntos);
 * abajo, las preguntas de alta propias y la lista genérica (`alta`, ya en el idioma del proveedor), en 2 o 3 líneas.
 * Sin preguntas propias, el cierre sale igual que hoy: solo la lista de alta (caracterización, LSP).
 */
export function textoRecordatorio(d: { preguntas: readonly Pregunta[]; idioma: Idioma; alta: readonly string[] }): Recordatorio {
  const vivas = abiertas(d.preguntas);
  const arriba: string[] = [];
  for (const tema of ORDEN_VENTA) {
    const del = vivas.filter((p) => p.tema === tema);
    if (del.length && arriba.length < MAX_ARRIBA) arriba.push(puntoDeTema(tema, del, d.idioma));
  }
  const propiasAlta = vivas.filter((p) => p.tema === "alta").map((p) => texto(p, d.idioma)).filter(Boolean);
  const cierre = [...propiasAlta, ...d.alta.map((t) => t.trim()).filter(Boolean)].slice(0, MAX_CIERRE);
  return { arriba, cierre };
}

export interface CandidatoCorreo {
  proveedorId: string;
  /** Correo del contacto, tal cual; se compara sin mayúsculas ni espacios. */
  contacto: string;
  /** Último día en que se le escribió a esa persona (AAAA-MM-DD), o null. */
  ultimoCorreoAlContacto: string | null;
}

export interface CorreoPorContacto {
  contacto: string;
  /** Un apartado por proveedor, en el orden en que llegaron. */
  proveedores: string[];
}

const clave = (correo: string) => correo.trim().toLowerCase();

/**
 * REQ-10648 (G4-A): una misma persona que representa a varios proveedores recibe UN solo correo con un apartado
 * por proveedor, y no más de uno al día. Si ya se le escribió hoy, no sale nada para ella.
 */
export function espaciarPorContacto(candidatos: readonly CandidatoCorreo[], hoyIso: string): CorreoPorContacto[] {
  const porContacto = new Map<string, CorreoPorContacto & { hoy: boolean }>();
  for (const c of candidatos) {
    const k = clave(c.contacto);
    if (!k) continue;
    const actual = porContacto.get(k) ?? { contacto: c.contacto.trim(), proveedores: [], hoy: false };
    if (c.ultimoCorreoAlContacto === hoyIso) actual.hoy = true;
    if (!actual.proveedores.includes(c.proveedorId)) actual.proveedores.push(c.proveedorId);
    porContacto.set(k, actual);
  }
  return [...porContacto.values()].filter((c) => !c.hoy).map(({ contacto, proveedores }) => ({ contacto, proveedores }));
}

/** Lee la columna `preguntas` (JSON) con tolerancia: un registro malo se descarta, no tumba nada (ISO 25010). */
export function leerPreguntas(json: string | null | undefined): Pregunta[] {
  if (!json) return [];
  let crudo: unknown;
  try {
    crudo = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(crudo)) return [];
  const temas: Tema[] = ["tarifas", "calendario", "pago", "cancelacion", "alta"];
  return crudo.filter((x): x is Pregunta => {
    if (!x || typeof x !== "object") return false;
    const o = x as Record<string, unknown>;
    return typeof o.id === "string" && o.id.length > 0 && temas.includes(o.tema as Tema) && typeof o.es === "string" &&
      typeof o.en === "string" && typeof o.desde === "string" && (o.cerrada === null || typeof o.cerrada === "string") &&
      (o.req === null || typeof o.req === "string");
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// REQ-10811 (plan REQ-3457 §2 y G3-A, PO 12 nov 2026: «Mila propone, tú cierras»): Mila lee la respuesta del proveedor y
// PROPONE al PO qué preguntas parecen contestadas y cuáles siguen abiertas. Nunca cierra nada sola: un «sí» suelto o un
// adjunto sin texto no proponen ningún cierre. Puro: sin red, sin base, sin reloj.
// ---------------------------------------------------------------------------------------------------------------------

export interface PropuestaCierre {
  /** Preguntas abiertas que la respuesta parece contestar (propuesta; el PO o el agente las cierran). */
  contestadas: Pregunta[];
  /** Preguntas abiertas que la respuesta no contesta del todo (incluye las «a medias»). */
  abiertas: Pregunta[];
  /** REQ-11287: de las abiertas, las que la respuesta toca solo en parte o deja para después. */
  aMedias?: Pregunta[];
}

/**
 * REQ-10811 (G3-A): Mila propone qué preguntas abiertas parecen contestadas. No modifica las preguntas: proponer no es cerrar.
 * REQ-11287: usa la matriz «ya respondido» (ya-respondido.ts), conservadora: una pregunta solo «parece contestada» si la
 * respuesta habla de su tema de fondo (póliza, Anexo 4, Navidad, fotos…) y trae sus términos; ante la duda queda abierta.
 * Corrige el falso positivo del 11 dic (Exotic): «Sri Lanka» en común no contesta Navidad, Kandy ni fotos.
 */
export function proponerCierres(preguntas: readonly Pregunta[], respuesta: string): PropuestaCierre {
  const vivas = abiertas(preguntas);
  const ev = yaRespondido(vivas.map((p) => ({ ...pedidoDePregunta(p), desde: undefined })), [{ direccion: "entrada", fecha: "", texto: respuesta }]);
  const estado = new Map(ev.map((e) => [e.pedido.id, e.estado]));
  const contestadas = vivas.filter((p) => estado.get(p.id) === "contestado");
  const quedan = vivas.filter((p) => estado.get(p.id) !== "contestado");
  const aMedias = vivas.filter((p) => estado.get(p.id) === "a_medias");
  return { contestadas, abiertas: quedan, aMedias };
}

/** Palabras que no distinguen una pregunta de otra (es/en). */
const VACIAS = new Set([
  "para", "como", "cual", "cuales", "cuanto", "cuanta", "cuantos", "cuantas", "donde", "cuando", "quien", "desde", "hasta", "sobre",
  "entre", "este", "esta", "estos", "estas", "ese", "esa", "esos", "esas", "con", "sin", "por", "que", "los", "las", "del", "una", "uno",
  "unos", "unas", "the", "and", "for", "with", "from", "into", "that", "this", "these", "those", "what", "which", "when", "where",
  "who", "how", "much", "many", "your", "our", "you", "are", "is", "of", "to", "in", "on", "at", "do", "does", "have", "has",
  "year", "ano", "dias", "days", "fecha", "fechas", "date", "dates", "cuesta", "cost", "costs",
  "its", "was", "not", "but", "all", "any", "per", "dia", "mas", "muy", "hay", "ser", "son", "nos", "les", "sus", "aun", "asi",
]);

const normalizar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** Raíz tosca: quita plural y terminación común para que «niños» case con «niño» y «dates» con «date». */
const raiz = (w: string) => w.replace(/(es|s)$/, "").replace(/(cion|tion|ing|ed|mente)$/, "");

/** Términos clave de una pregunta: palabras de 3+ letras que no sean vacías (así cuentan «Eid», «PDF», «USD», «RNT»), sin repetir. */
function terminos(texto: string): string[] {
  const vistos = new Set<string>();
  for (const w of normalizar(texto).split(/[^a-z0-9]+/)) {
    if (w.length < 3 || VACIAS.has(w)) continue;
    vistos.add(raiz(w));
  }
  return [...vistos];
}

/** Cuántos términos de la pregunta aparecen en la respuesta (por raíz, en cualquier idioma de la pregunta). */
function coincidencias(p: Pregunta, raicesRespuesta: Set<string>): number {
  const propios = new Set([...terminos(p.es), ...terminos(p.en)]);
  let n = 0;
  for (const r of propios) if (raicesRespuesta.has(r)) n++;
  return n;
}

/**
 * LEGACY (REQ-11287): heurística original, reemplazada por `proponerCierres` (dio el falso positivo del 11 dic con Exotic).
 * Se conserva sin uso para poder volver a ella (regla «no borrar código»).
 * REQ-10811 (G3-A): una pregunta abierta «parece contestada» si la respuesta trae al menos 2 de sus términos clave
 * (o todos, cuando tiene menos de 2). Compara contra el texto en español y en inglés de la pregunta, así que vale para
 * una respuesta en cualquiera de los dos idiomas. No modifica las preguntas: proponer no es cerrar.
 */
export function proponerCierresV1(preguntas: readonly Pregunta[], respuesta: string): PropuestaCierre {
  const vivas = abiertas(preguntas);
  const raices = new Set(terminos(respuesta));
  const contestadas: Pregunta[] = [];
  const quedan: Pregunta[] = [];
  for (const p of vivas) {
    const total = new Set([...terminos(p.es), ...terminos(p.en)]).size;
    const n = coincidencias(p, raices);
    const umbral = Math.min(2, total);
    (total > 0 && n >= umbral ? contestadas : quedan).push(p);
  }
  return { contestadas, abiertas: quedan };
}

const lista = (ps: Pregunta[]) => ps.map((p) => `- ${p.es.trim().replace(/\.$/, "")}`).join("\n");

/**
 * LEGACY (REQ-11421): sin uso mientras `LEGACY_AVISO_PROPUESTA_CIERRE = false` (entrante.ts); el aviso nuevo es `avisoRespuesta`
 * (lib/aviso-respuesta.ts). Se conserva para poder volver a él (regla «no borrar código»).
 * REQ-10811: el aviso al PO (siempre en español: es para Adri), corto para WhatsApp. Lista lo que parece contestado y lo
 * que sigue abierto y recuerda que nadie las cierra solo (G3-A): se cierran en la ficha del proveedor.
 */
export function textoPropuestaCierre(d: { proveedor: string; asunto: string; propuesta: PropuestaCierre; loQueDijo?: string /* REQ-11287 (A6) */ }): string {
  const { contestadas, abiertas: quedan } = d.propuesta;
  const medias = new Set((d.propuesta.aMedias ?? []).map((p) => p.id));
  // REQ-11287: lo que se contestó solo en parte se marca, para que el PO no lo dé por cerrado.
  const listaAbiertas = quedan.map((p) => `- ${p.es.trim().replace(/\.$/, "")}${medias.has(p.id) ? " (a medias)" : ""}`).join("\n");
  const partes = [`Respondió ${d.proveedor} («${d.asunto.trim()}»).`];
  partes.push(contestadas.length ? `Parecen contestadas:\n${lista(contestadas)}` : "Ninguna parece contestada todavía.");
  partes.push(quedan.length ? `Siguen abiertas:\n${listaAbiertas}` : "No queda ninguna pregunta abierta.");
  // REQ-11287, regla A6: el último mensaje es del proveedor, así que no hay recordatorio; el PO ve lo que dijo.
  const dijo = d.loQueDijo?.trim();
  if (dijo) partes.push(`Lo que dijo:\n${dijo.length > 400 ? `${dijo.slice(0, 400).trimEnd()}…` : dijo}`);
  partes.push("Es una propuesta: nadie las cierra solo. Revísalas en la ficha del proveedor.");
  return partes.join("\n\n");
}
