import { LineaVisitante, MontoVisitante } from '@/components/precio/MonedaVisitante'; // REQ-11458
import type { ItineraryView } from '@/cart/lib/itinerary-view';
import { RemoveCartLine } from './RemoveCartLine';
import { cartCopy } from '@/cart/lib/copy';
import { teArmamos } from '@/cart/lib/te-armamos'; // REQ-11649

/**
 * REQ-11163 (ola 10, PR 4 de 4) · «Tu viaje por día»: lo que el viajero agregó desde las fichas, por fecha, con el
 * precio que puso el servidor (o «Por cotizar») y el total por moneda. Solo pinta la vista de `itineraryView`.
 */
// REQ-11431: `milaHref` = enlace a Mila con el código de lectura oculto (solo con CART_ADD_ENABLED = "mila").
export function TripByDay({ view, lang = 'es', milaHref = null, sinTotal = false }: { view: ItineraryView; /** REQ-11428 */ lang?: string; milaHref?: string | null; /** REQ-11723: el total ya sale en «Autorizar y pagar» */ sinTotal?: boolean }) {
    if (view.empty) return null;
    const c = cartCopy(lang);
    const m = teArmamos(lang, { mila: true, confirma: false }); // REQ-11649: el botón de Mila en los 6 idiomas
    return (
        <div data-viaje-por-dia className="mt-8">
            <h2 className="text-xl font-bold text-white">{c.byDay}</h2>
            <ol className="mt-4 space-y-4">
                {view.days.map((d) => (
                    <li key={d.date} data-dia={d.date} className="rounded-2xl border border-white/15 p-4">
                        <p className="text-sm font-semibold capitalize text-sky-300">{d.label}</p>
                        <ul className="mt-2 divide-y divide-white/10">
                            {d.items.map((i) => (
                                <li key={i.key} data-pieza={i.ref} className="flex flex-wrap items-center justify-between gap-3 py-3">
                                    <div>
                                        <p className="font-semibold text-white">{i.title}</p>
                                        <p className="text-sm text-slate-300">{i.people} · <span className={i.quote ? 'text-slate-300' : 'text-[#EAF54F]'}><MontoVisitante text={i.price} /></span></p>
                                        {i.sub && <p data-precio-proveedor className="text-xs text-slate-400"><LineaVisitante text={i.sub} main={i.price} /></p> /* REQ-11458 */}
                                    </div>
                                    <RemoveCartLine refId={i.ref} date={i.date} label={c.remove} />
                                </li>
                            ))}
                        </ul>
                    </li>
                ))}
            </ol>
            {!sinTotal && <div data-viaje-total className="mt-4 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-white">
                {view.totals.length > 0 && <p className="font-semibold">{c.total}: <MontoVisitante text={view.totals.join(' + ')} /></p>}
                {view.quotes > 0 && <p className="text-sm text-slate-300">{c.quotes(view.quotes)}</p>}
            </div>}
            {view.visa && view.visa.length > 0 && (
                // REQ-11650: requisitos de los países del viaje (pasaporte mexicano), con la fuente de la ficha.
                <div data-viaje-visa className="mt-4 rounded-2xl border border-white/15 p-4">
                    <h3 className="font-semibold text-white">{m.visaTitle}</h3>
                    <ul className="mt-2 space-y-1 text-sm text-slate-300">
                        {view.visa.map((v, i) => <li key={i}>{v}</li>)}
                    </ul>
                </div>
            )}
            {milaHref && (
                // REQ-11431 (decisión 44): Mila lee este viaje (solo lectura) con el código que va oculto en el mensaje.
                <div data-viaje-mila className="mt-4 flex flex-wrap items-center gap-3">
                    <a href={milaHref} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-full bg-[#25D366] px-5 text-sm font-semibold text-[#0A1330]">{m.milaButton}</a>
                    <p className="text-sm text-slate-300">{m.milaLead}</p>
                </div>
            )}
        </div>
    );
}
