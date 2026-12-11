// Puro · REQ-11296 (PO, 11-12-2026: Mila «también debe usar la información del Archivo de proveedores y actualizarlo cada
// vez que toque un proveedor»). Lee el expediente de proveedor (`<slug>-expediente-<fecha>.md`, plantilla REQ-10690 de 12
// secciones) que la tarea diaria del Proyecto sube a R2 privado, y arma la bitácora de solo agregar que Mila escribe al
// tocar un proveedor. Sin red, sin base, sin reloj.
import { revisarSeguimiento } from "./metodo-seguimiento";

/** Prefijo único en R2 (bucket privado travel-puzzle-raw). Nada fuera de él se lee ni se escribe desde aquí. */
export const PREFIJO_EXPEDIENTES = "proveedores/expedientes/";
const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

// REQ-11296
export const slugValido = (slug: string): boolean => SLUG.test(slug ?? "");
export const claveExpediente = (slug: string) => `${PREFIJO_EXPEDIENTES}${slug}.md`;
export const claveBitacora = (slug: string) => `${PREFIJO_EXPEDIENTES}${slug}.bitacora.md`;

export interface Seccion { numero: number | null; titulo: string; texto: string }
export interface Expediente {
  proveedor: string;
  /** Lo que el encabezado dice después de «Última actualización:», si lo trae. */
  ultimaActualizacion?: string;
  secciones: Seccion[];
  /** Idioma de los correos con el proveedor, si el expediente lo dice («Idioma: inglés»). */
  idioma?: "es" | "en";
  /** Contacto principal (primer contacto de la sección 2 con correo). */
  contacto?: { nombre?: string; correo?: string };
  /** «Saludo:» explícito o, si no, el que sale del nombre del contacto y el idioma. */
  saludo?: string;
  /** Correos que el expediente marca «en copia» / «Copias:» (sin el contacto principal). */
  copias: string[];
  /** Lo que el proveedor ya entregó o respondió (para no preguntarlo de nuevo). */
  entregado: string[];
  /** Pendientes de la sección 10 que no están cerrados, hechos ni cumplidos. */
  pendientes: string[];
  /** Primera línea del historial de cambios (sección 12; lo más nuevo va arriba). */
  ultimaEntrada?: string;
}

const limpiar = (s: string) => s.replace(/\*\*|__|`/g, "").replace(/\\([[\]_*])/g, "$1").replace(/\s+/g, " ").trim();
const corto = (s: string, n = 140) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`);
const CORREO = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const TIENE_CORREO = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const quitarAcentos = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Renglones de lista (viñeta o número) de un texto, ya sin marca; un renglón con sangría se pega al anterior. */
export function elementos(texto: string): string[] {
  const out: string[] = [];
  for (const linea of texto.split("\n")) {
    const m = /^(\s*)(?:[-*+]|\d+[a-z]?[.)])\s+(.*)$/.exec(linea);
    if (m && m[1].length < 2) out.push(m[2]);
    else if (out.length && linea.trim()) out[out.length - 1] += ` ${linea.trim().replace(/^(?:[-*+]|\d+[a-z]?[.)])\s+/, "")}`;
  }
  return out.map((x) => x.trim()).filter(Boolean);
}

/** Busca la sección por número de la plantilla o, si el expediente la numeró distinto, por palabras de su título. */
function seccion(e: Pick<Expediente, "secciones">, numero: number, palabras: RegExp): Seccion | undefined {
  return e.secciones.find((s) => palabras.test(quitarAcentos(s.titulo))) ?? e.secciones.find((s) => s.numero === numero);
}

const CERRADO = /^(?:~~|cerrad[oa]|cumplid[oa]|hech[oa]|resuelt[oa]|listo|done|closed)\b/i;
const ENTREGA = /(?<!\p{L})(?:recibid[oa]s?|entreg[oó]|entregaron|mand[oó]|mandaron|respondi[oó]|contest[oó]|confirm[oó]|confirmaron|envi[oó]|enviaron)(?!\p{L})/iu;
const NUESTRO = /\b(?:el PO|Adri[aá]n|Claudia|nosotros|nuestro|nuestra|Mila)\b\s+(?:envi|mand|respondi|contest)/i;

