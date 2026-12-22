/**
 * REQ-1400: estructura de navegación pública (header, menú móvil y pie por columnas). Puro: sin I/O.
 * Reglas del PO (7 nov 2026): header = Destinos · Experiencias · Traslados · Blog; Cómo funciona sale del header y
 * vive en el pie (Explora) y en el inicio; Nosotros, Blog y Contacto en el pie (Empresa); cada enlace aparece una vez en el menú móvil.
 */
import { ROUTES } from "@/destinations/lib/routes";
import { homeSections, type HomeSection } from "@/home/lib/sections";
import { PRIMERA_PIEZA_LABEL } from "@/tours/lib/menu";
import { PAGE_PATHS, type SitePages } from "@/site/lib/pages";
import { ACCOUNTS_ENABLED } from "@/lib/features";

/** REQ-11609: `lgOnly` = en escritorio solo desde lg (las regiones), para que el menú quepa; en el menú móvil siempre. */
export interface NavLink { href: string; label: string; lgOnly?: boolean }
export interface FooterColumn { title: string; links: NavLink[] }

export interface HeaderOptions {
  labels: { destinos: string; tours: string; transfers: string; blog: string };
  transfers: boolean;
  primeraPieza: boolean;
  blog: boolean;
  /** REQ-11609: Europa · Sudamérica · Asia, después de Destinos (como Mega Travel). */
  regiones?: NavLink[];
  /** REQ-11609: etiqueta de «Arma tu viaje»; sin ella (bandera apagada) no sale. */
  armaTuViaje?: string;
}

/** REQ-1400: Destinos (con la bandera de La Primera Pieza) · Experiencias · Traslados (bandera) · Blog (si hay artículos visibles). */
export function headerLinks(o: HeaderOptions): NavLink[] {
  const out: NavLink[] = [];
  if (o.primeraPieza) out.push({ href: ROUTES.destinos, label: o.labels.destinos });
  if (o.primeraPieza && o.regiones) out.push(...o.regiones.map((r) => ({ ...r, lgOnly: true }))); // REQ-11609
  out.push({ href: "/tours", label: o.labels.tours });
  if (o.transfers) out.push({ href: "/traslados", label: o.labels.transfers });
  if (o.armaTuViaje) out.push({ href: "/arma-tu-viaje", label: o.armaTuViaje }); // REQ-11609
  if (o.blog) out.push({ href: PAGE_PATHS.blog, label: o.labels.blog });
  return out;
}

/** REQ-1400: secciones del inicio para el menú móvil, sin Destinos (ya está en el header). */
export function mobileSectionLinks(lang: string, dayTrips = false): HomeSection[] {
  return homeSections(lang, { dayTrips })
    .filter((s) => s.href !== "/#destinos")
    .map((s, i) => ({ ...s, number: String(i + 1).padStart(2, "0") }));
}

export interface FooterOptions extends HeaderOptions {
  lang: string;
  pages: Partial<SitePages> | undefined;
  helpEnabled: boolean;
  whatsappUrl?: string;
  email?: string;
  /** REQ-1400: pilares activos del blog (topic cluster); solo se muestran con el blog visible. */
  pillars?: NavLink[];
  /** REQ-3335 (gate A3): guías de ciudad del idioma; cuando se pasan, reemplazan a los pilares en la columna «Guías». */
  guides?: NavLink[];
  /** REQ-11610: «Destinos que sorprenden» (alto impacto poco usuales). */
  sorprenden?: NavLink[];
}

