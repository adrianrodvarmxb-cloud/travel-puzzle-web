'use client';

import { TourReviews } from '@/components/reviews';
import type { ReviewView } from '@/reviews/load';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@/lib/language-context';
import { Navbar } from '@/components/layout/Navbar';
import { Button } from '@/components/ui/Button';
import { ChevronLeftIcon } from '@/assets/svg';
import { useTour } from '@/lib/queries/tours';
import { transformDBTourToUITour } from '@/lib/db/tour-transformer';
import { useToursFTData } from '@/lib/api/hooks';
import { useEffect, useMemo, useState } from 'react';
import type React from 'react';
import { SectionBoundary } from '@/components/common/SectionBoundary';
import { CrossSellStrip } from '@/components/trips/CrossSellStrip';
import { TransferCard } from '@/components/trips/TransferCard';
import type { TransferCardView } from '@/trips/lib/transfer-card';
import { CompleteTripSheet } from '@/components/trips/CompleteTripSheet';
import type { CrossItem } from '@/trips/cross-sell';
import { advisorTextWithExtras, crossSellCopy, shouldOfferSheet } from '@/trips/lib/cross-sell-copy';
import { advisorText } from '@/tours/lib/booking-cta';
import { waLink } from '@/home/lib/copy';
import { Tour, SupportedLanguage } from '@/types';
import type { TourWithRelations } from '@/lib/db/repositories/tour-repository';
import { TourErrorState } from './TourErrorState';
import { TourHeroSection } from './TourHeroSection';
import { TourDescription } from './TourDescription';
import { TourIncludes } from './TourIncludes';
import { TourConditions } from './TourConditions';
import { TourBeforeYouGo } from './TourBeforeYouGo';
import type { PracticalView } from '@/tours/lib/practical-info';
import { TourMeetingPoint } from './TourMeetingPoint';
import type { FichaMapView } from '@/map/lib/city-pin';
import { TourSidebar } from './TourSidebar';
import { TourMobileBar } from './TourMobileBar';
import { sidebarPlan } from '@/tours/lib/sidebar-plan'; // REQ-10573
import { freetourSourceId } from '@/tours/lib/provider-source'; // REQ-10578
import { tipGuide } from '@/tours/lib/tip-guide';
import { titleForProvider } from '@/ficha/lib/title-normalize'; // REQ-10995
import { paidPolicyConfirmed } from '@/tours/lib/paid-policy';
import { useEventsByTourFTData } from '@/lib/api/hooks/useEventsByTourFTData';
import { Breadcrumbs } from '@/components/destinations/Breadcrumbs';
import type { PrimeraPiezaView } from './PrimeraPiezaInfo';
import type { TourPriceLabel } from '@/tours/lib/price-label';
import type { CalendarViewModel } from '@/tours/lib/calendar-view';

interface TourDetailClientProps {
    tourId: string;
    initialTour: Tour | null;
    initialTourData: TourWithRelations | null;
    initialLanguage: SupportedLanguage;
    reviews?: ReviewView[];
    reviewsTotal?: number;
    /** Interruptor BOOKINGS_ENABLED (lo decide el servidor). */
    bookingsEnabled?: boolean;
    /** PAID_TOURS_ENABLED: política de pago y no presentarse en tours con costo. */
    paidEnabled?: boolean;
    /** WhatsApp de Travel Puzzle para apartar con un asesor. */
    whatsapp?: string;
    /** REQ-005/006: transporte de la misma ciudad (o país), calculado en el servidor. */
    crossSell?: { city: string; items: CrossItem[] } | null;
    /** REQ-10753: tarjeta de traslado (Kiwitaxi) bajo la franja; null = no aplica (FREETOUR o bandera apagada). */
    transfer?: TransferCardView | null;
    /** REQ-094…098: ficha bajo /destinos (PRIMERA_PIEZA_ENABLED). Sin esto la ficha queda igual que hoy. */
    primeraPieza?: PrimeraPiezaView | null;
    /** REQ-170: precio en EUR con MXN aproximado, calculado en el servidor (solo con PRIMERA_PIEZA_ENABLED). */
    priceLabel?: TourPriceLabel | null;
    /** REQ-3469: fechas y precios por día del proveedor (PROVIDER_CALENDAR_ENABLED). Sin esto, la ficha queda como hoy. */
    providerCalendar?: CalendarViewModel | null;
    /** REQ-10536…10539: Condiciones, Antes de ir y detalles prácticos, armados y validados en el servidor. */
    practical?: PracticalView | null;
    /** REQ-10736: qué pinta el mapa del punto de encuentro (exacto o «Zona aproximada»), decidido en el servidor. Sin esto, como hoy. */
    fichaMap?: FichaMapView | null;
}

