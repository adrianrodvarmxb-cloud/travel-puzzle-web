import { taxonomyCartEnabled } from '@/taxonomy/lib/cart-type';
import type { Metadata } from 'next';
import Link from '@/components/i18n/LocalizedLink';
import { notFound } from 'next/navigation';
import { Navbar } from '@/components/layout';
import { SiteFooter } from '@/components/home/v2/SiteFooter';
import { WhatsAppBubble } from '@/components/home/v2/WhatsAppBubble';
import { SectionBoundary } from '@/components/common/SectionBoundary';
import { CompanionCarousel } from '@/components/companions/CompanionCarousel';
import { contactFromEnv, getTourSummary } from '@/booking/tour-summary';
import { loadManageView } from '@/booking/manage';
import { manageDeps } from '@/booking/manage-deps';
import { getPrisma } from '@/lib/prisma';
import { cartAddOn, cartFlags } from '@/cart/lib/flags';
import { buildArmaTuViajeModel, cartIdFromToken, parseTripQuery } from '@/cart/lib/page-model';
import { createWhatsAppAdvisor } from '@/cart/adapters/whatsapp';
import { buildRegistryAdapters } from '@/cart/adapters';
import { DEFAULT_REGISTRY, probeRegistry } from '@/companions/lib/registry';
import { providerCities, type TripCitiesDb } from '@/companions/load';
import { providerCitiesMemo } from '@/companions/cities-cache';
import { transfersWidgetUrl } from '@/transfers/lib/widget';
import { loadFirstPiece } from '@/cart/load';
import { pieceDay } from '@/cart/lib/piece';
import { loadFx, siteVisibility } from '@/trips/public-load';
import { coveredRequestEntries, nearbyExperiences } from '@/companions/lib/nearby';
import { loadNearbyCandidates, loadOriginPoint, type NearbyDb } from '@/companions/nearby-load';
import { cookies, headers } from 'next/headers';
import { loadTripByDay } from '@/cart/por-dia'; // REQ-11163
import { CART_COOKIE, parseCartCookie } from '@/cart/lib/priced-piece';
import type { CarritoResponse } from '@/cart/carrito';
import { itineraryByDay, totalsByCurrency, type ServerCartLine } from '@/cart/lib/server-store';
import { TripByDay } from '@/components/cart/TripByDay';
import { pagoDelViaje } from '@/cart/viaje-deps'; // REQ-11701
import { idDeLinea, type ResumenAutorizacion } from '@/cart/autorizar';
import { estadosAutorizadas } from '@/cart/reservas-linea'; // REQ-12398
import { pasosDelViaje, type EstadoLinea } from '@/cart/lib/pasos';
import { hoyMexico } from '@/proveedores/lib/gran-lujo';
import { ViajeAutorizado } from '@/components/cart/ViajeAutorizado';
import { auth } from '@/lib/auth';
import { createBookingRepo } from '@/booking/repository';
import { addonsPickOn } from '@/trips/lib/addon-pick';
import { isKindVisible } from '@/trips/lib/visibility';
import { formatMoney } from '@/trips/lib/money';
import { createTripRepo } from '@/trips/repository';
import { addonRequestText, origenDelCarrito, sinLoAgregado, parseTripPieceQuery, tripPieceFrom, type TripPieceResult } from '@/cart/lib/trip-piece';
import { loadCarouselPageCards } from '@/home/carousel-load'; // REQ-11142
import { emptyStateCarousel } from '@/cart/lib/empty-carousel';
import { isOrdenNoFreetourPrimero } from '@/tours/lib/orden-origen';
import { CardRail } from '@/components/tours/CardRail';
import { ExperienceCard } from '@/components/tours/ExperienceCard';
import { getRouteLanguage } from '@/i18n/server';
import { cartCopy, cartLang, localizeCards } from '@/cart/lib/copy'; // REQ-11428
import { carritoMilaOn, enlaceMila } from '@/cart/lib/mila'; // REQ-11431
import { PASO_CONFIRMA_ON, teArmamos } from '@/cart/lib/te-armamos'; // REQ-11649
import { TeArmamosTuViaje } from '@/components/cart/TeArmamosTuViaje';
import { isPreviewHost } from '@/ficha/lib/flags';

