/**
 * REQ-11174 · XML de TourCMS: arma los cuerpos de reserva y lee las respuestas. Puro.
 * Agentes del Marketplace: el XML de «Start new booking» NO lleva booking_key (ese nodo es solo para operadores).
 */
import { XMLParser } from "fast-xml-parser";

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function tag(name: string, value: string | number | undefined | null): string {
  if (value === undefined || value === null || value === "") return "";
  return `<${name}>${escapeXml(String(value))}</${name}>`;
}

export interface StartCustomer {
  firstname: string;
  surname: string;
  email?: string;
  title?: string;
  /** Celular del titular (required_fields de Show Tour: tel_mobile, leadpax). */
  telMobile?: string;
  /** REQ-12492: required_fields de algunos productos (YYYY-MM-DD, país ISO, pasaporte). */
  dob?: string;
  nationality?: string;
  passNum?: string;
}

export interface StartComponent {
  componentKey: string;
  /** Obligatorio si el cliente eligió punto de recogida (lo pide Palisis). */
  pickupKey?: string;
  /** Si la recogida es «on request», TourCMS exige la nota o ignora el pickup_key. */
  pickupNote?: string;
  note?: string;
}

export interface StartBookingInput {
  totalCustomers: number;
  /** Folio de Travel Puzzle (agent_ref) para cruzar la reserva. */
  agentRef?: string;
  components: StartComponent[];
  customers: StartCustomer[];
}

// REQ-11174
export function startBookingXml(input: StartBookingInput): string {
  if (!Number.isInteger(input.totalCustomers) || input.totalCustomers < 1) throw new Error("total_customers inválido");
  if (input.components.length === 0) throw new Error("La reserva necesita al menos un componente");
  const components = input.components
    .map((c) => `<component>${tag("component_key", c.componentKey)}${tag("pickup_key", c.pickupKey)}${tag("pickup_note", c.pickupNote)}${tag("note", c.note)}</component>`)
    .join("");
  const customers = input.customers
    .map((c) => `<customer>${tag("title", c.title)}${tag("firstname", c.firstname)}${tag("surname", c.surname)}${tag("email", c.email)}${tag("tel_mobile", c.telMobile)}${tag("dob", c.dob)}${tag("nationality", c.nationality)}${tag("pass_num", c.passNum)}</customer>`)
    .join("");
  return `<?xml version="1.0"?><booking>${tag("total_customers", input.totalCustomers)}${tag("agent_ref", input.agentRef)}<components>${components}</components>${customers ? `<customers>${customers}</customers>` : ""}</booking>`;
}

// REQ-11174
export function commitBookingXml(bookingId: string): string {
  if (!bookingId) throw new Error("booking_id vacío");
  return `<?xml version="1.0"?><booking>${tag("booking_id", bookingId)}</booking>`;
}

/** 23 = «Agent, via website» (tabla de cancel_reason de TourCMS). */
export const CANCEL_REASON_AGENT = 23;

// REQ-11174
export function cancelBookingXml(bookingId: string, note?: string, cancelReason = CANCEL_REASON_AGENT): string {
  if (!bookingId) throw new Error("booking_id vacío");
  return `<?xml version="1.0"?><booking>${tag("booking_id", bookingId)}${tag("note", note)}${tag("cancel_reason", cancelReason)}</booking>`;
}

const parser = new XMLParser({ ignoreAttributes: true, parseTagValue: false, trimValues: true });

export type XmlNode = Record<string, unknown>;

/** Devuelve el nodo <response> o lanza si el XML no se puede leer. */
// REQ-11174
export function parseTourcmsXml(text: string): XmlNode {
  const doc = parser.parse(text) as XmlNode;
  const response = doc?.response;
  if (!response || typeof response !== "object") throw new Error("Respuesta de TourCMS sin nodo <response>");
  return response as XmlNode;
}

/** TourCMS devuelve un objeto cuando hay uno y un arreglo cuando hay varios: siempre arreglo. */
export function asArray<T>(value: T | T[] | undefined | null | ""): T[] {
  if (value === undefined || value === null || value === "") return [];
  return Array.isArray(value) ? value : [value];
}

export function text(value: unknown): string {
  return value === undefined || value === null ? "" : String(value);
}
