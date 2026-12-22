/**
 * REQ-11799 (PO, 22-12-2026: «Si»): páginas por tipo de actividad y ciudad («Safaris en Arusha»), con la plantilla de las
 * atracciones. Solo ciudades que ya tenían 3 o más tours al agregarlas; si bajan de 3, la página deja de existir sola.
 * Fuera las que repiten una atracción (Masái Mara, Dubái, Safari Blue, Agafay) y Side, cuyos «safaris» son en buggy.
 */
import type { Atraccion } from "./atracciones-lista";

type Tipo = Pick<Atraccion, "slug" | "es" | "en" | "titulo"> & { ciudades: string };

const TIPOS: readonly Tipo[] = [
  { slug: "safaris", es: "Safaris", en: "Safaris", titulo: /\bsafari|game drive/, ciudades: "ke/nairobi tz/arusha tz/dar-es-salaam lk/tissamaharama lk/bahia-de-arugam eg/hurghada" },
  { slug: "senderismo", es: "Senderismo y trekking", en: "Hiking and trekking", titulo: /trekk?ing|\btrek\b|senderismo|caminata|\bhik(e|ing)|ascenso/, ciudades: "ar/ushuaia ar/el-calafate ar/el-chalten ar/la-cumbrecita ar/bariloche cl/santiago-de-chile cl/san-pedro-de-atacama cl/puerto-natales cl/coyhaique pe/cusco pe/arequipa pe/huaraz vn/sapa gr/atenas" },
  { slug: "kayak-y-rafting", es: "Kayak y rafting", en: "Kayaking and rafting", titulo: /rafting|kayak|canoa/, ciudades: "ar/bariloche ar/ushuaia ar/el-calafate es/sevilla lk/kitulgala co/san-gil" },
  { slug: "cuatrimoto-y-buggy", es: "Cuatrimoto y buggy", en: "ATV and buggy tours", titulo: /cuatrimoto|\bquads?\b|\batv|bugg(y|ies)/, ciudades: "br/pipa br/jericoacoara tr/side" },
  { slug: "buceo-y-snorkel", es: "Buceo y snorkel", en: "Diving and snorkeling", titulo: /buceo|snorkel|diving/, ciudades: "cl/isla-de-pascua eg/hurghada tz/zanzibar" },
  { slug: "canopy", es: "Canopy", en: "Canopy and zipline", titulo: /tirolesa|zip ?line|canopy/, ciudades: "ar/mendoza" },
  // REQ-11813: primera tanda de más tipos (Adri, 22-12-2026: «A», los 13 en dos tandas).
  { slug: "gastronomia", es: "Tours gastronómicos", en: "Food tours", titulo: /gastronom|\bfood\b|comida (callejera|local|tipica|tradicional)|\btapas\b|\btacos?\b|culinari|\bsabores\b/, ciudades: "mx/ciudad-de-mexico ec/quito gr/atenas pe/lima tr/estambul co/cartagena-co es/madrid us/nueva-york it/napoles vn/hoi-an vn/hanoi eg/el-cairo in/bombay in/delhi th/bangkok br/rio-de-janeiro kr/seul es/sevilla es/barcelona es/granada es/malaga es/santiago-de-compostela hu/budapest jp/tokio mt/la-valeta vn/ho-chi-minh de/berlin az/baku cn/pekin cn/xian co/medellin sk/bratislava es/valencia id/yakarta it/palermo ke/nairobi mx/merida ni/leon pt/lisboa pt/porto tz/zanzibar vn/da-nang" },
  { slug: "vino-y-catas", es: "Vino, cerveza y catas", en: "Wine and beer tasting", titulo: /\bvinos?\b|vinedo|bodegas?\b|\bcatas?\b|cerve(za|ce)|\bwine\b|whisky|tequila|mezcal|\bbeer\b/, ciudades: "ar/mendoza ar/cafayate uy/montevideo be/bruselas pt/porto pt/lisboa cz/praga ar/buenos-aires sk/bratislava am/erevan az/baku ge/tiflis ar/cordoba be/brujas es/malaga es/santiago-de-compostela it/florencia" },
  { slug: "paseos-en-barco", es: "Paseos en barco", en: "Boat tours and cruises", titulo: /\bbarco|crucero|navegaci|navegand|velero|catamaran|lancha|\bboat\b|\bcruise|\byate\b/, ciudades: "fr/paris hu/budapest vn/hoi-an tr/side ar/buenos-aires ar/ushuaia al/vlore tr/antalya ar/el-calafate nl/amsterdam pt/lisboa cz/praga tr/estambul br/rio-de-janeiro ec/islas-galapagos tr/alanya ar/bariloche cl/valdivia eg/el-cairo gr/atenas vn/ho-chi-minh" },
  { slug: "clases-y-talleres", es: "Clases y talleres", en: "Classes and workshops", titulo: /\bclases?\b|\btaller(es)?\b|workshop|\bcursos?\b|cooking class/, ciudades: "tr/estambul ar/buenos-aires vn/hoi-an cn/pekin kr/seul es/sevilla it/napoles jp/tokio uz/khiva" },
  { slug: "espectaculos", es: "Espectáculos y shows", en: "Shows and performances", titulo: /espectaculo|\bshows?\b|\btango\b|flamenco|cabaret|concierto/, ciudades: "ar/buenos-aires es/sevilla cn/pekin es/madrid hu/budapest br/rio-de-janeiro cn/chongqing" },
];

export const ACTIVIDADES: readonly Atraccion[] = TIPOS.flatMap(({ ciudades, ...t }) =>
  ciudades.split(" ").map((c) => { const [pais, ciudad] = c.split("/"); return { ...t, pais, ciudad, actividad: true }; }));