const TITLES: Record<string, { explore: string; company: string; guides: string; help: string; sorprenden: string }> = {
  es: { explore: "Explora", company: "Empresa", guides: "Guías", help: "Ayuda", sorprenden: "Destinos que sorprenden" },
  en: { explore: "Explore", company: "Company", guides: "Guides", help: "Help", sorprenden: "Destinations that surprise" },
  // REQ-11427 REQ-11527
  pt: { explore: "Explorar", company: "Empresa", guides: "Guias", help: "Ajuda", sorprenden: "Destinos que surpreendem" },
  fr: { explore: "Explorer", company: "Entreprise", guides: "Guides", help: "Aide", sorprenden: "Destinations qui surprennent" },
  de: { explore: "Entdecken", company: "Unternehmen", guides: "Reiseführer", help: "Hilfe", sorprenden: "Überraschende Reiseziele" },
  it: { explore: "Esplora", company: "Azienda", guides: "Guide", help: "Aiuto", sorprenden: "Destinazioni che sorprendono" },
};
// REQ-11244 (PO, 11-12-2026: «que diga habla con Mila o como hagan los referentes»; reemplaza REQ-3431): el enlace de WhatsApp
// del pie se llama como el botón del home («Hablar con Mila»), primero en Ayuda, como el chat de soporte de los referentes.
// Regreso: MILA_EN_PIE = false vuelve a «WhatsApp» al final.
export const MILA_EN_PIE = true;
const LABELS: Record<string, { howItWorks: string; help: string; whatsapp: string }> = {
  es: { howItWorks: "Cómo funciona", help: "Centro de ayuda", whatsapp: MILA_EN_PIE ? "Hablar con Mila" : "WhatsApp" },
  en: { howItWorks: "How it works", help: "Help center", whatsapp: MILA_EN_PIE ? "Talk to Mila" : "WhatsApp" },
  // REQ-11427 REQ-11527
  pt: { howItWorks: "Como funciona", help: "Central de ajuda", whatsapp: MILA_EN_PIE ? "Falar com a Mila" : "WhatsApp" },
  fr: { howItWorks: "Comment ça marche", help: "Centre d'aide", whatsapp: MILA_EN_PIE ? "Parler à Mila" : "WhatsApp" },
  de: { howItWorks: "So funktioniert's", help: "Hilfe-Center", whatsapp: MILA_EN_PIE ? "Mit Mila sprechen" : "WhatsApp" },
  it: { howItWorks: "Come funziona", help: "Centro assistenza", whatsapp: MILA_EN_PIE ? "Parla con Mila" : "WhatsApp" },
};

/** REQ-3458: el enlace a «La Primera Pieza» en el pie queda oculto, no borrado. */
export const FOOTER_PRIMERA_PIEZA = false;

/** REQ-1400: pie por columnas. Las páginas institucionales solo aparecen con su bandera encendida. */
export function footerColumns(o: FooterOptions): FooterColumn[] {
  const t = TITLES[o.lang] ?? TITLES.en;
  const l = LABELS[o.lang] ?? LABELS.en;
  const pageLabel = (k: keyof typeof PAGE_PATHS) => ({ href: PAGE_PATHS[k], label: pageText(k, o.lang) });

  const explore: NavLink[] = [
    ...(o.primeraPieza ? [{ href: ROUTES.destinos, label: o.labels.destinos }] : []),
    ...(o.primeraPieza ? o.regiones ?? [] : []), // REQ-11609
    { href: "/tours", label: o.labels.tours },
    ...(o.transfers ? [{ href: "/traslados", label: o.labels.transfers }] : []),
    { href: "/#como-funciona", label: l.howItWorks },
    // REQ-3458: «La Primera Pieza» fuera del pie (PO, 12 nov 2026). Regreso: FOOTER_PRIMERA_PIEZA = true.
    ...(o.primeraPieza && FOOTER_PRIMERA_PIEZA ? [{ href: ROUTES.primeraPieza, label: PRIMERA_PIEZA_LABEL }] : []),
  ];

  const company: NavLink[] = [];
  if (o.pages?.nosotros) company.push(pageLabel("nosotros"));
  if (o.blog) company.push({ href: PAGE_PATHS.blog, label: o.labels.blog });
  if (o.pages?.contacto) company.push(pageLabel("contacto"));

  const mila: NavLink[] = o.whatsappUrl ? [{ href: o.whatsappUrl, label: l.whatsapp }] : [];
  const help: NavLink[] = [
    ...(MILA_EN_PIE ? mila : []), // REQ-11244
    ...(o.helpEnabled ? [{ href: "/ayuda", label: l.help }] : []),
    ...(MILA_EN_PIE ? [] : mila),
    ...(o.email ? [{ href: `mailto:${o.email}`, label: o.email }] : []),
  ];

  const cols: FooterColumn[] = [
    { title: t.explore, links: explore },
    { title: t.company, links: company },
  ];
  if (o.primeraPieza && o.sorprenden?.length) cols.splice(1, 0, { title: t.sorprenden, links: o.sorprenden }); // REQ-11610
  // REQ-3335: las guías de ciudad mandan; los pilares del blog solo quedan como respaldo si no se pasan guías.
  if (o.guides !== undefined) {
    if (o.guides.length) cols.push({ title: t.guides, links: o.guides });
  } else if (o.blog && o.pillars?.length) cols.push({ title: t.guides, links: o.pillars });
  cols.push({ title: t.help, links: help });
  return cols;
}

