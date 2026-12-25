/* eslint-disable @next/next/no-img-element */
import { CobroEnPesos, LineaVisitante, MontoVisitante } from '@/components/precio/MonedaVisitante'; // REQ-11458
import Link from '@/components/i18n/LocalizedLink';
import type { ItineraryItem, ItineraryView } from '@/cart/lib/itinerary-view';
import { resumenCarrito, type PagoCarrito } from '@/cart/lib/resumen';
import { RemoveCartLine } from './RemoveCartLine';
import { cartCopy, type CartCopy } from '@/cart/lib/copy';
import { teArmamos } from '@/cart/lib/te-armamos'; // REQ-11649
import { imgLoading, transformedSrc } from '@/perf/lib/image';

const CTA = 'inline-flex min-h-12 items-center justify-center rounded-full bg-[#C12909] px-6 text-base font-semibold text-white hover:bg-[#A32207]';
/** La política solo va en verde si dice que cancelar no cuesta (6 idiomas). */
const SIN_CARGO = /gratis|gratuit|sin cargo|sem custo|sans frais|kostenlos|free/i;
const MILA = 'inline-flex min-h-12 items-center justify-center rounded-full px-5 text-center text-sm font-semibold';

/**
 * REQ-11163 (ola 10, PR 4 de 4) · «Tu viaje por día»: lo que el viajero agregó desde las fichas, por fecha, con el
 * precio que puso el servidor (o «Por cotizar»). REQ-11737: una lista con foto, «Editar» y «Quitar», y un resumen con
 * un solo total y un solo botón (en celular, fijo abajo). Solo pinta `itineraryView` y `resumenCarrito`.
 */