export const dynamic = 'force-dynamic';
/** Con la bandera apagada no se publica ni el título: la 404 queda igual que cualquier otra. */
export async function generateMetadata(): Promise<Metadata> {
    if (!cartFlags(process.env as Record<string, string | undefined>).enabled) return {};
    // REQ-11428: el título en el idioma de la visita (cookie del último idioma de URL, D7).
    return { title: cartCopy(await getRouteLanguage()).eyebrow, robots: { index: false, follow: false } };
}

/** Cada pieza con su precio de hoy y en qué va su segundo pago. REQ-12398: lo ya pedido se queda, con su estado, hasta que pasa su fecha. */
const alDia = (r: CarritoResponse, estados: Record<string, EstadoLinea>, hoy: string, precios: ResumenAutorizacion['precios'] = {}, continuar: Record<string, string> = {}): CarritoResponse => {
    const b = r.body as { lines?: ServerCartLine[] } | null;
    if (!b?.lines) return r;
    const lines = b.lines.filter((l) => l.date >= hoy || !estados[idDeLinea(l)]).map((l) => ({ ...l, ...precios[idDeLinea(l)] /* REQ-11724 */, continuar: continuar[idDeLinea(l)] /* REQ-11738 */ }));
    return { ...r, body: { ok: true, lines, days: itineraryByDay(lines), ...totalsByCurrency(lines) } };
};

type SP = Record<string, string | string[] | undefined>;

/**
 * REQ-104…110: «Arma tu viaje». Tras ARMA_TU_VIAJE_ENABLED: apagada responde 404 y no se pinta nada.
 * La Primera Pieza sale de la reserva (?reserva=<token>); las demás piezas, del carrusel.
 * Traslados con Kiwitaxi (REQ-120); las demás categorías caen al asesor por WhatsApp hasta tener su adaptador (REQ-105).
 * REQ-320…324: la tarjeta de tour recomienda experiencias ya cargadas cerca (nunca de FREETOUR); el asesor, solo si no hay.
 */