const PAGE_TEXT: Record<string, Record<string, string>> = {
  es: { nosotros: "Nosotros", contacto: "Contacto" },
  en: { nosotros: "About us", contacto: "Contact" },
  // REQ-11427 REQ-11527
  pt: { nosotros: "Quem somos", contacto: "Contato" },
  fr: { nosotros: "À propos", contacto: "Contact" },
  de: { nosotros: "Über uns", contacto: "Kontakt" },
  it: { nosotros: "Chi siamo", contacto: "Contatti" },
};
function pageText(k: string, lang: string): string {
  return (PAGE_TEXT[lang] ?? PAGE_TEXT.en)[k];
}

/** REQ-1530/REQ-1595: «Mis reservas» y «Mi cuenta» existen (/mi-cuenta) y se muestran solo con ACCOUNTS_ENABLED. */
export const ACCOUNT_PAGES_READY = ACCOUNTS_ENABLED;
/** REQ-1595: rutas de la cuenta de cliente. */
export const ACCOUNT_ROUTES = { signIn: "/mi-cuenta/entrar", bookings: "/mi-cuenta/reservas", account: "/mi-cuenta" } as const;
/** REQ-1531: enlaces del Panel viejo (/dashboard/*, del sitio de Vercel) ocultos; esas páginas no existen. */
export const LEGACY_DASHBOARD_LINKS = false;

/** REQ-1530: con o sin sesión el header es el público; «Mis Reservas» solo con las páginas de cuenta listas. */
export function sessionNavLinks(
  pub: NavLink[],
  o: { loggedIn: boolean; accountPagesReady: boolean; myBookingsLabel: string },
): NavLink[] {
  return o.loggedIn && o.accountPagesReady ? [...pub, { href: ACCOUNT_ROUTES.bookings, label: o.myBookingsLabel }] : pub;
}

export interface PanelLink extends NavLink { icon: string }
const PANEL: Record<string, { trips: string; requests: string; rates: string; drafts: string; reviews: string }> = {
  es: { trips: "Gestor de viajes", requests: "Solicitudes", rates: "Tarifas de proveedores", drafts: "Borradores a proveedores", reviews: "Reseñas" },
  en: { trips: "Trip manager", requests: "Requests", rates: "Supplier rates", drafts: "Supplier drafts", reviews: "Reviews" },
};
/** REQ-1531: el Panel de ADMIN solo enlaza páginas que existen. REQ-11703: también Tarifas, Borradores y Reseñas. */
export function adminPanelLinks(lang: string): PanelLink[] {
  const t = PANEL[lang] ?? PANEL.en;
  return [
    { href: "/admin/viajes", label: t.trips, icon: "🧩" },
    { href: "/admin/solicitudes", label: t.requests, icon: "📋" },
    { href: "/admin/tarifas", label: t.rates, icon: "💱" }, // REQ-11703
    { href: "/admin/borradores", label: t.drafts, icon: "✉️" }, // REQ-11703
    { href: "/admin/resenas", label: t.reviews, icon: "⭐" }, // REQ-11703
  ];
}

/** REQ-11703: barra de arriba de cada pantalla del gestor (mismas secciones que el Panel), con la actual marcada. */
const SECCIONES = [
  { href: "/admin/viajes", label: "Viajes" },
  { href: "/admin/solicitudes", label: "Solicitudes" },
  { href: "/admin/tarifas", label: "Tarifas" },
  { href: "/admin/borradores", label: "Borradores" },
  { href: "/admin/resenas", label: "Reseñas" },
] as const;
export function adminSecciones(actual: string): { href: string; label: string; actual: boolean }[] {
  return SECCIONES.map((x) => ({ href: x.href, label: x.label, actual: x.href === actual }));
}
