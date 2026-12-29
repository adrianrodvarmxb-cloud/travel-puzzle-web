// Puro · REQ-1672 (cl. 8.2): cambio de tarifa avisado por un proveedor. Lo confirma el PO (REQ-1667); su confirmación
// detona: respuesta «quedamos enterados», anexo actualizado y precio recalculado (REQ-1581: si el neto baja, baja).
// Sin fecha de vigencia, Mila la pide al proveedor antes de avisar (REQ-1582).
import { sellPrice, type MarkupKind, type MarkupRates } from "../../trips/lib/markup";

export type Moneda = "USD" | "EUR" | "MXN";
export interface CambioLeido { netoAntes?: number; netoNuevo?: number; moneda?: Moneda; desde?: string }
export type EstadoAviso = "falta_fecha" | "falta_monto" | "por_confirmar" | "confirmado" | "aplicado" | "descartado";

const PALABRA_TARIFA = /\b(tarifa|tarifas|precio|precios|rate|rates|price|prices|tariff|tarifario)\b/i;
const CAMBIO = /\b(sub(?:e|en|ir\w*|ieron|ida)|baj(?:a|an|ar\w*|aron)|aument\w*|increment\w*|reajust\w*|ajust(?:e|a|an|amos|ar\w*|aron)|actualiza\w*|modific\w*|cambi\w*|increas\w*|decreas\w*|chang\w*|updat\w*|adjust\w*|(?:ahora|now) (?:cuesta|vale|es|costs?|is)|nuev[oa]s? (?:tarifas?|precios?|tarifario)|new (?:rates?|prices?|tariff))(?![\p{L}])/iu;
const MONTO = /(?:USD|US\$|EUR|€|MXN|\$)\s*\d|\d\s*(?:USD|US\$|EUR|€|MXN|\$)/i;

// REQ-1672: ¿el correo avisa un cambio de tarifa? Una misma frase dice que cambia y trae el monto o desde cuándo; la
// palabra «tarifa» va en la frase o en el asunto. Hablar de tarifas o del tipo de cambio no es un aviso.
export const pareceCambioTarifa = (asunto: string, texto: string) =>
  texto.replace(/tipos? de cambio|exchange rates?/gi, "").split(/(?<=[.!?;])\s+|\n\s*\n/).some((f) =>
    CAMBIO.test(f) && PALABRA_TARIFA.test(`${asunto}\n${f}`) && (MONTO.test(f) || !!leerFecha(f, "2000-01-01")));

const num = (s: string) => Number(s.replace(/[.,](?=\d{3}\b)/g, "").replace(",", "."));
const MONEDA = /(USD|US\$|EUR|€|MXN|\$)/i;
const monedaDe = (s?: string): Moneda | undefined => {
  if (!s) return undefined;
  if (/eur|€/i.test(s)) return "EUR";
  if (/mxn/i.test(s)) return "MXN";
  return "USD";
};

const MESES: Record<string, number> = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
};
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

// REQ-1582: fecha de vigencia; si no trae año, la siguiente fecha desde hoy. Nunca la inventa.
export function leerFecha(texto: string, hoy: string): string | undefined {
  const t = texto.toLowerCase().replace(/\[(image|cid)[^\]]*\]/g, ""); // REQ-12441: el nombre de una imagen no es vigencia
  const isoM = t.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (isoM) return iso(+isoM[1], +isoM[2], +isoM[3]);
  const es = t.match(/(?:a partir del?|desde el|vigente desde el|efectiv[oa] (?:a partir )?del?)\s+(\d{1,2})\s+de\s+([a-záéíóú]+)(?:\s+(?:de|del)\s+(20\d{2}))?/);
  const en = t.match(/(?:from|as of|effective(?: from)?|starting)\s+([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(20\d{2}))?/);
  const dmy = t.match(/(?:a partir del?|desde el|from|as of|effective)\s+(\d{1,2})\/(\d{1,2})\/(20\d{2})/);
  let d: number | undefined, m: number | undefined, y: number | undefined;
  if (dmy) { d = +dmy[1]; m = +dmy[2]; y = +dmy[3]; }
  else if (es && MESES[es[2]]) { d = +es[1]; m = MESES[es[2]]; y = es[3] ? +es[3] : undefined; }
  else if (en && MESES[en[1]]) { d = +en[2]; m = MESES[en[1]]; y = en[3] ? +en[3] : undefined; }
  if (!d || !m || d > 31 || m > 12) return undefined;
  if (!y) { const h = hoy.slice(0, 10); y = +h.slice(0, 4); if (iso(y, m, d) < h) y++; }
  return iso(y, m, d);
}