// REQ-11431: `milaHref` = enlace a Mila con el código de lectura oculto (solo con CART_ADD_ENABLED = "mila").
export function TripByDay({ view, lang = 'es', milaHref = null, pago = null }: { view: ItineraryView; /** REQ-11428 */ lang?: string; milaHref?: string | null; /** REQ-11737: lo que se puede pagar aquí; null = cobro apagado */ pago?: PagoCarrito | null }) {
    if (view.empty) return null;
    const c = cartCopy(lang);
    const m = teArmamos(lang, { mila: true, confirma: false }); // REQ-11649: el botón de Mila en los 6 idiomas
    const r = resumenCarrito(view, pago);
    // REQ-11738: sin un pago nuestro por delante, sigue el del operador.
    const soloOperador = r.aqui.every((i) => i.segundo) ? r.aqui[0]?.segundo?.href : undefined;
    const accion = pago
        ? <a href="#autorizar-viaje" className={CTA}>{c.goOn}</a>
        : soloOperador ? <a href={soloOperador} className={CTA}>{c.pay}</a>
        : milaHref ? <a href={milaHref} target="_blank" rel="noopener noreferrer" className={`${MILA} bg-[#25D366] text-[#0A1330]`}>{m.milaButton}</a> : null;
    const aprox = r.aprox && <span className="text-sm font-normal text-slate-300"> {c.approx}</span>;
    return (
        <div data-viaje-por-dia className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
            <div>
                <h2 className="sr-only">{c.byDay}</h2>
                <ol className="divide-y divide-white/15 border-y border-white/15">
                    {view.days.map((d) => (
                        <li key={d.date} data-dia={d.date}>
                            <ul className="divide-y divide-white/15">
                                {d.items.map((i) => <Pieza key={i.key} i={i} dia={d.label} politica={r.politica[i.key]} c={c} conPago={!!pago} />)}
                            </ul>
                        </li>
                    ))}
                </ol>
                <Link href="/tours" className="mt-3 inline-flex min-h-11 items-center font-semibold text-sky-300 underline underline-offset-4 hover:text-white">{c.addMore}</Link>
                {view.visa && view.visa.length > 0 && (
                    // REQ-11650: requisitos de los países del viaje (pasaporte mexicano), con la fuente de la ficha.
                    <div data-viaje-visa className="mt-4 rounded-2xl border border-white/15 p-4">
                        <h3 className="font-semibold text-white">{m.visaTitle}</h3>
                        <ul className="mt-2 space-y-1 text-sm text-slate-300">
                            {view.visa.map((v, i) => <li key={i}>{v}</li>)}
                        </ul>
                    </div>
                )}
            </div>
            <aside data-viaje-total aria-labelledby="resumen-viaje" className="rounded-3xl bg-[#141F4E] p-6 text-white lg:sticky lg:top-24">
                <h2 id="resumen-viaje" className="text-xl font-semibold">{c.summary}</h2>
                <Lineas items={r.aqui} />
                {r.total && <p className="mt-4 flex items-baseline justify-between gap-4 border-t border-white/20 pt-4 text-lg font-semibold"><span>{c.total}</span> <span><MontoVisitante text={r.total} />{aprox}</span></p>}
                <CobroEnPesos text={r.total} lang={lang} aprox={r.aprox ? c.approx : undefined} className="mt-1 block text-right text-sm text-slate-300" />
                {r.pagos && (
                    // REQ-11738 (dictamen 22-12-2026, condiciones 1 y 3): quién cobra cada pago, cuánto, en qué moneda y cuándo.
                    <div data-dos-pagos className="mt-4 rounded-2xl border border-white/20 p-4 text-sm">
                        <h3 className="font-semibold">{c.twoPays}</h3>
                        <ol className="mt-2 list-inside list-decimal space-y-1 text-slate-200">
                            <li>{c.toUs}: <strong className="whitespace-nowrap font-semibold text-white">{r.pagos.nuestro}</strong></li>
                            <li>{c.toOperator}: <strong className="whitespace-nowrap font-semibold text-white">{r.pagos.operador}</strong></li>
                        </ol>
                        <p className="mt-2 text-slate-300">{c.secondNote}</p>
                    </div>
                )}
                {view.quotes > 0 && <p className="mt-2 text-sm text-slate-300">{c.quotes(view.quotes)}</p>}
                {accion && <div className="mt-5 hidden lg:grid">{accion}</div>}
                {pago && <p className="mt-3 text-center text-sm text-slate-300">{c.next}</p>}
                {r.fuera.length > 0 && (
                    <div data-fuera-del-pago className="mt-5 border-t border-white/20 pt-4">
                        <h3 className="text-sm font-semibold">{c.notInPay}</h3>
                        <Lineas items={r.fuera} />
                    </div>
                )}
                {milaHref && (
                    // REQ-11431 (decisión 44): Mila lee este viaje (solo lectura) con el código que va oculto en el mensaje.
                    <div data-viaje-mila className="mt-4 grid gap-3">
                        {pago && <a href={milaHref} target="_blank" rel="noopener noreferrer" className={`${MILA} border border-[#25D366] text-white hover:bg-[#25D366]/15`}>{m.milaButton}</a>}
                        <p className="text-center text-sm text-slate-300">{m.milaLead}</p>
                    </div>
                )}
            </aside>
            {accion && (
                <div data-barra-carrito className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 border-t border-white/10 bg-[#0A1330]/95 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 backdrop-blur lg:hidden">
                    <p className="min-w-0 text-sm text-slate-300">{r.total && <>{c.total}<span className="block text-lg font-semibold leading-tight text-white"><MontoVisitante text={r.total} />{aprox}</span><CobroEnPesos text={r.total} lang={lang} aprox={r.aprox ? c.approx : undefined} className="block text-xs" /></>}</p>
                    <div className="shrink-0">{accion}</div>
                </div>
            )}
        </div>
    );
}

function Pieza({ i, dia, politica, c, conPago }: { i: ItineraryItem; dia: string; politica?: string; c: CartCopy; conPago: boolean }) {
    return (
        <li data-pieza={i.ref} className="grid grid-cols-[88px_minmax(0,1fr)] gap-x-4 py-5 sm:grid-cols-[132px_minmax(0,1fr)_auto]">
            <div className="h-[88px] overflow-hidden rounded-xl bg-[#141F4E] sm:row-span-2 sm:h-[112px]">
                {i.image && <img src={transformedSrc(i.image, 320)} alt="" {...imgLoading(false)} className="h-full w-full object-cover" />}
            </div>
            <div>
                <p className="text-lg font-semibold leading-snug text-white">{i.title}</p>
                <p className="mt-1 text-sm text-slate-300"><span className="inline-block first-letter:uppercase">{dia}</span> · {i.people}</p>
                {i.operated && <p className="text-sm text-slate-300">{i.operated}</p>}
                {i.segundo && <p data-segundo-pago className="mt-1 text-sm font-semibold text-[#EAF54F]">{conPago ? c.secondPay : c.unpaid}</p>}
                {politica && <p className={`mt-1 text-sm ${SIN_CARGO.test(politica.split('. ')[0]) ? 'text-emerald-300' : 'text-slate-300'}`}>{politica.split('. ')[0]}</p>}
            </div>
            <div className="col-start-2 mt-2 sm:col-start-3 sm:mt-0 sm:text-right">
                <p className="text-lg font-semibold text-white"><MontoVisitante text={i.price} /></p>
                {i.sub && <p data-precio-proveedor className="text-xs text-slate-400"><LineaVisitante text={i.sub} main={i.price} /></p> /* REQ-11458 */}
            </div>
            <div className="col-start-2 flex flex-wrap gap-x-6">
                {i.segundo && !conPago && <a href={i.segundo.href} aria-label={`${c.pay}: ${i.title}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-white underline underline-offset-4">{c.pay}</a>}
                {i.href && <Link href={i.href} aria-label={`${c.edit}: ${i.title}`} className="inline-flex min-h-11 items-center text-sm text-sky-300 underline underline-offset-4 hover:text-white">{c.edit}</Link>}
                <RemoveCartLine refId={i.ref} date={i.date} label={c.remove} />
            </div>
        </li>
    );
}

function Lineas({ items }: { items: ItineraryItem[] }) {
    return (
        <ul className="mt-4 space-y-3 text-sm text-slate-200">
            {items.map((i) => <li key={i.key} className="flex justify-between gap-4"><span className="line-clamp-2">{i.title}</span><span className="shrink-0"><MontoVisitante text={i.price} /></span></li>)}
        </ul>
    );
}
