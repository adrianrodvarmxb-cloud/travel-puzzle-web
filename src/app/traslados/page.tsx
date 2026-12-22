import type { Metadata } from 'next';
import { hubLocaleMetadata } from '@/i18n/metadata';
import { pageCopy } from '@/i18n/lib/copy';
import Link from '@/components/i18n/LocalizedLink';
import { notFound } from 'next/navigation';
import { Navbar } from '@/components/layout';
import { SiteFooter } from '@/components/home/v2/SiteFooter';
import { WhatsAppBubble } from '@/components/home/v2/WhatsAppBubble';
import { contactFromEnv } from '@/booking/tour-summary';
import { TransfersWidget } from '@/components/transfers/TransfersWidget';
import { transfersWidgetUrl } from '@/transfers/lib/widget';
import { trasladosView } from '@/transfers/lib/page-mode';
import { hubIn, trasladosCopy } from '@/transfers/lib/hub-copy'; // REQ-11784
import { getRouteLanguage } from '@/i18n/server';
import { SectionBoundary } from '@/components/common/SectionBoundary';
import { ComplementsHub } from '@/components/companions/ComplementsHub';
import { DEFAULT_REGISTRY, hubModel } from '@/companions/lib/registry';
import { providerCities, type TripCitiesDb } from '@/companions/load';
import { providerCitiesMemo } from '@/companions/cities-cache';
import { getPrisma } from '@/lib/prisma';
import { loadTripCards } from '@/trips/public-load';
import { TRANSPORT_SECTION_ID, transportTrips } from '@/trips/lib/public';
import { leerTripCard, unaTarjetaPorMarca } from '@/trips/lib/equivalentes';
import { tripCopy } from '@/trips/lib/copy';
import { ExperienceCard } from '@/components/tours/ExperienceCard';
import { fromTripCard, withFinalTripPath } from '@/tours/lib/card-sources';
import { canonicalHrefs, itemListJsonLd } from '@/seo/lib/itemlist'; // REQ-11755
import { breadcrumbJsonLd } from '@/seo/lib/jsonld';
import { getDestinations, siteUrl } from '@/destinations/server';
import { JsonLd } from '@/components/destinations/JsonLd';

export const dynamic = 'force-dynamic';

// REQ-660…665 (Gate 3): con LOCALE_URLS_ENABLED, título, canonical y hreflang del idioma de la URL; sin ella, como hoy.
export async function generateMetadata(): Promise<Metadata> {
  const loc = await hubLocaleMetadata('/traslados');
  const c = pageCopy(loc?.lang ?? 'es');
  return { title: c.traslados.title, description: c.traslados.description, alternates: { canonical: '/traslados' }, ...loc?.meta };
}

/**
 * REQ-028: visible solo con TRANSFERS_ENABLED="true".
 * REQ-120 / REQ-121: con ARMA_TU_VIAJE_ENABLED="true" la página es el hub «Transporte» (complementos del
 * carrito, armado desde el registro) y el cuadro suelto se oculta; con la bandera apagada se queda como hoy.
 */
/** REQ-121: hub de complementos desde el registro; ciudades de Big Bus (y otros en modo solicitud) del gestor de viajes. */
async function loadHub(env: Record<string, string | undefined>) {
  const contact = contactFromEnv(env);
  const requestEntries = DEFAULT_REGISTRY.filter((e) => e.adapter === 'request');
  // getPrisma() dentro de la llamada: si la base no está, providerCities lo atrapa y devuelve [].
  const db: TripCitiesDb = { trip: { findMany: (args) => (getPrisma() as unknown as TripCitiesDb).trip.findMany(args) } };
  const cities = await Promise.all(requestEntries.map(async (e) => [e.id, await providerCities(db, e.provider, providerCitiesMemo) /* REQ-11454 */] as const));
  return hubModel(DEFAULT_REGISTRY, { whatsapp: contact.whatsapp, citiesByEntry: Object.fromEntries(cities) });
}