// REQ-1672: «de 1,000 a 1,080 USD» / «from 1,000 to 1,080 USD» / «ahora cuesta 1,080 USD».
export function leerCambio(texto: string, hoy: string): CambioLeido {
  const n = String.raw`(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)`;
  const par = texto.match(new RegExp(String.raw`(?:de|from)\s+${MONEDA.source}?\s*${n}\s*${MONEDA.source}?\s+(?:a|to)\s+${MONEDA.source}?\s*${n}\s*${MONEDA.source}?`, "i"));
  const r: CambioLeido = {};
  if (par) {
    r.netoAntes = num(par[2]); r.netoNuevo = num(par[5]);
    r.moneda = monedaDe(par[1] || par[3] || par[4] || par[6]);
  } else {
    const uno = texto.match(new RegExp(String.raw`(?:ahora|nueva tarifa|nuevo precio|now|new rate|new price)[^\d]{0,30}?${MONEDA.source}?\s*${n}\s*${MONEDA.source}?`, "i"));
    if (uno) { r.netoNuevo = num(uno[2]); r.moneda = monedaDe(uno[1] || uno[3]); }
  }
  const desde = leerFecha(texto, hoy);
  if (desde) r.desde = desde;
  return r;
}

// REQ-1672, REQ-1582
export function estadoInicial(c: CambioLeido): EstadoAviso {
  if (!c.netoNuevo || !Number.isFinite(c.netoNuevo) || c.netoNuevo <= 0) return "falta_monto";
  if (!c.desde) return "falta_fecha";
  return "por_confirmar";
}

// REQ-1672: el renglón del anexo al que se refiere el aviso (solo si hay uno claro).
export interface RenglonAnexo { id: string; producto: string; neto: number; moneda: Moneda; kind: MarkupKind; tripId: string | null; optionId: string | null }
const limpio = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
export function renglonDelAviso(texto: string, anexo: RenglonAnexo[]): RenglonAnexo | null {
  const t = limpio(texto);
  const hits = anexo.filter((r) => r.producto.trim() && t.includes(limpio(r.producto)));
  return hits.length === 1 ? hits[0] : null;
}

export interface ViajeDelProveedor { tripId: string; codigos: string[]; titulo: string; opciones: string[] }

// REQ-10535: el viaje que nombra el aviso, por código (si trae letras y números) o, si no, por su nombre. Solo si es uno.
export function viajeDelAviso(texto: string, viajes: ViajeDelProveedor[]): ViajeDelProveedor | null {
  const t = limpio(texto);
  const nombra = (c: string) => c.length >= 3 && /\d/.test(c) && /[a-z]/i.test(c) && new RegExp(`(?<![a-z0-9-])${limpio(c).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9]|-[a-z0-9])`).test(t);
  let hits = viajes.filter((v) => v.codigos.some(nombra));
  if (!hits.length) hits = viajes.filter((v) => v.titulo.trim().length >= 10 && t.includes(limpio(v.titulo)));
  return hits.length === 1 ? hits[0] : null;
}

// REQ-1672, REQ-1581: precio nuevo en la página con el markup existente; si el neto baja, baja (programa: nunca bajo el publicado del operador).
export function precioNuevo(neto: number, kind: MarkupKind, rates: MarkupRates, publicado?: number | null): number {
  return sellPrice(neto, { kind, published: publicado ?? null }, rates);
}

