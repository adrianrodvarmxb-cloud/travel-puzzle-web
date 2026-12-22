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
];

export const ACTIVIDADES: readonly Atraccion[] = TIPOS.flatMap(({ ciudades, ...t }) =>
  ciudades.split(" ").map((c) => { const [pais, ciudad] = c.split("/"); return { ...t, pais, ciudad, actividad: true }; }));
