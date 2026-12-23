import { paidInRecommendations } from '@/booking/lib/flags';
import { taxonomyPublishEnabled } from "@/taxonomy/lib/publish";
import { JsonLd as ListJsonLd } from "@/components/destinations/JsonLd";
import { homeItemLists } from "@/seo/lib/listing-ld";
import { canonicalHrefs } from "@/seo/lib/itemlist";
import { getDestinations, siteUrl as siteBase } from "@/destinations/server";
import { homeTaxonomy } from "@/home/load";
import { SectionBoundary } from '@/components/common/SectionBoundary';
import { FromBlog } from '@/components/blog/FromBlog';
import { fromBlog } from '@/blog/related-server';
import { Navbar } from "@/components/layout";
import {
  HeroSearch,
  ProofStrip,
  PopularDestinations,
  FeaturedTours,
  HowItWorks,
  ContinentExplorer,
  MapSection,
  HomeReviews,
  ExpertCta,
  SiteFooter,
  WhatsAppBubble,
} from "@/components/home/v2";
import { loadHomeData } from "@/home/load";
import { mentionsProviderBrand } from "@/home/lib/brand";
import { cached, cacheKey, POLICY } from "@/cache/edge";
import { withRetry } from "@/tours/lib/d1-load";
import { createHighlightRepo } from "@/reviews/repository";
import { HashScroll } from "@/components/home/v2/HashScroll";
import { DayTripsCarousel } from "@/components/home/v2/DayTripsCarousel";
import { isHomeCarouselsEnabled } from "@/home/lib/flags";
import { loadFx, loadTripCards } from "@/trips/public-load";
import { priceLabelsFor } from "@/tours/lib/price-label";
import { conGrupo, loadGrupos } from "@/tours/grupo-load"; // REQ-11904
import { isPrimeraPiezaEnabled } from "@/tours/lib/menu";
import { contactFromEnv } from "@/booking/tour-summary";
import { getPrisma } from "@/lib/prisma";
import { isHelpVisible } from "@/help/lib/faq";
import { getRouteLanguage } from '@/i18n/server';
import { hubLocaleMetadata } from '@/i18n/metadata';
import { pageCopy } from '@/i18n/lib/copy';
import type { Metadata } from "next";
import { formatCount } from "@/home/lib/format";
import { loadCatalogTotal } from "@/catalog/snapshot";
import { experienciasDisponibles } from "@/tours/lib/available";
import { taxonomyFiltersEnabled } from "@/taxonomy/lib/filters";
import { withToursText } from "@/home/lib/hero";
import { escenaHrefs } from "@/home/lib/escenas"; // REQ-11806
import { JsonLd } from "@/components/destinations/JsonLd";
import { homeJsonLd } from "@/seo/lib/home-jsonld";
import { siteUrl } from "@/destinations/server";
import { withFinalHref, withFinalTripPath } from "@/tours/lib/card-sources";
import { slimDayTrip, slimHomeTour } from "@/home/lib/slim";
import { homeCandidatesMemo, homeGeoMemo, homeStatsMemo } from "@/home/candidates-cache"; // REQ-11412

// Lee catálogo y reseñas reales en cada visita.
export const dynamic = "force-dynamic";

// REQ-660…665 (Gate 3): con LOCALE_URLS_ENABLED, title, canonical y hreflang del idioma de la URL; sin ella, {} (los del layout, como hoy).
export async function generateMetadata(): Promise<Metadata> {
  const loc = await hubLocaleMetadata("/");
  if (!loc) return {};
  const c = pageCopy(loc.lang).home;
  return { title: { absolute: c.title }, description: c.description, ...loc.meta, openGraph: { title: c.ogTitle /* REQ-11547: compartir conserva el título firmado */, description: c.description, ...loc.meta.openGraph } };
}

