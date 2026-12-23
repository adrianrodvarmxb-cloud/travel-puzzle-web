import { LineaVisitante, MontoVisitante } from '@/components/precio/MonedaVisitante'; // REQ-11458
import type { TripCopy } from '@/trips/lib/copy';
import type { TripCard } from '@/trips/public-load';

/** Caja de precio con la llamada a cotizar (en la ola 2-D se cambia por el formulario). */
/** REQ-040: `policy` = resumen de la política de cancelación de la ficha, visible antes de reservar. */
export function TripPriceBox({ price, c, whatsappUrl, policy, porGrupo }: { porGrupo?: boolean; price: TripCard['price']; c: TripCopy; whatsappUrl: string | null; policy?: { text: string; free: boolean } }) {
    return (
        <div className="rounded-2xl border border-white/10 bg-[#121D45] p-5">
            {price && (
                <>
                    <p className="font-data text-[11px] uppercase tracking-[0.2em] text-[#A9B6D6]">{c.from}</p>
                    <p className="font-display text-3xl font-bold text-white"><MontoVisitante text={price.main} /></p>
                    {price.original && <p className="text-sm text-[#C9D6F5]"><LineaVisitante text={price.original} main={price.main} /> · {porGrupo ? c.perGroup : c.perPerson}</p>}
                    {!price.original && <p className="text-sm text-[#C9D6F5]">{porGrupo ? c.perGroup : c.perPerson}</p>}
                    {price.rateNote && <p className="mt-1 text-xs text-[#7F8DB0]">{price.rateNote}</p>}
                </>
            )}
            {policy && (
                <a href="#cancelacion" className={`mt-3 flex items-start gap-2 text-sm font-semibold ${policy.free ? 'text-[#7EE2A8]' : 'text-[#F5C26B]'}`}>
                    <span aria-hidden>{policy.free ? '✓' : '!'}</span><span>{policy.text} <span className="font-normal underline text-[#A9B6D6]">· {c.policySee}</span></span>
                </a>
            )}
            {whatsappUrl && (
                <a href={whatsappUrl} target="_blank" rel="noopener" className="mt-4 block rounded-full border border-[#25D366] px-5 py-3 text-center text-sm font-bold text-white hover:bg-[#25D366]/10">{c.cta}</a>
            )}
            <p className="mt-2 text-xs text-[#A9B6D6]">{c.ctaHelp}</p>
        </div>
    );
}