export default async function TrasladosPage() {
  const env = process.env as Record<string, string | undefined>;
  const { mode, transport, found } = trasladosView(env);
  const lang = await getRouteLanguage(); // REQ-11784: toda la página en el idioma de la visita
  const c = trasladosCopy(lang);
  if (!found) notFound();
  const hub = mode === 'cart-entry' ? await loadHub(env) : null;
  // REQ-172: viajes de tipo transporte publicados (Big Bus…), con TRANSPORT_ENABLED y sin depender de ARMA_TU_VIAJE_ENABLED.
  // loadTripCards ya respeta el interruptor y, si la base falla, devuelve [] (la sección no sale y el resto sigue).
  // REQ-11756: cada tarjeta enlaza su ficha de /destinos, sin el 301 de /viajes; sin árbol, el enlace de siempre.
  const finTrip = withFinalTripPath(transport ? canonicalHrefs(await getDestinations().catch(() => null)) : undefined);
  const transportList = transport ? unaTarjetaPorMarca(transportTrips(await loadTripCards(lang)), leerTripCard).map(finTrip) /* REQ-11715 */ : [];
  if (mode === 'hidden' && !transportList.length) notFound();
  const tc = tripCopy(lang);
  const contact = contactFromEnv(env);
  const footer = { whatsapp: contact.whatsapp, email: env.EMAIL_REPLY_TO, socials: contact.socials };

  const site = siteUrl().replace(/\/+$/, '');
  const jsonLd = [
    breadcrumbJsonLd([{ name: 'Inicio', url: site }, { name: c.eyebrow, url: `${site}/traslados` }]),
    itemListJsonLd({ siteUrl: site, name: c.busTitle, items: transportList.map((t) => ({ name: t.title, href: t.path })) }),
  ].filter(Boolean);

  return (
    <div className="min-h-screen bg-background">
      <JsonLd data={jsonLd} />
      <Navbar />
      <main className="tp-dark">
        <section className="mx-auto max-w-5xl px-4 pb-12 pt-28 md:pb-16">
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">{c.eyebrow}</p>
          {mode === 'cart-entry' ? (
            <>
              <h1 className="mt-2 text-3xl font-bold text-white md:text-4xl">{c.h1}</h1>
              <p className="mt-3 max-w-2xl text-slate-300">
                {c.intro}
              </p>
              <SectionBoundary name="hub-transporte">
                <ComplementsHub groups={hubIn(hub ?? [], lang)} transferWidgetSrc={transfersWidgetUrl(lang)} labels={c.labels} lang={lang} />
              </SectionBoundary>
              <div className="mt-10 flex flex-wrap gap-3">
                <Link href="/tours" className="inline-flex min-h-11 items-center rounded-full bg-tp-cta px-5 text-sm font-semibold text-white hover:bg-tp-cta-hover">
                  {c.pickTour}
                </Link>
                <Link href="/arma-tu-viaje" className="inline-flex min-h-11 items-center rounded-full border border-white/20 px-5 text-sm font-semibold text-white hover:bg-white/10">
                  {c.goToTrip}
                </Link>
              </div>
            </>
          ) : mode === 'widget' ? (
            <>
              <h1 className="mt-2 text-3xl font-bold text-white md:text-4xl">Del aeropuerto a tu hotel, sin preocupaciones</h1>
              <p className="mt-3 max-w-2xl text-slate-300">
                Elige tu aeropuerto o estación, tu hotel y la fecha. Te esperamos con tu nombre a la llegada.
                Precios en dólares (USD).
              </p>
              <div className="mt-8 rounded-2xl border border-white/10 bg-white p-3 md:p-5">
                <TransfersWidget src={transfersWidgetUrl('es')} />
              </div>
            </>
          ) : (
            <h1 className="mt-2 text-3xl font-bold text-white md:text-4xl">{c.busTitle}</h1>
          )}
        </section>
        {transportList.length > 0 && (
          <SectionBoundary name="transporte-turistico">
            {/* REQ-172: el transporte no es un tour; es una categoría propia, aquí y no en /tours. */}
            <section id={TRANSPORT_SECTION_ID} aria-label={c.busTitle} className="mx-auto max-w-5xl scroll-mt-24 px-4 pb-14 md:pb-20">
              {mode !== 'hidden' && <h2 className="text-2xl font-bold text-white md:text-3xl">{c.busTitle}</h2>}
              {/* REQ-11595: sin explicar retención ni solicitud al cliente; eso va en el acompañamiento. */}
              <p className="mt-3 max-w-2xl text-slate-300">{c.busIntro}</p>
              <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {transportList.map((t) => <ExperienceCard key={t.id} card={fromTripCard(t, lang, tc.from)} />) /* REQ-520 */}
              </div>
            </section>
          </SectionBoundary>
        )}
      </main>
      <SiteFooter contact={footer} />
      <WhatsAppBubble whatsapp={contact.whatsapp} />
    </div>
  );
}
