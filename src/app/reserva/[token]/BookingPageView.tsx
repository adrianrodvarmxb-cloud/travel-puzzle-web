/* eslint-disable @next/next/no-img-element */
import { CancelBooking } from './CancelBooking';
import { TripLinkCard } from '@/components/booking/TripLinkCard';
import type { SiteFooterData } from '@/layout/lib/site-footer';
import { mono, Eyebrow, Ghost, EmailFrame, Hero, BookingPass, SupportCard } from '@/components/booking/email-ui';
import { bookingHeadline } from '@/booking/lib/booking-status';
import { reservaCopy, headlineIn, type ReservaCopy } from '@/booking/lib/reserva-copy';
import { antesDeIr, extrasCopy, type ReservaLang } from '@/booking/lib/reserva-extras';


export interface BookingPageViewProps {
    token: string;
    title: string;
    firstName: string;
    refNumber: string;
    status: string;
    canCancel: boolean;
    /** Freetour permite modificar y EDIT_ENABLED está encendido. */
    canEdit: boolean;
    /** Viene de guardar un cambio (?cambio=ok). */
    changed?: boolean;
    offline: boolean;
    days: number | null;
    imageUrl: string | null;
    rows: [string, string | null][];
    when: string | null;
    people: string;
    tourLang: string | null;
    maps: string | null;
    cal: { google: string; outlook: string } | null;
    wa: string | null;
    socials: { name: string; url: string }[];
    /** REQ-303: pie del home. */
    site: SiteFooterData;
    /** REQ-182: enlace a «Arma tu viaje» (solo con ARMA_TU_VIAJE_ENABLED y la reserva activa). */
    tripUrl?: string | null;
    /** REQ-931: «Completar el pago» (solo tours de pago sin pagar, con PAID_TOURS_ENABLED). */
    payHref?: string | null;
    /** REQ-934: regla de cancelación calculada en el servidor (24 h en tours de pago). */
    cancelNotice?: { summary: string; confirm: string | null } | null;
    /** REQ-1596: invitación opcional a guardar las reservas en la cuenta. */
    accountInvite?: boolean;
    /** REQ-10604: idioma de la página (por omisión, español). */
    lang?: ReservaLang;
    /** REQ-12446: «¿Fuiste a tu tour?» (solo cuando ya terminó). */
    asistencia?: React.ReactNode;
    avisos?: React.ReactNode; // REQ-12520
    /** REQ-12447: otra reserva a la misma hora. */
    cruce?: string | null;
    /** REQ-10642: voucher, «Antes de ir» y «¿No encuentras a tu guía?» (como GetYourGuide y Civitatis). */
    extras?: { voucherHref: string; free: boolean; guideWa: string | null } | null;
}