/** REQ-11296: separa el expediente por secciones y saca lo que usa el seguimiento. Nunca lanza. */
export function parsearExpediente(md: string): Expediente {
  const lineas = String(md ?? "").replace(/\r\n/g, "\n").split("\n");
  const titulo = lineas.find((l) => /^#\s+/.test(l)) ?? "";
  const proveedor = limpiar(titulo.replace(/^#\s+/, "").replace(/^Expediente de proveedor\s*[—–-]\s*/i, ""));
  const secciones: Seccion[] = [];
  const encabezado: string[] = [];
  let actual: Seccion | null = null;
  for (const l of lineas) {
    const h = /^##\s+(?:(\d+)[.)]?\s+)?(.+?)\s*$/.exec(l);
    if (h && !/^###/.test(l)) { actual = { numero: h[1] ? Number(h[1]) : null, titulo: limpiar(h[2]), texto: "" }; secciones.push(actual); continue; }
    if (actual) actual.texto += `${l}\n`; else if (!/^#\s+/.test(l)) encabezado.push(l);
  }
  const cabeza = encabezado.join("\n");
  const e: Expediente = { proveedor, secciones, copias: [], entregado: [], pendientes: [] };
  const ult = /[ÚU]ltima actualizaci[óo]n:\s*\**\s*([^.(\n]+)/i.exec(cabeza);
  if (ult) e.ultimaActualizacion = limpiar(ult[1]);

  // Idioma: solo si el expediente lo dice en una línea «Idioma…: …».
  const idioma = /idioma[^:\n]*:\s*\**\s*(espa[ñn]ol|ingl[ée]s|english|spanish|es|en)\b/i.exec(md ?? "");
  if (idioma) e.idioma = /^(ingl|english|en$)/i.test(idioma[1]) ? "en" : "es";

  // Contacto: el primer renglón de la sección 2 con correo; el nombre va entre «:» y la primera coma o el correo.
  const contactos = seccion(e, 2, /contactos?/);
  const lista2 = contactos ? elementos(contactos.texto).map(limpiar) : [];
  const principal = lista2.find((x) => TIENE_CORREO.test(x));
  if (principal) {
    const correo = principal.match(CORREO)?.[0];
    const resto = principal.includes(":") ? principal.slice(principal.indexOf(":") + 1) : principal;
    const nombre = limpiar(resto.split(/[,(]/)[0].replace(CORREO, "")).replace(/[.;]$/, "");
    e.contacto = { ...(nombre && !nombre.includes("@") && { nombre }), ...(correo && { correo: correo.toLowerCase() }) };
  }
  const saludo = /saludo:\s*\**\s*«?([^»\n*]+)»?/i.exec(md ?? "");
  if (saludo) e.saludo = limpiar(saludo[1]);
  else if (e.contacto?.nombre) {
    const pila = e.contacto.nombre.split(" ")[0];
    e.saludo = e.idioma === "en" ? `Dear ${pila},` : `Hola, ${pila}:`;
  }

  // Copias: «Copias: a@x, b@y» explícito o correos de renglones de la sección 2 que dicen «copia».
  const copias = new Set<string>();
  const explicitas = /copias?:\s*([^\n]+)/i.exec(md ?? "");
  for (const c of explicitas?.[1].match(CORREO) ?? []) copias.add(c.toLowerCase());
  for (const x of lista2.filter((y) => /\bcopia\b|\bcc\b/i.test(y))) for (const c of x.match(CORREO) ?? []) copias.add(c.toLowerCase());
  copias.delete(e.contacto?.correo ?? "");
  e.copias = [...copias];

  // Lo que ya entregó o respondió: renglones de legal (8) y fuentes (11) con verbo de entrega que no sean nuestros.
  const legal = seccion(e, 8, /^legal/), fuentes = seccion(e, 11, /^fuentes/);
  e.entregado = [legal, fuentes].flatMap((s) => (s ? elementos(s.texto) : [])).map(limpiar)
    .filter((x) => ENTREGA.test(x) && !NUESTRO.test(x)).map((x) => corto(x));

  // Pendientes abiertos de la sección 10.
  const pend = seccion(e, 10, /pendientes?/);
  e.pendientes = (pend ? elementos(pend.texto) : []).filter((x) => !CERRADO.test(x.replace(/^\*\*/, "").trim())).map(limpiar).filter(Boolean).map((x) => corto(x));

  // Última entrada del historial (12): lo más nuevo va arriba en la plantilla (regla 3).
  const hist = seccion(e, 12, /historial/);
  const primera = hist ? elementos(hist.texto)[0] : undefined;
  if (primera) e.ultimaEntrada = corto(limpiar(primera), 200);
  return e;
}

/** REQ-11296: ¿parece un expediente? (título y al menos una sección). La ruta admin rechaza lo que no lo sea. */
export const esExpediente = (md: string) => /^#\s+\S/m.test(md ?? "") && /^##\s+\S/m.test(md ?? "");

const lista = (xs: readonly string[], max: number) => `${xs.slice(0, max).join("; ")}${xs.length > max ? `; y ${xs.length - max} más` : ""}.`;

/**
 * REQ-11296: las líneas que se agregan a «Lo que revisé» (en español, para el PO). `null` = el expediente no está en R2;
 * `"error"` = R2 no respondió. En los dos casos el seguimiento sigue como hoy y el aviso lo dice.
 */
export function textoExpediente(e: Expediente | null | "error", bitacora: readonly EntradaBitacora[] = []): string {
  if (e === "error") return "• Expediente: no pude leerlo en R2; seguí con lo del sistema.";
  if (!e) return "• Expediente: no está en R2 todavía; seguí con lo del sistema.";
  const out = [`• Expediente${e.ultimaActualizacion ? ` (actualizado ${e.ultimaActualizacion})` : ""}:`];
  out.push(e.pendientes.length ? `  – Pendientes abiertos (${e.pendientes.length}): ${lista(e.pendientes, 3)}` : "  – Pendientes abiertos: ninguno.");
  if (e.entregado.length) out.push(`  – Ya entregó o respondió (no se vuelve a pedir): ${lista(e.entregado, 2)}`);
  if (e.contacto?.correo || e.contacto?.nombre) out.push(`  – Contacto: ${[e.contacto.nombre, e.contacto.correo].filter(Boolean).join(", ")}${e.copias.length ? `; copias: ${e.copias.join(", ")}` : ""}.`);
  if (e.idioma) out.push(`  – Idioma: ${e.idioma === "en" ? "inglés" : "español"}.`);
  out.push(e.ultimaEntrada ? `  – Última entrada: ${e.ultimaEntrada}` : "  – Última entrada: sin historial.");
  const ultima = bitacora[bitacora.length - 1];
  if (ultima) out.push(`  – Lo último que anotó Mila: ${ultima.fecha.slice(0, 10)} · ${ultima.fuente} · ${ultima.resumen}`);
  return out.join("\n");
}

// ── Bitácora de Mila (solo agregar) ────────────────────────────────────────────────────────────────────────────────
export interface EntradaBitacora { fecha: string; fuente: string; resumen: string }

export const CABECERA_BITACORA = (slug: string) =>
  `# Bitácora de Mila · ${slug}\n\nREQ-11296. Solo se agrega: una línea por cada vez que Mila toca al proveedor (fecha · fuente · resumen). La tarea diaria del Proyecto la baja y la pasa al expediente.\n\n`;

const unaLinea = (s: string) => String(s ?? "").replace(/[\r\n]+/g, " ").replace(/\s·\s/g, " - ").replace(/\s+/g, " ").trim();

/**
 * REQ-11296: una entrada «- fecha · fuente · resumen». El resumen pasa por `revisarSeguimiento` (REQ-11251: montos,
 * cuentas, datos fiscales, netos, comisión…): si trae algo de eso, se guarda sin el resumen.
 */
export function entradaBitacora(a: EntradaBitacora): string {
  const fuente = corto(unaLinea(a.fuente).replace(/[<>]/g, ""), 120) || "sin fuente";
  let resumen = corto(unaLinea(a.resumen), 200);
  const motivos = revisarSeguimiento(resumen);
  if (motivos.length) resumen = `(resumen omitido: ${motivos.join("; ")})`;
  return `- ${unaLinea(a.fecha)} · ${fuente} · ${resumen}`;
}

/** REQ-11296: agrega la entrada al final de la bitácora (crea la cabecera si no existe). Nunca reescribe lo anterior. */
export function agregarABitacora(actual: string | null, slug: string, entrada: EntradaBitacora): string {
  const base = actual && actual.trim() ? (actual.endsWith("\n") ? actual : `${actual}\n`) : CABECERA_BITACORA(slug);
  return `${base}${entradaBitacora(entrada)}\n`;
}

/** REQ-11296: las entradas de la bitácora, con fecha igual o posterior a `desde` (ISO) si viene. */
export function leerBitacora(md: string | null, desde?: string): EntradaBitacora[] {
  const out: EntradaBitacora[] = [];
  for (const l of String(md ?? "").split("\n")) {
    const m = /^- (\S+) · (.+?) · (.*)$/.exec(l);
    if (m) out.push({ fecha: m[1], fuente: m[2], resumen: m[3] });
  }
  const t = desde ? Date.parse(desde) : NaN;
  return Number.isFinite(t) ? out.filter((x) => Date.parse(x.fecha) >= t) : out;
}