export default async function Home() {
  const env = process.env as Record<string, string | undefined>;
  const prisma = getPrisma();
  const lang = await getRouteLanguage();
  // REQ-219 (y REQ-454): ningún carrusel del inicio muestra títulos con «FreeTour» / «Free Tour».
  const allTrips = await loadTripCards(lang);
  const ownTrips = allTrips.filter((t) => !mentionsProviderBrand(t.title));
  // REQ-014: tours de pago en recomendaciones solo con PAID_TOURS_ENABLED y PAID_TOURS_IN_RECOMMENDATIONS.
  const includePaid = paidInRecommendations(env);
  // REQ-450/453: medidor de reseñas y «Excursiones de un día» (CARRUSELES_HOME_ENABLED).
  const carousels = isHomeCarouselsEnabled(env.CARRUSELES_HOME_ENABLED);
  // REQ-032 (INC-003): el home ya no consulta D1 en cada visita; caché compartida 5 min.
  // T3 (REQ-406, REQ-407): destacados con la taxonomía solo con TAXONOMY_PUBLISH_ENABLED (apagada).
  const taxonomyOn = taxonomyPublishEnabled(env);
  const data = await cached(cacheKey("home", { lang, includePaid, carousels: String(carousels), tax: taxonomyOn, v: "carruseles-610-tipos-1260-proveedores-10515" }) /* REQ-520 forma de HomeTour; REQ-532…537 formato recalculado; REQ-10515/10516 */, POLICY.home, () =>
    withRetry(() => loadHomeData({ prisma, highlights: createHighlightRepo(prisma), includePaid, lang, carousels, ownTrips, taxonomy: homeTaxonomy(taxonomyOn), memoCandidates: homeCandidatesMemo, memoStats: homeStatsMemo, memoGeo: homeGeoMemo /* REQ-11412 */, prismaPorId: getPrisma({ todosLosProveedores: true }) /* REQ-11454 */ })),
  );
  // REQ-173 (INC-001): «8,054» se formatea aquí, en el servidor, con idioma fijo.
  const numLang = lang === "en" ? "en" : "es";
  // REQ-1346 (INC-008): el mismo total que el encabezado y el filtro de /tours: tours de Experiencias (mismo índice, sin
  // transporte) + viajes sin transporte. Si el índice falla, el conteo de antes (la sección no se cae).
  // REQ-11249: solo el total, de su llave chica; el inicio ya no arma el índice completo del catálogo (memoria del isolate).
  const toursEnExperiencias = await loadCatalogTotal(lang, taxonomyFiltersEnabled(env)).catch(() => null);
  const stats = toursEnExperiencias === null ? data.stats : { ...data.stats, tours: experienciasDisponibles(toursEnExperiencias, allTrips) };
  const counts = { tours: formatCount(stats.tours, numLang), cities: formatCount(data.stats.cities, numLang), countries: formatCount(data.stats.countries, numLang) };
  const hero = withToursText(data.hero, numLang);
  // REQ-170: EUR + «aprox. MXN» en las destacadas de pago (servidor, idioma fijo; INC-001), solo con PRIMERA_PIEZA_ENABLED.
  // REQ-453: también los tours de pago de «Excursiones de un día».
  const homeTours = [...data.featured, ...data.dayTrips.flatMap((d) => (d.type === "tour" ? [d.tour] : []))];
  const paid = isPrimeraPiezaEnabled(env.PRIMERA_PIEZA_ENABLED) ? homeTours.filter((t) => !t.isFree && t.price > 0) : [];
  const rates = paid.length ? await loadFx().catch(() => null) : null;
  const priceLabels = priceLabelsFor(conGrupo(paid, paid.length ? await loadGrupos() : {}).map((t) => ({ id: t.id, price: t.price, currency: t.currency, grupoMin: t.grupoMin })), rates, lang); // REQ-11904 // REQ-11427 REQ-11528: textos del precio en el idioma de la página
  const contact = contactFromEnv(env);
  // REQ-582: ItemList de los carruseles con la URL canónica de cada tarjeta. Si el árbol falla, sin resolver (nunca tumba el inicio).
  const tree = isPrimeraPiezaEnabled(env.PRIMERA_PIEZA_ENABLED) ? await getDestinations().catch(() => null) : null;
  const resolve = isPrimeraPiezaEnabled(env.PRIMERA_PIEZA_ENABLED) ? canonicalHrefs(tree) : undefined;
  const carouselLists = homeItemLists({ siteUrl: siteBase(), lang, featured: data.featured, dayTrips: data.dayTrips, resolve });
  // REQ-668 (Gate 3): las tarjetas enlazan la ficha final (LocalizedLink le pone el prefijo del idioma), sin el 301 de /tours/{id}.
  const fin = withFinalHref(resolve);
  const featured = data.featured.map(fin);
  // REQ-11524: los viajes y las reseñas también enlazan la ficha final (sin el 301 de /viajes ni de /tours/{id}).
  const finTrip = withFinalTripPath(resolve);
  // REQ-11756: ciudades y países enlazan su página de /destinos (sin el 301 de /tours?countryId=).
  const destinations = data.destinations.map((d) => ({ ...d, href: resolve?.get(`ciudad:${d.cityId}`) }));
  const continents = data.continents.map((k) => ({ ...k, top: k.top.map((t) => ({ ...t, href: resolve?.get(`pais:${t.countryId}`) })) }));
  const dayTrips = data.dayTrips.map((d) => (d.type === "tour" ? { ...d, tour: fin(d.tour) } : { ...d, trip: finTrip(d.trip) }));
  const reviews = data.reviews.map((r) => (r.tour ? { ...r, tour: fin(r.tour) } : r));
  const blog = fromBlog(null, lang); // REQ-11268: «Del blog» con los 3 más recientes
  const footer = { whatsapp: contact.whatsapp, email: env.EMAIL_REPLY_TO, socials: contact.socials };

  return (
    <div className="min-h-screen bg-background">
      {/* REQ-575: WebSite (SearchAction) y Organization en el HTML servido. */}
      <JsonLd data={homeJsonLd(siteUrl(), contact.socials)} />
      {/* Header y footer se conservan como están (decisión del PO) */}
      <Navbar overHero />
      <main className="tp-dark">
        <HeroSearch slides={hero} quickCities={destinations.slice(0, 5)} sceneHrefs={escenaHrefs(tree, lang)} />
        <ProofStrip stats={stats} counts={counts} />
        <PopularDestinations destinations={destinations} totalCities={data.stats.cities} />
        <FeaturedTours tours={featured.map((t) => slimHomeTour(t, lang)) /* REQ-857; REQ-668 conserva href */} priceLabels={priceLabels} hasMore={data.carouselMore?.elegidos ?? false} />
        {/* REQ-452: el carrusel de viajes de proveedores con una afirmación falsa se borró (PO, 6 nov 2026). */}
        <SectionBoundary name="carrusel-excursiones"><DayTripsCarousel items={dayTrips.map((d) => slimDayTrip(d, lang)) /* REQ-857; REQ-668 */} priceLabels={priceLabels} hasMore={data.carouselMore?.excursiones ?? false} /></SectionBoundary>
        {carouselLists.length > 0 && <ListJsonLd data={carouselLists} />}
        <HowItWorks bookingsEnabled={env.BOOKINGS_ENABLED === "true"} />
        <ContinentExplorer continents={continents} />
        <MapSection />
        <HomeReviews reviews={reviews} average={data.stats.rating} />
        <SectionBoundary name="del-blog"><FromBlog cards={blog.cards} guide={null} lang={lang} className="mx-auto max-w-[1280px] scroll-mt-24 px-4 pt-24 md:px-8 md:pt-28" /></SectionBoundary>
        <ExpertCta whatsapp={contact.whatsapp} />
      </main>
      <SiteFooter contact={footer} helpEnabled={isHelpVisible(env.BOOKINGS_ENABLED)} />
      <WhatsAppBubble whatsapp={contact.whatsapp} />
      <HashScroll />
    </div>
  );
}
