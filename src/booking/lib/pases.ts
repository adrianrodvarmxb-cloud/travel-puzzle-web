/**
 * REQ-11187 · Boletos y pases de cualquier proveedor, en un solo modelo. Puro.
 * Petición del PO (10-12-2026): «agregalo de una vez […] y dejalos para este y cualquier otro proveedor que lo pueda usar».
 * Cubre los dos casos que pide el formulario de integración de TourCMS y que ya entregan otras APIs (OCTO/Ventrata, Tangol…):
 * 1) un código único por pasajero dentro de la misma reserva (2 personas = 2 códigos), con su simbología (QR o CODE_128);
 * 2) pases por URL que genera el sistema del operador (voucher en PDF o HTML), uno por servicio o por persona.
 * Cada proveedor solo traduce su respuesta a `EntregaPases` (adaptador); el correo, la página y Mila leen siempre este modelo.
 */
import { z } from "zod";
import { esc, UI } from "@/notifications/lib/email-layout";
import { assistanceFor } from "./destination-assistance";
import { contactosHtml, contactosTexto, contactosVoucher, lineaOperador, telefonoOperador } from "./contactos-voucher"; // REQ-11191 REQ-11133

export const SIMBOLOGIAS = ["QR_CODE", "CODE_128", "TEXTO"] as const;
export type Simbologia = (typeof SIMBOLOGIAS)[number];

const texto = z.string().trim().min(1).max(500);
const opcional = z.string().trim().max(500).nullish().transform((v) => (v ? v : null));

export const codigoSchema = z.object({
  valor: texto,
  etiqueta: opcional,
  asiento: opcional,
  /** Nombre del pasajero si el proveedor lo liga al código; si no, null. */
  pasajero: opcional,
});
export const enlaceSchema = z.object({
  /** Solo https: un enlace de otro esquema se descarta. */
  url: z.string().trim().url().refine((u) => u.startsWith("https://"), "Solo https"),
  formato: z.enum(["pdf", "html"]),
  etiqueta: opcional,
});
export const servicioSchema = z.object({
  servicio: texto,
  referenciaProveedor: opcional,
  simbologia: z.enum(SIMBOLOGIAS).default("QR_CODE"),
  codigos: z.array(z.unknown()).default([]),
  enlaces: z.array(z.unknown()).default([]),
});

export type CodigoPase = z.infer<typeof codigoSchema>;
export type EnlacePase = z.infer<typeof enlaceSchema>;
export interface PaseServicio {
  servicio: string;
  referenciaProveedor: string | null;
  simbologia: Simbologia;
  codigos: CodigoPase[];
  enlaces: EnlacePase[];
}
export interface EntregaPases {
  proveedor: string;
  servicios: PaseServicio[];
  /** Registros que no pasaron la validación (se descartan y se registran, no tumban la entrega). */
  descartados: number;
}

/**
 * Valida y limpia lo que traduce cada adaptador: descarta códigos vacíos o repetidos dentro del servicio, enlaces que
 * no son https y servicios sin nada que mostrar.
 */
// REQ-11187
export function normalizarEntrega(proveedor: string, servicios: unknown[]): EntregaPases {
  let descartados = 0;
  const out: PaseServicio[] = [];
  for (const raw of servicios) {
    const s = servicioSchema.safeParse(raw);
    if (!s.success) { descartados++; continue; }
    const vistos = new Set<string>();
    const codigos: CodigoPase[] = [];
    for (const c of s.data.codigos) {
      const p = codigoSchema.safeParse(c);
      if (!p.success || vistos.has(p.data.valor)) { descartados++; continue; }
      vistos.add(p.data.valor);
      codigos.push(p.data);
    }
    const enlaces: EnlacePase[] = [];
    for (const e of s.data.enlaces) {
      const p = enlaceSchema.safeParse(e);
      if (!p.success) { descartados++; continue; }
      enlaces.push(p.data);
    }
    if (codigos.length === 0 && enlaces.length === 0 && !s.data.referenciaProveedor) continue;
    out.push({ servicio: s.data.servicio, referenciaProveedor: s.data.referenciaProveedor, simbologia: s.data.simbologia, codigos, enlaces });
  }
  return { proveedor, servicios: out, descartados };
}