// REQ-1672: el comando solo corre sobre un aviso completo y aún no confirmado.
export function puedeConfirmar(a: { estado: EstadoAviso; netoNuevo?: number | null; desde?: string | null; renglonId?: string | null }): { ok: true } | { ok: false; motivo: string } {
  if (a.estado !== "por_confirmar") return { ok: false, motivo: `el aviso está «${a.estado}»` };
  if (!a.netoNuevo || !a.desde) return { ok: false, motivo: "faltan monto o fecha de vigencia" };
  if (!a.renglonId) return { ok: false, motivo: "falta elegir a qué producto del anexo corresponde" };
  return { ok: true };
}

// REQ-1672: ¿ya rige? (el precio en la página cambia ese día, no antes).
export const yaRige = (desde: string, hoy: string) => desde <= hoy.slice(0, 10);

const fmt = (n: number, m?: Moneda) => `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}${m ? ` ${m}` : ""}`;

// REQ-1672: aviso al PO (WhatsApp, sin saltos de línea dobles; panel con el mismo texto).
export function textoAvisoPO(a: { codigo: string; proveedor: string; producto: string; netoAntes?: number | null; netoNuevo: number; moneda?: Moneda; desde: string; precioAntes?: number | null; precioNuevo?: number | null; detalle?: string }): string {
  const neto = a.detalle ? `(${a.detalle})` /* REQ-11695 */ : a.netoAntes ? `de ${fmt(a.netoAntes, a.moneda)} a ${fmt(a.netoNuevo, a.moneda)}` : `a ${fmt(a.netoNuevo, a.moneda)}`;
  const pagina = a.precioNuevo != null ? ` En la página: ${a.precioAntes != null ? `de ${fmt(a.precioAntes)} a ` : ""}${fmt(a.precioNuevo)}.` : "";
  return `${a.proveedor} avisa cambio de tarifa (${a.codigo}): ${a.producto} ${neto} a partir del ${a.desde}.${pagina} Para aceptarlo: botón Confirmar en /admin/tarifas o responde «confirmo ${a.codigo}».`;
}

// REQ-1582: pide la fecha en el mismo hilo (la firma la pone armarCorreo).
export function correoPideFecha(idioma: "es" | "en", contacto?: string): string {
  return idioma === "en"
    ? `Hello${contacto ? ` ${contacto}` : ""},\n\nThank you for letting us know about the rate change. Could you confirm the date from which the new rate applies? With that date we will update our rate annex.\n\nKind regards,`
    : `Hola${contacto ? `, ${contacto}` : ""}:\n\nGracias por avisarnos del cambio de tarifa. ¿Nos confirman a partir de qué fecha aplica la nueva tarifa? Con esa fecha actualizamos el anexo de tarifas.\n\nSaludos,`;
}

// REQ-1672 (cl. 8.2): la confirmación «quedamos enterados» que actualiza el anexo.
export function correoEnterados(idioma: "es" | "en", a: { contacto?: string; producto: string; netoNuevo: number; moneda?: Moneda; desde: string }): string {
  return idioma === "en"
    ? `Hello${a.contacto ? ` ${a.contacto}` : ""},\n\nWe acknowledge the new rate for ${a.producto}: ${fmt(a.netoNuevo, a.moneda)} from ${a.desde}. Our rate annex has been updated accordingly, as set out in our agreement.\n\nKind regards,`
    : `Hola${a.contacto ? `, ${a.contacto}` : ""}:\n\nQuedamos enterados de la nueva tarifa de ${a.producto}: ${fmt(a.netoNuevo, a.moneda)} a partir del ${a.desde}. Con esta confirmación actualizamos el anexo de tarifas, como prevé nuestro acuerdo.\n\nSaludos,`;
}

// REQ-1672: código corto para el comando por WhatsApp.
export const codigoAviso = (n: number) => `T-${n}`;
export const leerComandoConfirmo = (texto: string): string | null => texto.trim().match(/^confirmo\s+(T-\d+)$/i)?.[1].toUpperCase() ?? null;

