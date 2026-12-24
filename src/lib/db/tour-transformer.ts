import { nombreCiudad } from '@/destinations/lib/ciudad-nombre';
import { sellerFor } from "@/ficha/lib/operator";
import { tituloSinGratuito } from '@/tours/lib/titulo-free-tour';
import { normalizeProviderTitle } from '@/ficha/lib/title-normalize';
import { publicRating } from "@/ficha/lib/rating-visibility";
import { Tour, MeetingPoint, CountryWithTranslations, CityWithTranslations, TourAPI, SupportedLanguage } from '@/types';
import type { TourWithRelations } from './repositories/tour-repository';
import { plainTitle } from '@/tours/lib/meeting-text';

// REQ-10652: nota y conteo que llegan a la pantalla, según el proveedor de la fila.
function publicRatingOf(dbTour: { providerId?: string | null; rating: unknown; reviewsNumber: number }): { rating: number | null; reviewsNumber: number } {
  const r = publicRating(dbTour.providerId, dbTour.rating ? Number(dbTour.rating) : null, dbTour.reviewsNumber);
  return { rating: r.rating, reviewsNumber: r.reviews };
}

/**
 * Transform a database tour with relations to the UI Tour format
 * Note: Translations should already be filtered by language in the query
 */
export function transformDBTourToUITour(dbTour: TourWithRelations, language: string = 'en'): Tour {
  // Get the first translation (should only be one for the requested language)
  const translation = dbTour.translations[0];
  
  // Extract city name from JSON translations object
  const cityTranslations = dbTour.city.translations as Record<string, string> | null;
  const cityName = nombreCiudad(cityTranslations?.[language] || cityTranslations?.en || `City ${dbTour.cityId}`, dbTour.cityId); // REQ-12336

  // Parse images from JSON
  const images = Array.isArray(dbTour.images)
    ? (dbTour.images as Array<string | { URL: string }>).map(img => typeof img === 'string' ? img : img.URL)
    : [];

  // Ensure titleImageURL is first (if it exists)
  const allImages = dbTour.titleImageURL
    ? [dbTour.titleImageURL, ...images.filter(img => img !== dbTour.titleImageURL)]
    : images;

  // Parse meeting point
  const meetingPoint = dbTour.meetingPoint as unknown as MeetingPoint;

  // Parse includes. REQ-10783: Tangol manda «&nbsp;» y etiquetas en los renglones; a texto plano.
  const includes = Array.isArray(dbTour.includes)
    ? (dbTour.includes as unknown[]).map((x) => (typeof x === 'string' ? plainTitle(x) ?? '' : '')).filter(Boolean)
    : [];

  return {
    id: dbTour.id,
    externalId: dbTour.externalId,
    // REQ-10995 (pedido de ficha D1): el título de Tangol se normaliza aquí para la plantilla de hoy (H1 y refetch del
    // cliente), igual que en el marcado (page-model) y en la plantilla única (adaptador): el name del marcado es el H1.
    title: String(dbTour.providerId ?? '').toLowerCase() === 'tangol' ? normalizeProviderTitle(translation?.title || '') : tituloSinGratuito(translation?.title || ''), // REQ-11573
    brief: translation?.brief || null,
    description: translation?.description || null,
    destination: cityName,
    // REQ-10651 (INC-022): el navegador recalcula el tour con esta función; la casilla Proveedor dice la marca que vende.
    provider: sellerFor((dbTour as { providerId?: string | null }).providerId, dbTour.providerTitle) ?? dbTour.providerTitle,
    providerId: (dbTour as { providerId?: string | null }).providerId ?? null, // REQ-11118
    operator: dbTour.providerTitle ?? null, // REQ-11118
    providerPhone: dbTour.providerPhone,
    price: Number(dbTour.priceValue),
    currency: dbTour.priceCurrency,
    images: allImages,
    titleImageURL: dbTour.titleImageURL,
    duration: dbTour.duration,
    meetingPoint,
    includes,
    // REQ-10652 (decisión 18): la nota de Tangol no sale al visitante; el dato sigue en la base para ordenar.
    ...publicRatingOf(dbTour),
    bookingURL: translation?.url || '',
    isActive: dbTour.isActive,
    createdAt: dbTour.createdAt,
  };
}

/**
 * Transform multiple DB tours to UI tours
 * Note: Translations should already be filtered by language in the query
 */
export function transformDBToursToUITours(dbTours: TourWithRelations[], language: string = 'en'): Tour[] {
  return dbTours.map(tour => transformDBTourToUITour(tour, language));
}

/**
 * Transform country from DB to UI format for filters
 */
export function transformCountryForFilter(country: CountryWithTranslations, language: string = 'en') {
  // Extract name from JSON translations object
  const translations = country.translations as Record<string, string> | null;
  const name = translations?.[language] || translations?.en || `Country ${country.id}`;
  
  return {
    id: country.id,
    name,
    count: country._count?.tours || 0,
  };
}

/**
 * Transform city from DB to UI format for filters
 */
export function transformCityForFilter(city: CityWithTranslations, language: string = 'en') {
  // Extract name from JSON translations object
  const translations = city.translations as Record<string, string> | null;
  const name = nombreCiudad(translations?.[language] || translations?.en || `City ${city.id}`, city.id); // REQ-12336
  
  return {
    id: city.id,
    name,
    count: city._count?.tours || 0,
  };
}

export function transformFTTourToUITour(ftTour: TourAPI, language: string): Tour {
  return {
    id: `ft-${ftTour.id}`,
    externalId: ftTour.id,
    title: tituloSinGratuito(ftTour.title[language as SupportedLanguage] || ''), // REQ-11573
    brief: ftTour.brief[language as SupportedLanguage] || '',
    description: ftTour.description[language as SupportedLanguage] || '',
    destination: ftTour.meetingPoint.title,
    provider: ftTour.providerTitle,
    providerPhone: ftTour.providerPhone,
    price: ftTour.price.value,
    currency: ftTour.price.currency,
    images: ftTour.images?.map(img => img.URL) || [],
    titleImageURL: ftTour.titleImageURL,
    duration: ftTour.length,
    meetingPoint: ftTour.meetingPoint,
    includes: ftTour.includes,
    rating: ftTour.rating,
    reviewsNumber: ftTour.reviewsNumber,
    videoURL: ftTour.videoURL,
    POIs: ftTour.POIs || [],
    bookingURL: ftTour.URLs[language as SupportedLanguage] || '',
    isActive: true,
    createdAt: new Date(),
  };
}