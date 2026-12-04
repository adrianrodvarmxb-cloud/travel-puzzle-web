/**
 * REQ-11071 · Pedido de ficha C3 (PO, 30-11-2026): «“Punto de encuentro” en Ushuaia es un bloque pegado (“Turno AM…
 * Turno PM… Octubre a Marzo…”): separar por temporada en lista corta». El texto del proveedor no cambia: solo se respetan
 * sus renglones y cortes. Un renglón que termina en «:» y va solo es el título de un grupo (la temporada); un renglón vacío
 * cierra el grupo. Puro.
 */
import { decodeEntities } from "./text";

/** HTML o texto del proveedor → texto plano con sus renglones (`\n`) y un renglón vacío donde había un corte. */
// REQ-11071
export function multilineText(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const lines = decodeEntities(
    raw.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|h\d)>/gi, "\n").replace(/<[^>]+>/g, " "),
  )
    .split(/\r?\n/)
    .map((l) => l.replace(/[ \t ]+/g, " ").trim());
  const out: string[] = [];
  for (const l of lines) if (l || (out.length && out[out.length - 1] !== "")) out.push(l);
  while (out.length && out[out.length - 1] === "") out.pop();
  return out.length ? out.join("\n") : null;
}

export interface MeetingGroup { heading: string | null; items: string[] }

/** Grupos por temporada; con un solo renglón no hay nada que partir (null). */
// REQ-11071
export function meetingGroups(text: string | null | undefined): MeetingGroup[] | null {
  const lines = (text ?? "").split("\n");
  if (lines.filter(Boolean).length < 2) return null;
  const groups: MeetingGroup[] = [];
  let cur: MeetingGroup | null = null;
  for (const line of lines) {
    if (!line) { cur = null; continue; }
    const heading = /^(.{2,60}):$/.exec(line);
    if (heading) { cur = { heading: heading[1].trim(), items: [] }; groups.push(cur); continue; }
    if (!cur) { cur = { heading: null, items: [] }; groups.push(cur); }
    cur.items.push(line);
  }
  const clean = groups.filter((g) => g.items.length > 0);
  return clean.length ? clean : null;
}
