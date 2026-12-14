// Puro · REQ-11287: matriz «ya respondido» (método de Adri: tangol.md §6.2, fantastica-china.md §6.2 y metodo-legal-y-formatos.md
// B2, A6 y A7). Por cada cosa que pedimos, decide si el proveedor la contestó, la contestó a medias o no la contestó.
// Heurística CONSERVADORA: ante la duda, «sin_contestar» (o «a_medias»), nunca «contestado»: es mejor repetir un punto o
// preguntarle al PO que dar por respondido algo que no lo está (falso positivo del 11 dic con Exotic Escapes).
// Sin red, sin base, sin reloj.
import type { Pregunta } from "./preguntas";

export type EstadoPedido = "contestado" | "a_medias" | "sin_contestar";

/** Algo que pedimos: una pregunta de la ficha o un punto numerado de nuestro correo. */
export interface Pedido {
  id: string;
  /** El texto del pedido en uno o más idiomas (se compara contra todos). */
  textos: string[];
  /** Día desde el que se pidió (AAAA-MM-DD); las respuestas anteriores no cuentan. */
  desde?: string;
}

/** Un mensaje del hilo (ProveedorMensaje). `tipo` filtra lo que no es una respuesta real. */
export interface MensajeHilo {
  direccion: "entrada" | "salida";
  fecha: string;
  texto: string;
  tipo?: string;
}

export interface Evaluacion {
  pedido: Pedido;
  estado: EstadoPedido;
  /** Por qué, en español, para el PO. */
  motivo: string;
}

/** Palabras que no distinguen un pedido de otro (es/en), además de las de 1-2 letras, los números y los meses. */
const VACIAS = new Set([
  "para", "como", "cual", "cuales", "cuanto", "cuanta", "cuantos", "cuantas", "donde", "cuando", "quien", "desde", "hasta", "sobre",
  "entre", "este", "esta", "estos", "estas", "ese", "esa", "esos", "esas", "con", "sin", "por", "que", "los", "las", "del", "una", "uno",
  "unos", "unas", "the", "and", "for", "with", "from", "into", "that", "this", "these", "those", "what", "which", "when", "where",
  "who", "how", "much", "many", "your", "our", "you", "are", "is", "of", "to", "in", "on", "at", "do", "does", "have", "has",
  "year", "ano", "dias", "days", "fecha", "fechas", "date", "dates", "cuesta", "cost", "costs",
  "its", "was", "not", "but", "all", "any", "per", "dia", "mas", "muy", "hay", "ser", "son", "nos", "les", "sus", "aun", "asi",
  // Genéricas que salen en casi cualquier respuesta y por sí solas no contestan nada (falso positivo del 11 dic).
  "valid", "vigente", "vigencia", "new", "nuevo", "nueva", "nuevos", "nuevas", "please", "favor", "find", "attached", "adjunto", "adjunta",
  "send", "enviar", "share", "compartir", "will", "would", "can", "could", "also", "tambien", "use", "uso", "them", "they", "their",
  "after", "before", "despues", "antes", "until", "current", "actual", "one", "dear", "estimado", "estimada", "regards", "saludos", "gracias", "thanks",
  "jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec", "ene", "abr", "ago", "dic",
  "january", "february", "march", "april", "june", "july", "august", "september", "october", "november", "december",
  "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
]);

/**
 * Anclas: el tema de fondo de un pedido. Si el pedido toca un ancla y la respuesta no la menciona, NO está contestado,
 * aunque compartan otras palabras («Sri Lanka», «tarifas»). Cada grupo junta sinónimos en español y en inglés.
 */
