/**
 * Pilares del blog (plan del 6 nov 2026, §1; Gate A pendiente de firma). Puro.
 * «bloqueado» = no se pinta ni enlaza (Asia espera su inventario).
 * La página comercial apunta a /destinos/{pais} solo con PRIMERA_PIEZA_ENABLED; apagada, al buscador de /tours
 * (nunca a una ruta que da 404).
 * REQ-977: las rutas de país son por código (/destinos/cn, /pe, /co); /destinos/china daba 404.
 * REQ-978: pilar «Ciudad de México», derivado del catálogo (77 experiencias el 6 nov 2026).
 */
export interface Pillar {
  slug: string;
  name: string;
  h1: string;
  term: string;
  intro: string;
  status: "activo" | "bloqueado";
  commercial: { label: string; destinos: string | null; search: string };
}

export const PILLARS: Pillar[] = [
  {
    slug: "china", name: "China desde México", h1: "Viajar a China desde México", term: "viajar a china desde mexico",
    intro: "Guías para preparar tu viaje a China desde México: documentos, pagos, conexión, rutas y temporadas.",
    status: "activo", commercial: { label: "Ver viajes a China", destinos: "/destinos/cn", search: "China" },
  },
  {
    slug: "peru", name: "Perú y Machu Picchu", h1: "Viajar a Perú desde México", term: "viajar a peru desde mexico",
    intro: "Guías para preparar tu viaje a Perú desde México: cómo llegar a Machu Picchu, boletos, altura y rutas.",
    status: "activo", commercial: { label: "Ver viajes a Perú", destinos: "/destinos/pe", search: "Perú" },
  },
  {
    slug: "colombia", name: "Colombia desde México", h1: "Viajar a Colombia desde México", term: "viajar a colombia desde mexico",
    intro: "Guías para preparar tu viaje a Colombia desde México: requisitos, presupuesto y rutas.",
    status: "activo", commercial: { label: "Ver viajes a Colombia", destinos: "/destinos/co", search: "Colombia" },
  },
  {
    slug: "europa", name: "Europa, primer viaje", h1: "Viajar a Europa desde México", term: "viajar a europa desde mexico",
    intro: "Guías para tu primer viaje a Europa desde México: requisitos, qué ciudades elegir y cómo recorrerlas.",
    status: "activo", commercial: { label: "Ver tours en Europa", destinos: null, search: "Europa" },
  },
  {
    slug: "mexico", name: "Ciudad de México", h1: "Qué hacer en la Ciudad de México", term: "que hacer en la ciudad de mexico",
    intro: "Guías para recorrer la Ciudad de México: recorridos a pie, visitas guiadas y cómo moverte.",
    status: "activo", commercial: { label: "Ver experiencias en la Ciudad de México", destinos: "/destinos/mx/ciudad-de-mexico", search: "Ciudad de México" },
  },
  // REQ-11268: pilares nuevos del mapa (docs/seo/mapa-clusteres.md), con búsqueda real e inventario publicado.
  // Sin artículos publicados su página da 404 y no se enlazan (pillarsWithPosts), así que solo suman.
  {
    slug: "argentina", name: "Argentina desde México", h1: "Viajar a Argentina desde México", term: "viajar a argentina desde mexico",
    intro: "Guías para preparar tu viaje a Argentina desde México: requisitos, presupuesto, Buenos Aires, Patagonia e Iguazú.",
    status: "activo", commercial: { label: "Ver experiencias en Argentina", destinos: "/destinos/ar", search: "Argentina" },
  },
  {
    slug: "brasil", name: "Brasil desde México", h1: "Viajar a Brasil desde México", term: "viajar a brasil desde mexico",
    intro: "Guías para preparar tu viaje a Brasil desde México: requisitos, vacunas, Río de Janeiro, São Paulo e Iguazú.",
    status: "activo", commercial: { label: "Ver experiencias en Brasil", destinos: "/destinos/br", search: "Brasil" },
  },
  {
    slug: "chile", name: "Chile desde México", h1: "Viajar a Chile desde México", term: "viajar a chile desde mexico",
    intro: "Guías para preparar tu viaje a Chile desde México: requisitos, Santiago, Atacama y Patagonia.",
    status: "activo", commercial: { label: "Ver experiencias en Chile", destinos: "/destinos/cl", search: "Chile" },
  },
  {
    slug: "ecuador", name: "Ecuador y Galápagos", h1: "Viajar a Ecuador desde México", term: "viajar a ecuador desde mexico",
    intro: "Guías para preparar tu viaje a Ecuador desde México: requisitos, Quito, Galápagos y la altura.",
    status: "activo", commercial: { label: "Ver experiencias en Ecuador", destinos: "/destinos/ec", search: "Ecuador" },
  },
  {
    slug: "caribe-mexicano", name: "Caribe mexicano", h1: "Qué hacer en Cancún y el Caribe mexicano", term: "que hacer en cancun",
    intro: "Guías para Cancún, Tulum y Cozumel: tours, cenotes, zonas arqueológicas y cómo elegir.",
    status: "activo", commercial: { label: "Ver experiencias en Cancún", destinos: "/destinos/mx/cancun", search: "Cancún" },
  },
  {
    // REQ-12050: con costo primero: el botón lleva a las visitas guiadas; la guía enlaza La Primera Pieza al final.
    slug: "free-tours", name: "Free tours", h1: "Qué es un free tour y cómo funciona", term: "que es un free tour",
    intro: "Cómo funcionan los free tours: reserva, propina al guía y qué esperar.",
    status: "activo", commercial: { label: "Ver visitas guiadas", destinos: null, search: "visita guiada" },
  },
];

export const pillarBySlug = (slug: string) => PILLARS.find((p) => p.slug === slug) ?? null;
export const PILLAR_SLUGS = PILLARS.map((p) => p.slug) as [string, ...string[]];

/** Página comercial del pilar sin enlazar rutas apagadas. */
export function commercialHref(p: Pillar, primeraPieza: boolean): string {
  return primeraPieza && p.commercial.destinos ? p.commercial.destinos : `/tours?search=${encodeURIComponent(p.commercial.search)}`;
}

/** Rutas que hoy dan 404 si su bandera está apagada (el verificador de enlaces las rechaza). */
export function offRoutes(flags: { primeraPieza: boolean }): RegExp[] {
  return [...(flags.primeraPieza ? [] : [/^\/destinos(\/|$)/, /^\/la-primera-pieza(\/|$)/]), /^\/trenes(\/|$)/];
}