// REQ-11187
export const hayPases = (e: EntregaPases | null | undefined): e is EntregaPases =>
  !!e && e.servicios.some((s) => s.codigos.length > 0 || s.enlaces.length > 0);

/** Un código por pasajero: algún servicio trae más de un código. */
// REQ-11187
export const codigoPorPasajero = (e: EntregaPases) => e.servicios.some((s) => s.codigos.length > 1);

function nombreCodigo(c: CodigoPase, n: number, total: number) {
  const base = total > 1 ? `Boleto ${n + 1} de ${total}` : "Código de tu reserva";
  return [base, c.pasajero, c.etiqueta, c.asiento && `Asiento ${c.asiento}`].filter(Boolean).join(" · ");
}
const nombreEnlace = (e: EnlacePase) => e.etiqueta ?? (e.formato === "pdf" ? "Abrir boleto (PDF)" : "Abrir boleto");

/**
 * Lo que Mila (y el texto plano del correo) le dicen al cliente: un renglón por código y por enlace, con la referencia
 * del operador. Nunca netos ni datos internos.
 */
// REQ-11187
export function textoPases(e: EntregaPases): string[] {
  const lineas: string[] = [];
  for (const s of e.servicios) {
    lineas.push(s.referenciaProveedor ? `${s.servicio} (Ref. del operador: ${s.referenciaProveedor})` : s.servicio);
    s.codigos.forEach((c, n) => lineas.push(`- ${nombreCodigo(c, n, s.codigos.length)}: ${c.valor}`));
    s.enlaces.forEach((l) => lineas.push(`- ${nombreEnlace(l)}: ${l.url}`));
  }
  // REQ-10798 → REQ-11133 · REQ-11191: quién opera (literal del dictamen) y el teléfono del operador para el día del tour.
  const op = operadorPase(e);
  if (op.linea) lineas.push(op.linea);
  lineas.push(...contactosTexto(op.dia));
  return lineas;
}

/**
 * REQ-11191: los pases son un fragmento que va dentro de un correo o de lo que dice Mila (que ya son el canal de Travel
 * Puzzle): aquí solo va el bloque del día del tour, con el teléfono del operador si consta; sin teléfono, nada.
 */
// REQ-11191 REQ-11133
function operadorPase(e: EntregaPases) {
  const nombre = assistanceFor(e.proveedor)?.operator ?? null;
  const dia = contactosVoucher({ lang: "es", operador: nombre, telefonoOperador: telefonoOperador(e.proveedor) }).filter((b) => b.uso === "dia-del-tour");
  return { linea: lineaOperador(nombre, "es"), dia };
}

/** Bloque HTML para el correo de confirmación de cualquier proveedor (mismo estilo que el boleto de Big Bus). */
// REQ-11187
export function htmlPases(e: EntregaPases): string {
  const servicios = e.servicios
    .map((s) => {
      const ref = s.referenciaProveedor ? `<div style="font-size:12px;color:#5B6B8C;margin-top:4px">Ref. del operador: ${esc(s.referenciaProveedor)}</div>` : "";
      const codigos = s.codigos
        .map((c, n) => `<div style="margin-top:10px"><div style="font-size:13px;color:#5B6B8C">${esc(nombreCodigo(c, n, s.codigos.length))}</div><div style="font-family:monospace;font-size:18px;font-weight:700;color:${UI.N9};margin-top:2px">${esc(c.valor)}</div></div>`)
        .join("");
      const enlaces = s.enlaces
        .map((l) => `<div style="margin-top:10px"><a href="${esc(l.url)}" style="color:#1E8CF5;font-weight:600">${esc(nombreEnlace(l))}</a></div>`)
        .join("");
      return `<div style="margin-top:16px;padding:14px 16px;border:1px solid ${UI.LINE};border-radius:12px"><div style="font-size:15px;font-weight:700;color:${UI.N9}">${esc(s.servicio)}</div>${ref}${codigos}${enlaces}</div>`;
    })
    .join("");
  // REQ-10798 → REQ-11133 · REQ-11191: operador (literal del dictamen) y su teléfono en el bloque «El día del tour».
  const op = operadorPase(e);
  const linea = op.linea ? `<div style="margin-top:16px;font-size:13px;color:#5B6B8C">${esc(op.linea)}</div>` : "";
  return servicios + linea + contactosHtml(op.dia);
}