export function TourDetailClient({
    tourId,
    initialTour,
    initialTourData,
    initialLanguage,
    reviews = [],
    reviewsTotal = 0,
    bookingsEnabled = false,
    paidEnabled = false,
    whatsapp,
    crossSell = null,
    transfer = null,
    primeraPieza = null,
    priceLabel = null,
    providerCalendar = null,
    practical = null,
    fichaMap,
}: TourDetailClientProps) {
    const router = useRouter();
    const { t, language } = useLanguage();

    // Fetch tour data (will use initialData if query key matches)
    const { data: tourMockData, isLoading, error } = useTour(tourId, language, {
        initialData: language === initialLanguage && initialTourData ? initialTourData : undefined,
    });

    // Fetch FreeTour data if externalId exists (fallback)
    // REQ-10578: solo se consulta a FREETOUR por un tour de FREETOUR (los números se repiten entre proveedores).
    const ftId = freetourSourceId((tourMockData as { providerId?: string | null } | null | undefined)?.providerId, tourMockData?.externalId ?? null);
    const { data: tourFTData } = useToursFTData(ftId === null ? null : String(ftId));

    // Transform DB tour to UI tour format
    const tourDB = tourMockData
        ? transformDBTourToUITour(tourMockData as unknown as TourWithRelations, language)
        : null;

    // REQ-10995: el H1 de la plantilla de hoy sale de aquí (de `tourDB` cuando hay datos de la base, no de `initialTour`);
    // el título de Tangol se normaliza igual que el marcado (contrato del humo: el name del marcado es el H1).
    const titleProvider = (initialTourData as { providerId?: string | null } | null)?.providerId ?? null;
    const tour = useMemo<Tour | null>(() => {
        const picked = pickTour();
        return picked ? { ...picked, title: titleForProvider(picked.title, titleProvider) } : null;
    }, [tourDB, tourFTData, initialTour, language, initialLanguage, titleProvider]); // eslint-disable-line react-hooks/exhaustive-deps

    // Determine which tour to display
    function pickTour(): Tour | null {
        // Use initial tour if language matches and no new data
        if (language === initialLanguage && initialTour && !tourDB) {
            return initialTour;
        }
        // Prefer DB tour over FreeTour data
        if (tourDB) {
            return tourDB;
        }
        // Fallback to FreeTour data
        if (tourFTData) {
            return tourFTData;
        }
        return null;
    }
    // REQ-10573: el calendario y la política de FREETOUR solo para FREETOUR; otros proveedores, con asesor.
    const plan = sidebarPlan({ providerId: (initialTourData as { providerId?: string | null } | null)?.providerId ?? null, bookingsEnabled, paidEnabled, price: tour?.price ?? 0 });

    // REQ-006: ventana "Completa tu viaje" antes de abrir WhatsApp (una vez por visita).
    const [sheetOpen, setSheetOpen] = useState(false);
    const csItems = crossSell?.items ?? [];
    const csCopy = crossSellCopy(language);
    const dismissedKey = 'tp-cross-sell-done';
    const readDismissed = () => { try { return sessionStorage.getItem(dismissedKey) === '1'; } catch { return false; } };
    const onAdvisorClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
        if (!shouldOfferSheet(csItems.length, readDismissed())) return;
        e.preventDefault();
        setSheetOpen(true);
    };
    const onSheetDone = (titles: string[]) => {
        setSheetOpen(false);
        try { sessionStorage.setItem(dismissedKey, '1'); } catch { /* sin almacenamiento: se vuelve a ofrecer */ }
        const href = waLink(whatsapp, advisorTextWithExtras(advisorText(tour?.title ?? '', language), titles, language));
        if (href) window.open(href, '_blank', 'noopener,noreferrer');
    };

    const { data: eventsFTData, isLoading: isLoadingEvents } = useEventsByTourFTData(freetourSourceId((tourMockData as { providerId?: string | null } | null | undefined)?.providerId, tour?.externalId ?? null)?.toString() ?? null); // REQ-10578

    if (isLoading && !tour) {
        return (
            <div className="min-h-screen bg-background">
                <Navbar />
                <div className="flex items-center justify-center h-screen">
                    <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-tp-blue-primary mx-auto mb-4"></div>
                        <p className="text-muted-foreground">{t('common.loading')}</p>
                    </div>
                </div>
            </div>
        );
    }

    if (error || !tour) {
        return <TourErrorState tour={!!tourMockData} />;
    }

    return (
        <div className="min-h-screen bg-background">
            <Navbar />

            <div className="tp-dark">
            {/* .container del sitio no trae padding: el margen lateral va explícito */}
            <div className="mx-auto w-full max-w-7xl px-4 pb-28 pt-8 lg:pb-8">
                {/* REQ-100: en /destinos, migas visibles en lugar del botón de regreso */}
                {primeraPieza ? (
                    <div className="mb-6"><Breadcrumbs items={primeraPieza.crumbs} /></div>
                ) : (
                <Button
                    variant="outline"
                    onClick={() => router.back()}
                    className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-6 transition-colors"
                >
                    <ChevronLeftIcon className="w-4 h-4" />
                    {t('tours.backToTours', 'Back to all experiences')}
                </Button>
                )}

                {/* Hero Section */}
                <TourHeroSection tour={tour} primeraPieza={primeraPieza} events={eventsFTData || []} practicalFacts={practical?.facts ?? []} />

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Main Content */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Description */}
                        {tour.description && <TourDescription description={tour.description} />}

                        {/* REQ-10537: Antes de ir (solo si el tour tiene el dato) */}
                        {practical?.beforeYouGo && (
                            <SectionBoundary name="antes-de-ir">
                                <TourBeforeYouGo info={practical.beforeYouGo} />
                            </SectionBoundary>
                        )}

                        {/* What's Included */}
                        {tour.includes && tour.includes.length > 0 && (
                            <TourIncludes includes={tour.includes} />
                        )}

                        {/* REQ-10536: Condiciones bajo «Qué incluye» (solo si el tour tiene el dato) */}
                        {practical?.conditions && (
                            <SectionBoundary name="condiciones">
                                <TourConditions conditions={practical.conditions} />
                            </SectionBoundary>
                        )}

                        {/* Meeting Point */}
                        {tour.meetingPoint && <TourMeetingPoint meetingPoint={tour.meetingPoint} fichaMap={fichaMap} />}

                        {/* Reseñas reales */}
                        <TourReviews reviews={reviews} total={reviewsTotal} />
                    </div>

                    {/* Sidebar */}
                    <div className="lg:col-span-1">
                        <TourSidebar
                            tour={tour}
                            priceLabel={priceLabel}
                            providerCalendar={providerCalendar}
                            events={eventsFTData || []}
                            isLoadingEvents={isLoadingEvents}
                            mode={plan.mode}
                            whatsapp={whatsapp}
                            paidPolicy={plan.freetourPaidPolicy ? paidPolicyConfirmed(null, language) : null}
                            tipGuide={tipGuide((initialTourData as { country?: { code?: string } } | null)?.country?.code, language)}
                            onAdvisorClick={onAdvisorClick}
                            below={(crossSell && csItems.length > 0) || transfer ? (
                                <SectionBoundary name="franja-transporte">
                                    {crossSell && csItems.length > 0 && <CrossSellStrip eyebrow={csCopy.stripEyebrow(crossSell.city)} question={csCopy.stripQuestion} from={csCopy.from} items={csItems.slice(0, 1)} />}
                                    <TransferCard card={transfer} />
                                </SectionBoundary>
                            ) : null}
                        />
                    </div>
                </div>
            </div>
            <TourMobileBar tour={tour} priceLabel={priceLabel} mode={plan.mode} whatsapp={whatsapp} onAdvisorClick={onAdvisorClick} />
            {sheetOpen && crossSell && (
                <SectionBoundary name="ventana-completa-tu-viaje">
                    <CompleteTripSheet city={crossSell.city} items={csItems} copy={csCopy} onDone={onSheetDone} />
                </SectionBoundary>
            )}
            </div>
        </div>
    );
}

