import type { OptionCard } from '@/ficha/lib/practical-view';
import type { AddonCard } from '@/ficha/lib/addons';
import { LocalPrice, PriceNote } from '../panel/LocalPrice';

/**
 * REQ-10830 · Bloque 12 «Opciones y precios» de la ficha única: una tarjeta por opción con su precio final y si lleva
 * traslado. Recibe solo las tarjetas ya armadas y su título (ISP); con una sola opción no llegan tarjetas y no pinta
 * nada. Sin hooks (DIP). REQ-10879: con `localUrl` el precio de la opción lo actualiza `LocalPrice` en el navegador
 * con la moneda del visitante, como el panel. REQ-10881 (ola 12, REQ-10636): los adicionales del proveedor llegan ya
 * filtrados (solo con precio final) y solo con `FICHA_ADDONS_ENABLED`; apagada llegan vacíos y el bloque es el de hoy.
 * REQ-10913: los obligatorios llegan primero con su rótulo; «A consultar» sale sin monto.
 */
export function OpcionesBlock({ cards, heading, addons = [] }: { cards: OptionCard[]; heading: string; addons?: AddonCard[] }) {
    if (cards.length === 0 && addons.length === 0) return null;
    return (
        <section data-bloque="opciones" className="mb-8">
            <h2 className="mb-3 font-display text-xl font-bold text-white">{heading}</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
                {cards.map((c) => (
                    <li key={c.id} data-opcion={c.id} className="rounded-xl border border-white/15 p-4">
                        <h3 className="font-semibold text-white">{c.name}</h3>
                        {c.level && <p data-faceta="confort" className="mt-2 inline-block rounded-full border border-white/20 px-3 py-1 text-sm text-white/90">{c.level}</p> /* REQ-12302 */}
                        {/* REQ-10997 (pedido de ficha D2/F7): varias salidas → etiquetas, una sola vez; sin repetir la hora del nombre */}
                        {c.startTimes.length > 1 ? (
                            <ul data-salidas className="mt-2 flex flex-wrap gap-2">
                                {c.startTimes.map((t) => (
                                    <li key={t} className="rounded-full border border-white/20 px-3 py-1 font-data text-sm text-white/90">{t}</li>
                                ))}
                            </ul>
                        ) : null}
                        {(c.transfer || (c.startTimes.length <= 1 && c.startTime)) && (
                            <p className="mt-1 text-sm text-white/70">{[c.transfer, c.startTimes.length <= 1 ? c.startTime : null].filter(Boolean).join(' · ')}</p>
                        )}
                        {c.priceLabel && (
                            <p className="mt-2 font-data text-[#EAF54F]">
                                {c.localUrl ? <LocalPrice text={c.priceLabel} localUrl={c.localUrl} note={c.note ?? null} withNote /* PO 16 dic: + moneda del proveedor */ /> : <>{c.priceLabel}{c.note && <PriceNote text={c.note} /> /* REQ-11458 */}</>}
                            </p>
                        )}
                    </li>
                ))}
            </ul>
            {addons.length > 0 && (
                <ul data-adicionales className="mt-3 grid gap-3 sm:grid-cols-2">
                    {addons.map((a) => (
                        <li key={a.id} data-adicional={a.id} data-obligatorio={a.required ? '' : undefined} className={`rounded-xl border p-4 ${a.required ? 'border-[#EAF54F]/40' : 'border-dashed border-white/15'}`}>
                            {/* REQ-10913: obligatorio con su rótulo, cuándo aplica y «A consultar» sin monto */}
                            {a.requiredLabel && (
                                <span className="mb-1 inline-block rounded-full border border-[#EAF54F]/50 px-2 py-0.5 text-xs font-semibold text-[#EAF54F]">{a.requiredLabel}</span>
                            )}
                            <h3 className="font-semibold text-white">{a.name}</h3>
                            {(a.condition || a.seasonLabel || a.note) && (
                                <p className="mt-1 text-sm text-white/70">{[a.condition, a.seasonLabel, a.note].filter(Boolean).join(' · ')}</p>
                            )}
                            <p className={`mt-2 font-data ${a.quote ? 'text-white/80' : 'text-[#EAF54F]'}`}>
                                {a.localUrl ? <LocalPrice text={a.priceLabel} localUrl={a.localUrl} withNote /* PO 16 dic */ /> : a.priceLabel}
                            </p>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