/** Vista de la página (solo presentación). */
export function BookingPageView({ token, title, firstName, refNumber, status, canCancel, canEdit, changed, offline, days, imageUrl, rows, when, people, tourLang, maps, cal, wa, socials, site, tripUrl, payHref, cancelNotice, accountInvite, lang = 'es', extras = null, asistencia = null, cruce = null, avisos = null }: BookingPageViewProps) {
    // REQ-065: el titular sale del estado; solo «active» promete el lugar. REQ-10604: en el idioma de la página.
    const st = { ...bookingHeadline(status, payHref), ...headlineIn(lang, status, payHref) };
    const active = st.active;
    const t: ReservaCopy = reservaCopy(lang);
    const x = extrasCopy(lang);
    // Números de sección calculados antes de pintar (sin `++sec` dentro del JSX: con tantas ramas, tsc se quedaba sin pila).
    const showExtras = active && !!extras;
    const showCancel = canCancel || (active && !offline) || offline;
    const order = ['booking', ...(showExtras ? ['voucher', 'before'] : []), ...(active ? ['changes'] : []), ...(showCancel ? ['cancel'] : []), ...(accountInvite ? ['account'] : []), 'support'];
    const num = (k: string) => order.indexOf(k) + 1;

    return (
        <EmailFrame wa={wa} socials={socials} site={site} note={t.privateNote}>
                {imageUrl && <img src={imageUrl} alt={title} className="block max-h-[320px] w-full object-cover" />}

                <Hero
                    status={st.label}
                    dot={st.dot}
                    statusText={st.text}
                    extra={days !== null ? <span className="text-[#EAF54F]">{days === 0 ? t.today : days === 1 ? t.tomorrow : t.daysLeft(days)}</span> : undefined}
                    title={st.title}
                    subtitle={<>{t.hello(firstName)} <span className="font-semibold text-white">{title}</span></>}
                />

                {cruce && (
                    <section className="px-6 pt-6">
                        <p role="alert" className="rounded-xl border border-[#F2C94C] bg-[#FFF7E0] p-4 font-semibold text-[#0A1330]">{cruce}</p>
                    </section>
                )}
                {asistencia}
                {avisos}

                {payHref && (
                    <section className="px-6 pt-6">
                        <a href={payHref} className="block rounded-xl bg-[#C12909] px-5 py-4 text-center text-base font-bold text-white hover:opacity-90">{t.pay} &nbsp;→</a>
                        <p className="mt-2 text-center text-xs text-gray-600">{t.payNote}</p>
                    </section>
                )}

                {changed && <p role="status" className="mx-5 mt-5 rounded-xl border border-[#3DDC84]/40 bg-[#3DDC84]/10 px-4 py-3 text-sm font-semibold text-[#0A1330]">{t.changed}</p>}

                <div className="px-5 pt-6">
                    <BookingPass
                        label={t.refLabel}
                        value={refNumber}
                        badge={active ? t.confirmed : st.label}
                        badgeClass={st.text}
                        cells={[[t.when, when ?? '—'], [t.who, people], [t.language, tourLang ?? '—']]}
                        dimmed={!active}
                        strike={!active}
                    />
                </div>

                <section className="px-6 pt-7">
                    <Eyebrow n={num('booking')}>{t.secBooking}</Eyebrow>
                    <h2 className="mb-3 text-[21px] font-bold tracking-tight text-[#0A1330]">{t.detailsTitle}</h2>
                    <dl>
                        {rows.filter(([, v]) => v).map(([k, v]) => (
                            <div key={k} className="grid grid-cols-[38%_1fr] border-b border-[#E6EBF5] py-3 text-sm">
                                <dt className={`${mono} text-[10px] text-gray-500`}>{k}</dt>
                                <dd className="font-semibold text-[#0A1330]">{v}</dd>
                            </div>
                        ))}
                    </dl>
                </section>

                {active && (
                    <section className="px-6 pt-6 text-center">
                        <div className="flex flex-wrap justify-center gap-2">
                            {maps && <Ghost href={maps}>{t.directions}</Ghost>}
                            {cal && <><Ghost href={cal.google}>Google Calendar +</Ghost><Ghost href={cal.outlook}>Outlook +</Ghost></>}
                        </div>
                        {cal && <p className={`${mono} mt-2 text-[10px] text-gray-500`}>{t.addCal}</p>}
                    </section>
                )}

                {/* REQ-10642: voucher, «Antes de ir» y «¿No encuentras a tu guía?», como GetYourGuide y Civitatis. */}
                {showExtras && extras && (
                    <section data-testid="reserva-voucher" className="px-6 pt-7">
                        <Eyebrow n={num('voucher')}>{x.voucherTitle}</Eyebrow>
                        <p className="mb-3 text-sm text-gray-600">{x.voucherText}</p>
                        <a href={extras.voucherHref} target="_blank" rel="noopener" className="block rounded-xl border border-[#0A1330] px-5 py-3.5 text-center text-sm font-bold text-[#0A1330] hover:bg-[#0A1330] hover:text-white">{x.voucherBtn} &nbsp;↗</a>
                    </section>
                )}

                {showExtras && extras && (
                    <section data-testid="reserva-antes-de-ir" className="px-6 pt-7">
                        <Eyebrow n={num('before')}>{x.beforeTitle}</Eyebrow>
                        <ol className="space-y-2">
                            {antesDeIr(lang, extras.free).map((item, i) => (
                                <li key={i} className="flex gap-3 text-sm leading-relaxed text-[#0A1330]">
                                    <span className={`${mono} mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#E6EBF5] bg-[#F4F7FD] text-[11px] font-bold text-[#008DFF]`}>{i + 1}</span>
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ol>
                    </section>
                )}

                {showExtras && extras && (
                    <section data-testid="reserva-guia" className="px-6 pt-7">
                        <div className="rounded-xl border border-[#E6EBF5] border-l-4 border-l-[#EAF54F] bg-[#F4F7FD] px-4 py-4">
                            <p className="text-base font-bold text-[#0A1330]">{x.guideTitle}</p>
                            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-gray-700">
                                <li>{x.guideStep1}</li>
                                <li>{x.guideStep2}</li>
                            </ol>
                            {extras.guideWa && <a href={extras.guideWa} className="mt-3 block rounded-xl bg-[#25D366] px-5 py-3 text-center text-sm font-bold text-white hover:opacity-90">{x.guideBtn} &nbsp;→</a>}
                        </div>
                    </section>
                )}

                {active && tripUrl && (
                    <section className="px-6 pt-7">
                        <TripLinkCard href={tripUrl} copy={t.trip} />
                    </section>
                )}

                {active && (
                    <section className="px-6 pt-7">
                        <Eyebrow n={num('changes')}>{t.secChanges}</Eyebrow>
                        <h2 className="mb-3 text-[21px] font-bold tracking-tight text-[#0A1330]">{t.changeTitle}</h2>
                        {canEdit ? (
                            <a href={`/reserva/${token}/modificar`} className="block rounded-xl bg-[#C12909] px-5 py-4 text-center text-base font-bold text-white hover:opacity-90">{t.changeBtn} &nbsp;→</a>
                        ) : (
                            wa && <Ghost href={wa}>{t.changeWa}</Ghost>
                        )}
                    </section>
                )}

                {showCancel && (
                    <section className="px-6 pt-7">
                        <Eyebrow n={num('cancel')}>{t.secCancel}</Eyebrow>
                        <h2 className="mb-3 text-[21px] font-bold tracking-tight text-[#0A1330]">{t.cancelTitle}</h2>
                        {canCancel && (
                            <>
                                <p className="mb-3 text-sm text-gray-600">{cancelNotice?.summary ?? t.freeCancel}</p>
                                <CancelBooking token={token} confirmNotice={cancelNotice?.confirm ?? null} ui={t.cancelUi} />
                            </>
                        )}
                        {active && !canCancel && !offline && <p className="text-sm text-gray-600">{t.cannotCancel}</p>}
                        {offline && <p className="text-sm text-gray-600">{t.offline}</p>}
                    </section>
                )}

                {accountInvite && (
                    <section className="px-6 pt-7">
                        <Eyebrow n={num('account')}>{t.secAccount}</Eyebrow>
                        <h2 className="mb-2 text-[21px] font-bold tracking-tight text-[#0A1330]">{t.accountTitle}</h2>
                        <p className="mb-3 text-sm text-gray-600">{t.accountText}</p>
                        <Ghost href="/mi-cuenta/entrar">{t.accountBtn}</Ghost>
                    </section>
                )}

                {wa && <SupportCard n={num('support')} wa={wa} text={t.supportText} eyebrow={t.secSupport} title={t.supportTitle} aria={t.supportAria} />}
        </EmailFrame>
    );
}
