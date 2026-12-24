import type { PrismaClient } from "@prisma/client";
import type { EmailLang } from "@/notifications/lib/booking-email";
import type { MoreTour, TourSummary } from "./notify";
import { mixRecommendations } from "./lib/recommendations";
import { scrubName } from "@/tours/lib/provider-text";

/** Título, proveedor, duración y punto de encuentro del tour (de nuestro catálogo en D1). */
export async function getTourSummary(prisma: PrismaClient, tourExternalId: number, lang: EmailLang): Promise<TourSummary | null> {
  const tour = await prisma.tour.findUnique({
    where: { providerId_externalId: { providerId: 'freetour', externalId: tourExternalId } }, // REQ-1623
    select: {
      providerTitle: true, duration: true, meetingPoint: true, titleImageURL: true, images: true, priceValue: true,
      id: true, rating: true, reviewsNumber: true, city: { select: { translations: true } }, country: { select: { code: true, iso2: true } },
      translations: { select: { language: true, title: true } },
    },
  });
  if (!tour) return null;
  // REQ-1246 (D31): el título sale sin la plataforma.
  const title = scrubName(tour.translations.find((t) => t.language === lang)?.title ?? tour.translations.find((t) => t.language === "en")?.title ?? tour.translations[0]?.title);
  if (!title) return null;
  const imgs = (Array.isArray(tour.images) ? (tour.images as { URL?: string }[]) : []).map((i) => i?.URL).filter((u): u is string => typeof u === "string" && u.startsWith("https://"));
  const hero = tour.titleImageURL?.startsWith("https://") ? tour.titleImageURL : imgs[0] ?? null;
  return {
    title,
    provider: tour.providerTitle,
    duration: tour.duration,
    meetingPoint: tour.meetingPoint,
    imageUrl: hero,
    galleryUrls: imgs.filter((u) => u !== hero).slice(0, 2),
    isFree: Number(tour.priceValue) === 0,
    rating: tour.rating && tour.reviewsNumber > 0 ? { value: Number(tour.rating), count: tour.reviewsNumber } : null,
    cityName: cityName(tour.city?.translations, lang),
    pageId: tour.id,
    country: tour.country?.iso2 ?? tour.country?.code ?? null, // REQ-12289
  };
}

/** Nombre de la ciudad en el idioma pedido (las traducciones vienen como JSON { es, en, … }). */
export function cityName(translations: unknown, lang: EmailLang): string | null {
  const o = (translations ?? {}) as Record<string, unknown>;
  const v = o[lang] ?? o.en;
  return typeof v === "string" && v.trim() ? v : null;
}

/**
 * Hasta 3 tours más en la misma ciudad, los más reseñados de cada tipo,
 * mezclados 60 % de pago / 40 % free tour (ver lib/recommendations).
 */
export async function getMoreTours(
  prisma: PrismaClient,
  tourExternalId: number,
  lang: EmailLang,
  siteUrl: string,
  opts: { includePaid?: boolean } = {}
): Promise<MoreTour[]> {
  const tour = await prisma.tour.findUnique({ where: { providerId_externalId: { providerId: 'freetour', externalId: tourExternalId } }, select: { cityId: true } }) // REQ-1623;
  if (!tour) return [];
  const includePaid = opts.includePaid ?? false;
  const base = { cityId: tour.cityId, isActive: true, externalId: { not: tourExternalId }, titleImageURL: { startsWith: "https://" } };
  // REQ-11454: solo los idiomas que se usan abajo (lang → en), no los 6 por tour.
  const select = { id: true, titleImageURL: true, rating: true, priceValue: true, translations: { where: { language: { in: [lang, "en"] as string[] } }, select: { language: true, title: true } } } as const;
  const [paid, free] = await Promise.all([
    includePaid ? prisma.tour.findMany({ where: { ...base, priceValue: { gt: 0 } }, orderBy: [{ reviewsNumber: "desc" }], take: 3, select }) : Promise.resolve([]),
    prisma.tour.findMany({ where: { ...base, priceValue: 0 }, orderBy: [{ reviewsNumber: "desc" }], take: 3, select }),
  ]);
  const site = siteUrl.replace(/\/+$/, "");
  return mixRecommendations(paid, free, 3, includePaid).flatMap((o) => {
    const title = scrubName(o.translations.find((t) => t.language === lang)?.title ?? o.translations.find((t) => t.language === "en")?.title); // REQ-1246
    if (!title || !o.titleImageURL) return [];
    return [{ title, url: `${site}/tours/${o.id}`, imageUrl: o.titleImageURL, rating: o.rating ? Number(o.rating) : null, isFree: Number(o.priceValue) === 0, source: "freetour" as const }];
  });
}

/** Canales de contacto desde la configuración (cada uno es opcional). */
export function contactFromEnv(env: Record<string, string | undefined>) {
  const socials = (
    [
      ["Instagram", env.SOCIAL_INSTAGRAM],
      ["Facebook", env.SOCIAL_FACEBOOK],
      ["TikTok", env.SOCIAL_TIKTOK],
      ["YouTube", env.SOCIAL_YOUTUBE],
    ] as const
  )
    .filter(([, url]) => !!url)
    .map(([name, url]) => ({ name, url: url as string }));
  return { whatsapp: env.WHATSAPP_NUMBER || undefined, socials, assistantUrl: env.ASSISTANT_URL || undefined };
}

/** Organizador de la invitación de calendario: el correo de EMAIL_FROM ("Travel Puzzle <reservas@…>"). */
export function calendarFromEnv(env: Record<string, string | undefined>) {
  const m = /<([^>]+@[^>]+)>/.exec(env.EMAIL_FROM ?? "") ?? /^\s*([^\s<>]+@[^\s<>]+)\s*$/.exec(env.EMAIL_FROM ?? "");
  return m ? { organizerEmail: m[1] } : undefined;
}
