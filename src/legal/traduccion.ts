/**
 * REQ-10802 · Raíz de I/O de las traducciones legales: lee el idioma de la ruta y carga la traducción.
 * La decisión es pura (lib/traducciones); aquí solo se arman los datos para la página.
 */
import type { Metadata } from "next";
import type { SupportedLanguage } from "@/types";
import { pageOpenGraph } from "@/seo/lib/meta";
import { cargarTraducciones } from "./lib/traducciones/cargar";
import { versionTraducida, type DocumentoLegal, type VersionTraducida } from "./lib/traducciones";
import { metaLegal } from "./lib/traducciones/meta";

export interface LegalEnIdioma { lang: SupportedLanguage; version: VersionTraducida | null }

// REQ-10802
export async function legalEnIdioma(doc: DocumentoLegal, espanolVigente: string, deps: { lang: () => Promise<SupportedLanguage> }): Promise<LegalEnIdioma> {
  const lang = await deps.lang();
  if (lang === "es") return { lang, version: null };
  return { lang, version: versionTraducida(doc, lang, espanolVigente, await cargarTraducciones(lang)) };
}

// REQ-10802: metadata de la página legal en su idioma. En español, la de siempre (`es`) más el hreflang a la versión en
// inglés si está al día; en otro idioma, title y description traducidos y canonical/hreflang de metaLegal.
export async function metadataLegal(o: {
  doc: DocumentoLegal; path: string; espanolVigente: string; siteUrl: string; es: Metadata & { title: string; description: string };
  lang: () => Promise<SupportedLanguage>;
}): Promise<Metadata> {
  const { lang, version } = await legalEnIdioma(o.doc, o.espanolVigente, { lang: o.lang });
  const enAlDia = !!versionTraducida(o.doc, "en", o.espanolVigente, await cargarTraducciones("en"));
  const m = metaLegal({ siteUrl: o.siteUrl, path: o.path, lang, traducida: !!version, enAlDia });
  const languages = m.languages ? { languages: m.languages } : {};
  if (lang === "es") return { ...o.es, alternates: { ...o.es.alternates, ...languages } };
  if (!version) return { ...o.es, robots: { index: false, follow: true } };
  const page = { title: version.title, description: version.description };
  return {
    ...page,
    alternates: { canonical: m.canonical, ...languages },
    openGraph: pageOpenGraph({ ...page, url: m.canonical, lang }), // REQ-11280
    robots: o.es.robots ?? (m.index ? undefined : { index: false, follow: true }),
  };
}