export default async function ArmaTuViajePage({ searchParams }: { searchParams: Promise<SP> }) {
    const env = process.env as Record<string, string | undefined>;
    const flags = cartFlags(env);
    if (!flags.enabled) notFound();

    const sp = await searchParams;
    // REQ-11428: la página no tiene versión por URL (D7): sigue el idioma de la cookie, el último idioma de URL visitado.
    const lang = cartLang(await getRouteLanguage());
    const t = cartCopy(lang);
    const token = typeof sp.reserva === 'string' ? sp.reserva : undefined;
    let tourExternalId: number | null = null;
    const piece = await loadFirstPiece(token, {
        view: (t) => loadManageView(t, manageDeps()),
        summary: async (id) => {
            tourExternalId = id;
            const s = await getTourSummary(getPrisma(), id, lang === 'en' ? 'en' : 'es');
            if (!s) return null;
            // REQ-181: país y ciudad del catálogo (no de la URL). Si falla, la pieza sigue sin reglas por país.
            const place = await getPrisma().tour.findUnique({
                where: { providerId_externalId: { providerId: 'freetour', externalId: id } }, // REQ-1623
                select: { city: { select: { slug: true } }, country: { select: { code: true, iso2: true } } },
            }).catch(() => null);
            return { title: s.title, cityName: s.cityName ?? null, country: place?.country?.iso2 ?? place?.country?.code ?? null, citySlug: place?.city?.slug ?? null };
        },
    });
    // REQ-11227 (opción B del PO): sin reserva de free tour, la pieza puede ser el viaje de agencia recién solicitado
    // (?viaje=&fecha=&adultos=&ninos=&folio=), con FICHA_ADDONS_ENABLED ("panel"/"panel-preview"). Si algo falla, la página sigue como hoy.
    const tripQ = !piece && addonsPickOn(env.FICHA_ADDONS_ENABLED, (await headers()).get('host')) ? parseTripPieceQuery(sp) : null;
    const viaje: (TripPieceResult & { currency: 'MXN' | 'USD' | 'EUR'; folio: string | null }) | null = tripQ
        ? await createTripRepo(getPrisma()).findById(tripQ.tripId)
            .then((t) => {
                const r = t && isKindVisible(t.kind, siteVisibility()) ? tripPieceFrom(t, tripQ) : null;
                return r && t ? { ...r, currency: t.currency, folio: tripQ.folio } : null;
            })
            .catch((e) => { console.error('[arma-tu-viaje] viaje solicitado:', (e as Error).message); return null; })
        : null;
    const host = (await headers()).get('host');
    const cookieCarrito = (await cookies()).get(CART_COOKIE)?.value ?? null;
    let leido: Promise<CarritoResponse> | null = null;
    const leerCarrito = () => (leido ??= (async () => {
        const [{ getCarrito }, { carritoDeps }] = await Promise.all([import('@/cart/carrito'), import('@/cart/carrito-deps')]);
        return getCarrito(await carritoDeps(host), cookieCarrito);
    })());
    // REQ-11723: sin reserva ni solicitud, los complementos salen de lo agregado desde las fichas.
    const enCarrito = cookieCarrito && cartAddOn(env, host)
        ? ((await leerCarrito().catch(() => null))?.body as { lines?: ServerCartLine[] } | null)?.lines ?? []
        : [];
    const lineas = !piece && !viaje ? enCarrito : [];
    const delCarrito = origenDelCarrito(lineas);
    const pieza = piece ?? viaje?.piece ?? delCarrito;
    const contact = contactFromEnv(env);
    const query = parseTripQuery(sp);
    // REQ-120 / REQ-121: complementos del registro (Kiwitaxi deeplink, Big Bus en solicitud…) prellenados con
    // la ciudad, la fecha y las personas de la primera pieza; si un adaptador falla, esa tarjeta cae a WhatsApp.
    const db: TripCitiesDb = { trip: { findMany: (args) => (getPrisma() as unknown as TripCitiesDb).trip.findMany(args) } };
    const adapters = buildRegistryAdapters(DEFAULT_REGISTRY, { whatsapp: contact.whatsapp, citiesFor: (e) => providerCities(db, e.provider, providerCitiesMemo) /* REQ-11454 */ });
    // REQ-11227: un proveedor no combinable (REQ-11186) no lleva carrusel de otros proveedores.
    const carrusel = pieza && (!viaje || viaje.combinable);
    const cartKey = token ?? (viaje ? viaje.folio ?? `viaje-${tripQ?.tripId ?? ''}` : delCarrito ? parseCartCookie(cookieCarrito)?.id ?? null : null);
    const probes = pieza && carrusel && cartKey
        ? await probeRegistry(DEFAULT_REGISTRY, adapters, {
            type: 'tour', cityCode: pieza.cityCode ?? query.cityCode ?? '', cityName: pieza.cityName, country: pieza.country ?? '',
            // REQ-180: día en la ciudad del tour.
            date: pieceDay(pieza.localDate, pieza.date) ?? pieza.date.slice(0, 10), people: pieza.people, cartId: cartIdFromToken(cartKey),
        })
        : {};
    // REQ-320 / REQ-322: experiencias ya cargadas cerca (ciudad → país → 300 km → 800 km), calculadas en el servidor.
    const nearDb = getPrisma() as unknown as NearbyDb;
    const fx = pieza ? await loadFx().catch(() => null) : null;
    const nearby = pieza && carrusel
        ? nearbyExperiences({
            origin: { cityName: pieza.cityName, country: pieza.country ?? null, point: await loadOriginPoint(nearDb, tourExternalId) },
            candidates: sinLoAgregado(await loadNearbyCandidates(nearDb, siteVisibility()), lineas),
            fx,
            lang, // REQ-11428
        })
        : { tier: null, items: [] };
    const built = buildArmaTuViajeModel({
        piece: pieza,
        query,
        advisor: createWhatsAppAdvisor(contact.whatsapp),
        probes,
        flags: { visa: flags.visa, etias: flags.etias },
        now: Date.now(),
        // REQ-183: MXN aproximado solo si la reserva quedó con tarifa fija.
        fx: piece?.price && piece.price > 0 ? fx : null,
        experiences: nearby.items,
        // REQ-324: Big Bus ya en la tarjeta de tour → su solicitud no se repite.
        coveredAdapterIds: coveredRequestEntries(DEFAULT_REGISTRY, nearby.items),
        // T7 (REQ-429): primera tarjeta por formato, tras TAXONOMY_CART_ENABLED.
        firstByFormat: taxonomyCartEnabled(env),
        requireTour: !delCarrito, // REQ-11723: con el tour ya en el carrito, los complementos salen sin exigir otro
        lang, // REQ-11428
    });
    const conTarjetas = carrusel ? { ...built, cards: localizeCards(built.cards, lang, pieza?.cityName ?? '') } : { ...built, cards: [] }; // REQ-11428
    const model = delCarrito ? { ...conTarjetas, piece: null } : conTarjetas; // REQ-11723: el carrito no trae una «primera pieza» confirmada
    const waAdd = (text: string) => (contact.whatsapp ? `https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(text)}` : null);
    const footer = { whatsapp: contact.whatsapp, email: env.EMAIL_REPLY_TO, socials: contact.socials };
    // REQ-11142: sin reserva, carrusel con la mezcla 60 % pago / 40 % free (inventario y caché de «Los más elegidos»).
    const suggestions = model.piece ? [] : emptyStateCarousel(await loadCarouselPageCards({ c: 'elegidos', p: 1, lang }).then((r) => r.cards).catch(() => []), 10, { orden: isOrdenNoFreetourPrimero(env) }); // REQ-11145

    // REQ-11163 (PR 4): «Tu viaje por día» desde el carrito en servidor (cookie del dueño), tras CART_ADD_ENABLED.
    // Si la base falla, la sección no sale y la página sigue (regla 7).
    // REQ-11701 (dictamen 21-12-2026): «Autorizar y pagar mi viaje» (CART_CHECKOUT_ON) y el viaje ya autorizado, por su enlace
    // firmado aunque la bandera esté apagada. Si algo falla, no sale y la página sigue (regla 7).
    const pago = await pagoDelViaje(env, { host, cookie: cookieCarrito, idioma: lang, folio: sp.autorizado, t: sp.t })
        .catch((e) => { console.error('[arma-tu-viaje] pago:', (e as Error).message); return { resumen: null, viajes: [] }; });
    const eventos = enCarrito.some((l) => l.evento);
    const correo = enCarrito.length > 0 ? (await auth().catch(() => null))?.user?.email ?? null : null;
    // REQ-11738: en qué va el segundo pago de cada tour que cobra su operador.
    const segundos = eventos ? await (async () => {
        const { segundosPagos } = await import('@/cart/segundo-pago');
        const repo = createBookingRepo(getPrisma());
        return segundosPagos(enCarrito, correo, (id, email) => repo.findByEventAndEmail(id, email));
    })().catch((e) => { console.error('[arma-tu-viaje] segundo pago:', (e as Error).message); return null; }) : null;
    // REQ-12398: lo que ya se pidió desde su ficha o en Tangol. Si falla, esas piezas solo salen sin su estado.
    const pedidas = correo ? await (async () => {
        const [{ estadosDeSolicitudes, solicitudesIo }, { base }] = await Promise.all([import('@/cart/reservas-linea'), import('@/cart/viaje-deps')]);
        return estadosDeSolicitudes(enCarrito, correo, lang, await solicitudesIo(await base()));
    })().catch((e) => { console.error('[arma-tu-viaje] solicitudes:', (e as Error).message); return {}; }) : {};
    const hoy = hoyMexico();
    const estados: Record<string, EstadoLinea> = {
        ...pedidas, ...estadosAutorizadas(pago.viajes, lang),
        ...Object.fromEntries(Object.entries(segundos?.pagadas ?? {}).map(([id, href]) => [id, { estado: 'reservado' as const, href }])),
    };
    const porDia = await loadTripByDay(cartAddOn(env, host), async () => alDia(await leerCarrito(), estados, hoy, pago.resumen?.precios, segundos?.continuar),
        (m) => console.error('[arma-tu-viaje] carrito:', m), lang, await loadFx().catch(() => null) /* REQ-11458 */);
    // REQ-11431 (decisión 44): botón «Pedir ayuda a Mila» con el código de lectura oculto. Si algo falla, no sale.
    const milaHref = porDia.empty || !carritoMilaOn(env, isPreviewHost(host)) ? null : await (async () => {
        try {
            const [{ codigoDelDueno }, { carritoMilaDeps }] = await Promise.all([import('@/cart/carrito-mila'), import('@/cart/carrito-deps')]);
            return enlaceMila(contact.whatsapp, await codigoDelDueno(await carritoMilaDeps(true), cookieCarrito), lang);
        } catch (e) { console.error('[arma-tu-viaje] código para Mila:', (e as Error).message); return null; }
    })();
    const viajePorDia = <TripByDay view={porDia} lang={lang} milaHref={milaHref} estados={estados} piezas={pago.resumen?.piezas} hoy={hoy} email={correo} />;
    const aqui = new Set(pago.resumen?.piezas.map((p) => p.itemId));
    const siguiente = pasosDelViaje(porDia, { estados, aqui, hoy, c: t }).pasos.find((p) => p.estado === 'toca')?.item.segundo?.href ?? null; // REQ-11738
    // REQ-12398: lo autorizado ya se ve en su tarjeta; su panel (quitar servicio o tarjeta) abre desde «Ver mi reserva».
    const aLaVista = new Set(porDia.days.flatMap((d) => d.items.map((i) => i.key)));
    const seccionPago = (
        <SectionBoundary name="pago-del-viaje">
            {pago.viajes.map((v) => {
                const enCarrito = v.piezas.some((p) => aLaVista.has(p.itemId)), delEnlace = v.folio === sp.autorizado;
                if (enCarrito && !delEnlace) return null;
                return <ViajeAutorizado key={v.folio} viaje={v} t={v.t} lang={lang} siguiente={siguiente} enCarrito={enCarrito && sp.nuevo === '1'} />;
            })}
        </SectionBoundary>
    );
    return (
        <div className="min-h-screen bg-background">
            <Navbar />
            <main className="tp-dark">
                <section className="mx-auto max-w-5xl px-4 py-12 md:py-16">
                    {(porDia.empty || model.piece) && <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">{t.eyebrow}</p>}
                    {model.piece ? (
                        <>
                            <h1 className="mt-2 text-3xl font-bold text-white md:text-4xl">{t.tripTo(model.piece.cityName)}</h1>
                            <div className="mt-6 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4">
                                <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">{t.firstPiece} · {t.status[model.piece.status]}</p>
                                <p className="mt-1 text-lg font-semibold text-white">{model.piece.title}</p>
                                <p className="text-sm text-slate-300">{model.piece.when} · {model.piece.cost}</p>
                            </div>
                            <SectionBoundary name="viaje-por-dia">{/* REQ-11163 */}
                                {viajePorDia}
                            </SectionBoundary>
                            {seccionPago}
                            {viaje && viaje.addons.length > 0 && (
                                // REQ-11227: adicionales del viaje solicitado; se piden con Mila por WhatsApp (sin cobro aquí).
                                <SectionBoundary name="adicionales-arma-tu-viaje">
                                    <div data-adicionales-arma className="mt-8">
                                        <h2 className="text-xl font-bold text-white">{t.addonsTitle}</h2>
                                        <p className="mt-1 text-sm text-slate-300">{t.addonsLead}</p>
                                        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                                            {viaje.addons.map((a) => {
                                                const href = waAdd(addonRequestText(a, viaje.piece.title, viaje.folio));
                                                return (
                                                    <li key={a.id} data-adicional-arma={a.id} className="rounded-xl border border-white/15 p-4">
                                                        <p className="font-semibold text-white">{a.name}</p>
                                                        <p className="mt-1 text-sm text-[#EAF54F]">{a.price === null ? t.onRequest : `${a.from ? t.from : ''}${formatMoney(a.price, viaje.currency, lang)} ${a.perPerson ? t.perPerson : t.perGroup}`}</p>
                                                        {a.condition && <p className="mt-1 text-xs text-slate-400">{a.condition}</p>}
                                                        {href && <a href={href} className="mt-3 inline-flex min-h-11 items-center rounded-full bg-[#25D366] px-4 text-sm font-semibold text-[#0A1330]">{t.askMila}</a>}
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    </div>
                                </SectionBoundary>
                            )}
                            <SectionBoundary name="carrusel-arma-tu-viaje">
                                <CompanionCarousel cards={model.cards} cityCode={model.cityCode ?? ''} transferWidgetSrc={transfersWidgetUrl(lang)} lang={lang} />
                            </SectionBoundary>
                        </>
                    ) : (
                        <>
                            {porDia.empty && pago.viajes.length > 0 ? (
                                <h1 className="mt-2 text-3xl font-bold text-white md:text-4xl">{t.tripTitle}</h1> // REQ-11701: todo ya está autorizado
                            ) : porDia.empty ? (
                                <>
                                    <h1 className="mt-2 text-3xl font-bold text-white md:text-4xl">{t.emptyTitle}</h1>
                                    <p className="mt-3 max-w-2xl text-slate-300">
                                        {t.emptyLead}
                                    </p>
                                </>
                            ) : (
                                // REQ-11163: lo agregado desde las fichas, por día.
                                <>
                                    <h1 className="text-4xl font-bold text-white md:text-[44px]">{t.tripTitle}</h1>
                                    <SectionBoundary name="viaje-por-dia">{viajePorDia}</SectionBoundary>
                                </>
                            )}
                            {seccionPago}
                            {delCarrito && ( // REQ-11723: complementos con el viaje armado desde las fichas
                                <SectionBoundary name="carrusel-arma-tu-viaje">
                                    <CompanionCarousel cards={model.cards} cityCode={model.cityCode ?? ''} transferWidgetSrc={transfersWidgetUrl(lang)} lang={lang} />
                                </SectionBoundary>
                            )}
                            {porDia.empty && ( // REQ-11737: con piezas, «Agregar más experiencias» va bajo la lista
                                <Link href="/tours" className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#C12909] px-6 text-base font-semibold text-white hover:bg-[#A32207] sm:w-auto">
                                    {t.seeExperiences} {/* REQ-11043 (REQ-174: el sitio dice «experiencias»); REQ-11815: rojo de marca y 48 px (guía UX-01, UX-02) */}
                                </Link>
                            )}
                        </>
                    )}
                    {cartAddOn(env, host) && ( // REQ-11649: solo con «Agregar a mi viaje» encendido
                        <TeArmamosTuViaje view={teArmamos(lang, { mila: carritoMilaOn(env, isPreviewHost(host)), confirma: PASO_CONFIRMA_ON })} />
                    )}
                    {suggestions.length > 0 && (
                        <SectionBoundary name="carrusel-arma-tu-viaje-vacio">
                            <div className="mt-10">
                                <h2 className="sr-only">{t.startRail}</h2>{/* REQ-11601 */}
                                <CardRail label={t.startRail}>
                                    {suggestions.map((c) => <ExperienceCard key={c.key} card={c} />)}
                                </CardRail>
                            </div>
                        </SectionBoundary>
                    )}
                </section>
            </main>
            <SiteFooter contact={footer} />
            {/* REQ-11737: en celular la burbuja taparía el botón; la ayuda de Mila va en el resumen */}
            <div className={porDia.empty ? undefined : 'hidden lg:block'}><WhatsAppBubble whatsapp={contact.whatsapp} /></div>
        </div>
    );
}