const ANCLAS: { id: string; re: RegExp }[] = [
  { id: "poliza", re: /\b(poliza|insurance|seguro|liability|responsabilidad civil)\b/ },
  { id: "navidad", re: /\b(navidad|christmas|xmas|ano nuevo|new year|fin de ano|nochevieja|gala)\b/ },
  { id: "fotos", re: /\b(fotos?|photos?|photographs?|imagenes|images|wetransfer)\b/ },
  { id: "poder", re: /\b(poder notarial|poder legal|power of attorney|resolucion del consejo|board resolution|resolution|faculta|authoris|authoriz)/ },
  { id: "identificacion", re: /\b(identificacion|pasaporte|passport|id card|identity)\b/ },
  { id: "domicilio", re: /\b(domicilios?|address(es)?|direccion fiscal)\b/ },
  { id: "cuenta", re: /\b(cuenta bancaria|bank|banco|ifsc|swift|iban|clabe)\b/ },
  { id: "membretada", re: /\b(membretad[ao]|letterhead)\b/ },
  { id: "asistencia", re: /\b(asistencia|emergency|emergencia|assistance)\b/ },
  { id: "cancelacion", re: /\b(cancelacion|cancellation|cancel|reembolso|refund)\b/ },
  { id: "factura", re: /\b(factura|invoice|facturacion|billing)\b/ },
  { id: "eid", re: /\beid\b/ },
];
/** «Anexo 4», «Annex 4», «Annexure 4»: el número cuenta; «Anexo 2» no contesta «Anexo 4». */
const ANEXO = /\b(?:anexo|annex|annexure|appendix)\s*(\d+(?:-[a-z])?)/g;

/** Señales de que la respuesta deja el punto para después: lo marcan «a medias». */
const APLAZA = /\b(soon|shortly|later|will (send|share|revert|check|update|confirm)|next week|we are (checking|working)|in process|pending|pronto|mas adelante|enviaremos|mandaremos|compartiremos|estamos (revisando|trabajando)|pendiente|en proceso|lo reviso|lo revisamos)\b/;

const normalizar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** Raíz tosca: quita plural y terminación común («niños»→«nino», «dates»→«date»). */
const raiz = (w: string) => w.replace(/(es|s)$/, "").replace(/(cion|tion|ing|ed|mente)$/, "");

/** Términos clave: palabras de 3+ letras, sin números ni vacías, por raíz y sin repetir. */
export function terminos(texto: string): string[] {
  const vistos = new Set<string>();
  for (const w of normalizar(texto).split(/[^a-z0-9]+/)) {
    if (w.length < 3 || /^\d+$/.test(w) || VACIAS.has(w)) continue;
    const r = raiz(w);
    if (!VACIAS.has(r)) vistos.add(r);
  }
  return [...vistos];
}

function anclasDe(texto: string): Set<string> {
  const t = normalizar(texto);
  const out = new Set<string>();
  for (const a of ANCLAS) if (a.re.test(t)) out.add(a.id);
  for (const m of t.matchAll(ANEXO)) out.add(`anexo-${m[1]}`);
  return out;
}

/** Evalúa un pedido contra UNA respuesta. */
function contra(p: Pedido, respuesta: string): { estado: EstadoPedido; motivo: string } {
  if (!respuesta.trim() || !p.textos.some((t) => terminos(t).length)) return { estado: "sin_contestar", motivo: "la respuesta no trae nada que lo conteste" };
  // Anclas: el tema de fondo debe aparecer en la respuesta. Basta con que una de las anclas del pedido falte.
  const pide = new Set(p.textos.flatMap((x) => [...anclasDe(x)]));
  const trae = anclasDe(respuesta);
  const faltan = [...pide].filter((a) => !trae.has(a));
  if (faltan.length) return { estado: "sin_contestar", motivo: `la respuesta no habla de ${faltan.join(", ")}` };
  // Se mide contra cada idioma del pedido por separado (el español y el inglés no se suman) y vale el que mejor cubra.
  const suyas = new Set(terminos(respuesta));
  let cubre = false, n = 0, total = 0;
  for (const t of p.textos) {
    const suyos = terminos(t);
    if (!suyos.length) continue;
    const k = suyos.filter((r) => suyas.has(r)).length;
    // Igual que REQ-10811: 2 términos (o todos, si el pedido tiene menos de 2). Además, en pedidos largos, al menos la
    // mitad: dos palabras sueltas en común («Sri Lanka») no contestan un pedido de seis.
    const ok = k >= Math.min(2, suyos.length) && (suyos.length < 4 || k / suyos.length >= 0.5);
    if (ok && !cubre) { cubre = true; n = k; total = suyos.length; }
    else if (!cubre && k > n) { n = k; total = suyos.length; }
  }
  if (n === 0) return { estado: "sin_contestar", motivo: "la respuesta no toca el tema" };
  if (!cubre) return { estado: "a_medias", motivo: `toca el tema solo en parte (${n} de ${total} términos)` };
  if (APLAZA.test(normalizar(respuesta))) return { estado: "a_medias", motivo: "lo deja para después" };
  return { estado: "contestado", motivo: pide.size ? "habla del tema y trae lo pedido" : "trae los términos de lo pedido" };
}

