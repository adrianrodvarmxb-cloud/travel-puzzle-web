import { formatCount } from "./format";

/** Carrusel principal: fotos rescatadas que llevan a los tours reales de su ciudad. */

/** Foto y nombres (en inglés, como vienen de Freetour) de cada ciudad del carrusel. */
/** `focus`: punto de la foto que debe quedar a la vista al recortarla (CSS object-position); por defecto el centro. */
/**
 * `focusMobile`: encuadre en celular (PO, 17-12-2026: «centra las imágenes… sobre todo en la vista móvil»).
 * En celular la foto horizontal se ve a ~1/3 de su ancho, así que el valor X deja el motivo principal
 * (Merlion, lancha, zona hotelera, cúpulas, Huayna Picchu, calle) al centro de la pantalla.
 * Folio PENDIENTE por el congelamiento hasta el 20-12-2026.
 */
/** `imageMobile`: foto vertical solo para celular (PO, 17-12-2026, «A y C»: Santorini). Folio PENDIENTE. */
export const HERO_CITIES: { image: string; imageMobile?: string; aliases: string[]; focus?: string; focusMobile: string }[] = [
  { image: "/home/hero/singapur.webp", aliases: ["singapore"], focus: "74% 50%", focusMobile: "80% 50%" },
  { image: "/home/hero/venecia.webp", aliases: ["venice"], focus: "66% 50%", focusMobile: "64% 50%" },
  { image: "/home/hero/cancun.webp", aliases: ["cancun", "cancún"], focus: "55% 50%", focusMobile: "42% 50%" },
  // Foto vertical: «Blue domes in Oia Santorini», Ace Lucas, Unsplash (licencia Unsplash, uso comercial libre).
  { image: "/home/hero/santorini.webp", imageMobile: "/home/hero/santorini-vertical.webp", aliases: ["santorini", "fira", "oia", "thira"], focus: "72% 70%", focusMobile: "50% 50%" },
  { image: "/home/hero/machu-picchu.webp", aliases: ["cusco", "cuzco", "aguas calientes", "machu picchu"], focus: "45% 55%", focusMobile: "40% 50%" },
  { image: "/home/hero/tokio.webp", aliases: ["tokyo"], focusMobile: "50% 50%" },
];

/** Variables CSS del encuadre: el componente usa `--hero-focus-m` en celular y `--hero-focus` desde md (solo CSS, sin diferencias servidor/navegador). */
// REQ-11681: encuadre propio en celular (focusMobile) y foto vertical opcional (PR #1358)
export function heroFocusStyle(focus: string, focusMobile: string): Record<"--hero-focus" | "--hero-focus-m", string> {
  return { "--hero-focus": focus, "--hero-focus-m": focusMobile };
}

export interface HeroCity {
  cityId: number;
  countryId: number;
  tours: number;
  names: Record<string, string>;
}

export interface HeroSlide {
  image: string;
  focus: string;
  /** Puede faltar en datos guardados antes del 17-12-2026; entonces se usa `focus`. */
  focusMobile?: string;
  /** Foto vertical para celular, si la ciudad tiene una. */
  imageMobile?: string;
  href: string;
  tours: number;
  /** REQ-173 (INC-001): el número ya formateado en el servidor («1,343»). */
  toursText?: string;
  names: Record<string, string>;
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Una diapositiva por foto cuya ciudad tiene tours (la de más tours si hay varias); en el orden del carrusel. */
export function pickHeroSlides(cities: HeroCity[]): HeroSlide[] {
  return HERO_CITIES.flatMap(({ image, imageMobile, aliases, focus = "50% 50%", focusMobile }) => {
    const keys = aliases.map(norm);
    const match = cities
      .filter((c) => c.tours > 0 && keys.includes(norm(c.names.en ?? "")))
      .sort((a, b) => b.tours - a.tours)[0];
    return match ? [{ image, ...(imageMobile ? { imageMobile } : {}), focus, focusMobile, href: `/tours?countryId=${match.countryId}&cityId=${match.cityId}`, tours: match.tours, names: match.names }] : [];
  });
}

/**
 * El carrusel se guarda en caché hasta 3 h (memo «hero», REQ-11412) con el encuadre de cuando se armó.
 * Aquí se vuelve a poner el encuadre de la lista actual, para que un ajuste se vea sin esperar a la caché.
 * Folio PENDIENTE por el congelamiento hasta el 20-12-2026.
 */
export function withCurrentFocus(slides: HeroSlide[]): HeroSlide[] {
  return slides.map((s) => {
    const c = HERO_CITIES.find((h) => h.image === s.image);
    return c ? { ...s, focus: c.focus ?? "50% 50%", focusMobile: c.focusMobile, ...(c.imageMobile ? { imageMobile: c.imageMobile } : {}) } : s;
  });
}

/** Nombres en inglés que hay que buscar en el catálogo para armar el carrusel. */
export const HERO_SEARCH_NAMES = HERO_CITIES.flatMap((c) => c.aliases);

// REQ-173 (INC-001): la tarjeta «EN PANTALLA» recibe el número formateado en el servidor («1,343 experiencias»).
export function withToursText(slides: HeroSlide[], lang: string): HeroSlide[] {
  return slides.map((s) => ({ ...s, toursText: formatCount(s.tours, lang) }));
}
