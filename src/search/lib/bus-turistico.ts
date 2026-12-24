/**
 * REQ-11826: «big bus», «autobús turístico», «hop on hop off». El transporte turístico no se lista en /tours (REQ-172):
 * tiene su sección en /traslados, y ahí lleva el buscador. Puro.
 */
import { TRANSPORT_SECTION_ID } from "@/trips/lib/public";
import { fold } from "./normalize";
import { GENERIC, STOPWORDS } from "./words";

const BUS = /\b(big ?bus|tootbus|hop ?on( ?hop ?off)?|(auto)?bus(es)? turisticos?|sightseeing bus(es)?)\b/;
const limpio = (q: string) => fold(q).replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export const BUS_HREF = `/traslados#${TRANSPORT_SECTION_ID}`;
export const pideBus = (q: string) => BUS.test(limpio(q));
/** Pide el autobús sin decir dónde: conviene la sección con todas las ciudades. */
export const soloBus = (q: string) => pideBus(q) && !limpio(q).replace(BUS, " ").split(" ").some((w) => w && !STOPWORDS.has(w) && !GENERIC.has(w));
/** Otras formas de pedir un boleto de autobús turístico (su título no siempre las dice). */
export const palabrasDeBus = (t: { title: string; hopOn?: boolean; provider?: string | null }) =>
  t.hopOn || pideBus(t.title) ? `bus autobus turistico hop on hop off hopon sightseeing ${/big bus/i.test(`${t.provider} ${t.title}`) ? "big bus bigbus" : ""}` : "";