const RANGO: Record<EstadoPedido, number> = { sin_contestar: 0, a_medias: 1, contestado: 2 };
/** Tipos de mensaje que no son una respuesta del proveedor (REQ-1565, REQ-11022, REQ-11421: boletín). */
const NO_CUENTAN = new Set(["automatica", "rebote", "sospechoso", "boletin"]); // REQ-11421
const respuestas = (mensajes: readonly MensajeHilo[]) => mensajes.filter((m) => m.direccion === "entrada" && !NO_CUENTAN.has(m.tipo ?? ""));

/**
 * REQ-11287: la matriz pedido/respuesta. Cada pedido se evalúa contra cada mensaje del proveedor (posterior a `desde`) por
 * separado y se queda el mejor resultado; nunca se juntan palabras de dos correos distintos.
 */
export function yaRespondido(pedidos: readonly Pedido[], mensajes: readonly MensajeHilo[]): Evaluacion[] {
  const suyos = respuestas(mensajes);
  return pedidos.map((pedido) => {
    let mejor: { estado: EstadoPedido; motivo: string } = { estado: "sin_contestar", motivo: "no ha contestado después de pedirlo" };
    for (const m of suyos) {
      if (pedido.desde && m.fecha.slice(0, 10) < pedido.desde.slice(0, 10)) continue;
      const e = contra(pedido, m.texto);
      if (RANGO[e.estado] > RANGO[mejor.estado]) mejor = e;
    }
    return { pedido, ...mejor };
  });
}

/** REQ-11287: lo que el recordatorio repite: solo «sin contestar» y «a medias», en el orden en que se pidieron. */
export const porRepetir = (ev: readonly Evaluacion[]): Evaluacion[] => ev.filter((e) => e.estado !== "contestado");

/** Una pregunta de la ficha como pedido (texto en español y en inglés). */
export const pedidoDePregunta = (p: Pregunta): Pedido => ({ id: p.id, textos: [p.es, p.en].filter((t) => t.trim()), desde: p.desde });

/**
 * REQ-11287: los puntos numerados de uno de nuestros correos («1. …», «2) …»), como pedidos. Solo líneas que empiezan con
 * número; sin numeración no hay pedidos (no se adivina).
 */
export function pedidosDeCorreo(texto: string, desde?: string): Pedido[] {
  const out: Pedido[] = [];
  for (const linea of texto.split(/\r?\n/)) {
    const m = /^\s*(?:>\s*)*(\d{1,2})[.)]\s+(.{3,})$/.exec(linea);
    if (m) out.push({ id: `punto-${m[1]}`, textos: [m[2].trim()], desde });
  }
  return out;
}

export type ReglaA6 = { recordar: true } | { recordar: false; fecha: string; loQueDijo: string };

/**
 * REQ-11287, regla A6 (metodo-legal-y-formatos.md §4): si el último mensaje del hilo es del proveedor y no tiene respuesta
 * nuestra, no hay recordatorio: se le avisa al PO con lo que dijo. Las respuestas automáticas, rebotes y correos
 * sospechosos no cuentan como mensaje del proveedor. Sin mensajes, no hay nada que impida el recordatorio.
 */
export function reglaA6(mensajes: readonly MensajeHilo[]): ReglaA6 {
  const reales = mensajes.filter((m) => !NO_CUENTAN.has(m.tipo ?? "")).slice().sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha));
  const ultimo = reales[reales.length - 1];
  if (!ultimo || ultimo.direccion === "salida") return { recordar: true };
  return { recordar: false, fecha: ultimo.fecha, loQueDijo: ultimo.texto.trim() };
}

/** REQ-11287: el aviso al PO de la regla A6 (en español, corto para WhatsApp). */
export function textoAvisoA6(d: { proveedor: string; fecha: string; loQueDijo: string; motivo?: string }): string {
  const dijo = d.loQueDijo.length > 400 ? `${d.loQueDijo.slice(0, 400).trimEnd()}…` : d.loQueDijo;
  return [`${d.proveedor} contestó el ${d.fecha.slice(0, 10)} y no le hemos respondido.`, d.motivo ?? "No le mando recordatorio: hay algo que contestar.",
    `Lo que dijo:\n${dijo || "(sin texto; revisa los adjuntos)"}`].join("\n\n");
}