// ── REQ-11695 (reemplaza REQ-11685): se mueve solo lo que el aviso del proveedor nombra, cada precio con su
// propia proporción. No usa márgenes (MARKUP_RATES no se carga) ni guarda netos en el repo.
export type Concepto = "adulto" | "nino" | "infante" | "temporada" | "extra";
export interface CambioConcepto { concepto: Concepto; nombre?: string; netoAntes?: number; netoNuevo: number }
export interface CambioPrecio { concepto: Concepto; nombre?: string; antes: number; despues: number }
export interface OpcionPrecio { id: string; name?: string; adult: number | null; child?: number | null; infant?: number | null }
export interface ViajePrecios {
  titulo?: string;
  moneda: string;
  options: OpcionPrecio[];
  extras: { name: string; price: number }[];
  seasons: { name: string; supplement: number; from?: string; to?: string }[];
}

const PALABRAS: { concepto: Concepto; re: RegExp }[] = [
  { concepto: "adulto", re: /\b(adult[oa]s?|adults?|ADT)\b/gi },
  { concepto: "nino", re: /(?<![\p{L}])(niñ[oa]s?|nin[oa]s?|menor(?:es)?|child(?:ren)?|kids?|CHD)(?![\p{L}])/giu },
  { concepto: "infante", re: /(?<![\p{L}])(infantes?|bebés?|bebes?|infants?|bab(?:y|ies)|INF)(?![\p{L}])/giu },
  { concepto: "temporada", re: /(?<![\p{L}])(temporadas?|seasons?)(?![\p{L}])/giu },
  { concepto: "extra", re: /(?<![\p{L}])(extras?|suplementos?|supplements?|add-?ons?)(?![\p{L}])/giu },
];
const CORTE_NOMBRE = /\s*(?:[:\-–(]|\b(?:sube|baja|pasa|cambia|queda|aumenta|disminuye|goes|increases?|decreases?|changes?|is|será|sera|es)\b|$)/i;
const RELLENO = /^(?:de|del|la|el|the|for|por|para)\s+/i;

function nombreTras(ventana: string, desde: number): string | undefined {
  const resto = ventana.slice(desde);
  const fin = resto.search(CORTE_NOMBRE);
  let n = (fin >= 0 ? resto.slice(0, fin) : resto).trim();
  while (RELLENO.test(n)) n = n.replace(RELLENO, "");
  return n.trim().toLowerCase() || undefined;
}

// REQ-11695: lee cada «de X a Y» del aviso y el precio que nombra justo antes (la palabra más cercana).
export function leerConceptos(texto: string): { conceptos: CambioConcepto[]; sinConcepto: number } {
  const n = String.raw`(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)`;
  const m = String.raw`(?:USD|US\$|EUR|€|MXN|\$)`;
  const par = new RegExp(String.raw`(?:\b(?:de|from)\s+)(${m})?\s*${n}(?!\d)\s*(${m})?\s+(?:a|to)\s+(${m})?\s*${n}(?!\d)\s*(${m})?`, "gi");
  const conceptos: CambioConcepto[] = [];
  let sinConcepto = 0;
  let previo = 0;
  for (const p of texto.matchAll(par)) {
    const antes = num(p[2]); const nuevo = num(p[5]);
    const conMoneda = !!(p[1] || p[3] || p[4] || p[6]);
    const ventana = texto.slice(previo, p.index);
    previo = p.index! + p[0].length;
    if (!conMoneda && Number.isInteger(antes) && Number.isInteger(nuevo) && antes >= 2000 && antes <= 2100 && nuevo >= 2000 && nuevo <= 2100) continue; // años
    let mejor: { concepto: Concepto; fin: number; inicio: number } | null = null;
    for (const k of PALABRAS) {
      for (const h of ventana.matchAll(k.re)) if (!mejor || h.index! > mejor.inicio) mejor = { concepto: k.concepto, inicio: h.index!, fin: h.index! + h[0].length };
    }
    if (!mejor || !Number.isFinite(nuevo) || nuevo <= 0) { sinConcepto++; continue; }
    const c: CambioConcepto = { concepto: mejor.concepto, netoAntes: antes, netoNuevo: nuevo };
    if (mejor.concepto === "temporada" || mejor.concepto === "extra") {
      const nombre = nombreTras(ventana, mejor.fin);
      if (!nombre) { sinConcepto++; continue; }
      conceptos.push({ concepto: c.concepto, nombre, netoAntes: c.netoAntes, netoNuevo: c.netoNuevo });
    } else conceptos.push(c);
  }
  return { conceptos, sinConcepto };
}

// REQ-11695: mismo margen del producto = el precio público se mueve en la misma proporción que el neto.
export function precioProporcional(actual: number, netoAntes: number, netoNuevo: number): number {
  return Math.ceil(Math.round(((actual * netoNuevo) / netoAntes) * 1e6) / 1e6);
}

const CAMPO = { adulto: "adult", nino: "child", infante: "infant" } as const;
const ETIQUETA_CONCEPTO: Record<Concepto, string> = { adulto: "adulto", nino: "niño", infante: "infante", temporada: "temporada", extra: "extra" };
const coincide = (nombreViaje: string, buscado: string) => {
  const a = limpio(nombreViaje).trim(); const b = limpio(buscado).trim();
  return a === b || a.endsWith(` ${b}`) || a.startsWith(`${b} `) || a.includes(b);
};
const fmtPrecio = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

type Resuelto = { ok: true; leer: (v: ViajePrecios) => number | null | undefined; escribir: (v: ViajePrecios, x: number) => void; nombre?: string } | { ok: false; motivo: string };
function resolver(v: ViajePrecios, optionId: string, c: { concepto: Concepto; nombre?: string }): Resuelto {
  if (c.concepto === "temporada" || c.concepto === "extra") {
    const lista = c.concepto === "temporada" ? v.seasons : v.extras;
    const hits = lista.map((x, i) => ({ x, i })).filter(({ x }) => c.nombre && coincide(x.name, c.nombre));
    if (hits.length !== 1) return { ok: false, motivo: `la ${ETIQUETA_CONCEPTO[c.concepto]} «${c.nombre ?? ""}» ${hits.length ? "coincide con varias del viaje" : "no existe en el viaje"}` };
    const i = hits[0].i;
    return c.concepto === "temporada"
      ? { ok: true, nombre: v.seasons[i].name, leer: (w) => w.seasons[i]?.supplement, escribir: (w, n) => { w.seasons[i] = { ...w.seasons[i], supplement: n }; } }
      : { ok: true, nombre: v.extras[i].name, leer: (w) => w.extras[i]?.price, escribir: (w, n) => { w.extras[i] = { ...w.extras[i], price: n }; } };
  }
  const i = v.options.findIndex((o) => o.id === optionId);
  if (i < 0) return { ok: false, motivo: "no encontré esa opción del viaje" };
  const campo = CAMPO[c.concepto];
  return { ok: true, leer: (w) => w.options[i]?.[campo], escribir: (w, n) => { w.options[i] = { ...w.options[i], [campo]: n }; } };
}

// REQ-11695: qué precios cambian y a cuánto. Sin neto anterior, con otra moneda o con un precio que no existe, nada.
export function planPrecios(v: ViajePrecios, optionId: string, conceptos: CambioConcepto[], moneda?: string | null): { ok: true; cambios: CambioPrecio[] } | { ok: false; motivo: string } {
  if (!conceptos.length) return { ok: false, motivo: "el aviso no dice a qué precio aplica" };
  if (moneda && moneda !== v.moneda) return { ok: false, motivo: `la tarifa es en ${moneda} y el viaje en ${v.moneda}: revísalo a mano` };
  const cambios: CambioPrecio[] = [];
  for (const c of conceptos) {
    const et = ETIQUETA_CONCEPTO[c.concepto] + (c.nombre ? ` ${c.nombre}` : "");
    if (!c.netoAntes || !Number.isFinite(c.netoAntes) || c.netoAntes <= 0) return { ok: false, motivo: `falta el neto anterior de ${et}` };
    if (!Number.isFinite(c.netoNuevo) || c.netoNuevo <= 0) return { ok: false, motivo: `el neto nuevo de ${et} no es válido` };
    const r = resolver(v, optionId, c);
    if (!r.ok) return r;
    const antes = r.leer(v);
    if (typeof antes !== "number" || antes <= 0) return { ok: false, motivo: `la opción no tiene precio de ${et} en el sitio` };
    cambios.push({ concepto: c.concepto, ...(r.nombre ? { nombre: r.nombre } : {}), antes, despues: precioProporcional(antes, c.netoAntes, c.netoNuevo) });
  }
  return { ok: true, cambios };
}

// REQ-11695: aplica los precios guardados al confirmar. Idempotente: si ya están, no hace nada; si alguien los cambió, no toca.
export function aplicarPlan(v: ViajePrecios, optionId: string, cambios: CambioPrecio[]): { ok: true; viaje: ViajePrecios; yaAplicado: boolean } | { ok: false; motivo: string } {
  const w: ViajePrecios = { ...v, options: [...v.options], extras: [...v.extras], seasons: [...v.seasons] };
  let pendientes = 0;
  for (const c of cambios) {
    const r = resolver(w, optionId, c);
    if (!r.ok) return r;
    const hoy = r.leer(w);
    if (hoy === c.despues) continue;
    if (hoy !== c.antes) {
      const et = ETIQUETA_CONCEPTO[c.concepto] + (c.nombre ? ` ${c.nombre}` : "");
      return { ok: false, motivo: `el precio de ${et} cambió desde que confirmaste (era ${fmtPrecio(c.antes)}, hoy es ${hoy == null ? "vacío" : fmtPrecio(hoy)}): revísalo a mano` };
    }
    r.escribir(w, c.despues);
    pendientes++;
  }
  return { ok: true, viaje: w, yaAplicado: pendientes === 0 };
}

// REQ-11695: texto de cada cambio leído (aviso al PO y «quedamos enterados»).
export function lineaConcepto(c: CambioConcepto, moneda?: Moneda | null): string {
  const et = ETIQUETA_CONCEPTO[c.concepto] + (c.nombre ? ` ${c.nombre}` : "");
  return `${et}: ${c.netoAntes ? `de ${fmt(c.netoAntes, moneda ?? undefined)} a ` : ""}${fmt(c.netoNuevo, moneda ?? undefined)}`;
}
export const lineaPrecio = (c: CambioPrecio) => `${ETIQUETA_CONCEPTO[c.concepto]}${c.nombre ? ` ${c.nombre}` : ""}: de ${fmtPrecio(c.antes)} a ${fmtPrecio(c.despues)}`;

// REQ-11695 (Adri, 20-12-2026: «2»): el aviso trae un monto sin decir a qué precio aplica; Mila pregunta en el mismo hilo.
export function correoPideConcepto(idioma: "es" | "en", contacto?: string, faltaFecha?: boolean): string {
  return idioma === "en"
    ? `Hello${contacto ? ` ${contacto}` : ""},\n\nThank you for letting us know about the rate change. Could you tell us which price the new amount applies to (adult, child, infant, a season or a supplement), with the previous and the new amount for each one?${faltaFecha ? " Please also confirm the date from which the new rate applies." : ""} With that we will update our rate annex.\n\nKind regards,`
    : `Hola${contacto ? `, ${contacto}` : ""}:\n\nGracias por avisarnos del cambio de tarifa. ¿Nos indican a qué precio aplica el nuevo monto (adulto, niño, infante, una temporada o un suplemento), con el monto anterior y el nuevo de cada uno?${faltaFecha ? " ¿Y a partir de qué fecha aplica la nueva tarifa?" : ""} Con eso actualizamos el anexo de tarifas.\n\nSaludos,`;
}

// REQ-11695: «quedamos enterados» con el detalle de cada precio que cambió (el neto es del propio proveedor).
export function correoEnteradosDetalle(idioma: "es" | "en", a: { contacto?: string; producto: string; lineas: string[]; desde: string }): string {
  const lista = a.lineas.map((l) => `- ${l}`).join("\n");
  return idioma === "en"
    ? `Hello${a.contacto ? ` ${a.contacto}` : ""},\n\nWe acknowledge the new rates for ${a.producto} from ${a.desde}:\n${lista}\n\nOur rate annex has been updated accordingly, as set out in our agreement.\n\nKind regards,`
    : `Hola${a.contacto ? `, ${a.contacto}` : ""}:\n\nQuedamos enterados de las nuevas tarifas de ${a.producto} a partir del ${a.desde}:\n${lista}\n\nCon esta confirmación actualizamos el anexo de tarifas, como prevé nuestro acuerdo.\n\nSaludos,`;
}
