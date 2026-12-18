/**
 * REQ-11360 (frente #1206; auditoría con API, hallazgo 11; referente 14): cuando no hubo lugar o el operador no
 * confirmó, el correo al cliente ofrece 2-3 alternativas de la misma ciudad y el enlace al calendario de la misma
 * ficha, y dice «no se te cobró». Puro: elige y pinta; la carga de candidatos la hace `../alternativas.ts`.
 * Nunca ofrece tours de FREETOUR (promoverlos por correo requiere autorización escrita; cumplimiento-freetour B3).
 */
import { esc, UI } from "@/notifications/lib/email-layout";
import { BRAND as B } from "@/notifications/lib/brand";

export interface CandidatoAlternativa {
  titulo: string;
  /** Ruta del sitio (/tours/…, /viajes/…) o URL completa. */
  url: string;
  proveedor?: string | null;
}

export interface Alternativa { titulo: string; url: string }

export interface AlternativasCorreo {
  alternativas: Alternativa[];
  /** Calendario de la misma ficha (otra fecha); null si no hay. */
  calendarioUrl: string | null;
}

const abs = (site: string, u: string) => (/^https?:\/\//.test(u) ? u : `${site.replace(/\/+$/, "")}${u.startsWith("/") ? "" : "/"}${u}`);

/** Hasta `max` alternativas sin repetir, sin la ficha reservada y sin FREETOUR. */
// REQ-11360
export function elegirAlternativas(cands: readonly CandidatoAlternativa[], o: { site: string; excluir: readonly string[]; max?: number }): Alternativa[] {
  const max = o.max ?? 3;
  const fuera = new Set(o.excluir.map((u) => abs(o.site, u)));
  const vistos = new Set<string>();
  const out: Alternativa[] = [];
  for (const c of cands) {
    if ((c.proveedor ?? "").trim().toLowerCase() === "freetour") continue;
    const titulo = c.titulo.replace(/\s+/g, " ").trim();
    if (!titulo || !c.url) continue;
    const url = abs(o.site, c.url);
    if (!/^https?:\/\//.test(url) || fuera.has(url) || vistos.has(url)) continue;
    vistos.add(url);
    out.push({ titulo, url });
    if (out.length >= max) break;
  }
  return out;
}

const T = {
  es: { title: "Otras opciones en la misma ciudad", calendar: "Ver otras fechas de este mismo tour", sinCobro: "No se te cobró nada." },
  en: { title: "Other options in the same city", calendar: "See other dates for this same tour", sinCobro: "You were not charged anything." },
  // REQ-11539
  pt: { title: "Outras opções na mesma cidade", calendar: "Ver outras datas deste mesmo tour", sinCobro: "Você não foi cobrado." },
  fr: { title: "Autres options dans la même ville", calendar: "Voir d'autres dates pour cette même visite", sinCobro: "Rien ne vous a été facturé." },
  de: { title: "Weitere Optionen in derselben Stadt", calendar: "Andere Termine für dieselbe Tour ansehen", sinCobro: "Ihnen wurde nichts berechnet." },
  it: { title: "Altre opzioni nella stessa città", calendar: "Vedi altre date per questo stesso tour", sinCobro: "Non ti è stato addebitato nulla." },
} as const;

/** Bloque HTML y líneas de texto para un correo; vacío si no hay nada que ofrecer. */
// REQ-11360
export function bloqueAlternativas(a: AlternativasCorreo | null | undefined, lang: "es" | "en" | "pt" | "fr" | "de" | "it" = "es"): { html: string; text: string[] } {
  const alts = (a?.alternativas ?? []).filter((x) => /^https?:\/\//.test(x.url)).slice(0, 3);
  const cal = a?.calendarioUrl && /^https?:\/\//.test(a.calendarioUrl) ? a.calendarioUrl : null;
  if (!alts.length && !cal) return { html: "", text: [] };
  const t = T[lang];
  const link = (href: string, label: string) => `<a href="${esc(href)}" style="font-size:14px;font-weight:700;color:${B.lightBlue};text-decoration:none">${esc(label)} →</a>`;
  const html = `<div data-alternativas style="margin-top:18px;padding:14px 16px;border:1px solid ${UI.LINE};border-radius:12px">
${cal ? `<p style="margin:0 0 10px">${link(cal, t.calendar)}</p>` : ""}${alts.length ? `<p style="margin:0 0 6px;font-weight:700;color:${UI.N9}">${esc(t.title)}</p>${alts.map((x) => `<p style="margin:4px 0">${link(x.url, x.titulo)}</p>`).join("")}` : ""}
</div>`;
  const text = [...(cal ? [`${t.calendar}: ${cal}`] : []), ...(alts.length ? [t.title, ...alts.map((x) => `- ${x.titulo}: ${x.url}`)] : [])];
  return { html, text };
}

/** La frase «no se te cobró» en el idioma. */
// REQ-11360
export const sinCobro = (lang: "es" | "en" | "pt" | "fr" | "de" | "it" = "es") => T[lang].sinCobro;
