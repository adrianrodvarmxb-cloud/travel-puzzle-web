import Link from '@/components/i18n/LocalizedLink';
import { LineaVisitante, MontoVisitante } from '@/components/precio/MonedaVisitante';
import { crossSellCopy } from '@/trips/lib/cross-sell-copy';
import type { TripCard } from '@/trips/public-load';

type Opcion = Pick<TripCard, 'id' | 'path' | 'title' | 'price' | 'provider'>;

/** Opciones de una marca de autobús turístico en la ciudad (Big Bus, Tootbus); la ficha abierta va marcada. */
// REQ-11715
export function OpcionesDeMarca({ marca, opciones, actual, lang }: { marca: string; opciones: readonly Opcion[]; actual: string; lang: string }) {
    const c = crossSellCopy(lang);
    return (
        <nav aria-label={c.brandOptions(marca)} data-opciones-marca={marca} className="rounded-2xl border border-white/10 bg-[#121D45] p-5 text-white">
            <p className="font-display text-lg font-semibold">{c.brandOptions(marca)}</p>
            <ul className="mt-3 space-y-2">
                {opciones.map((o) => (
                    <li key={o.id}>
                        <Link href={o.path} aria-current={o.id === actual ? 'page' : undefined}
                            className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-white/15 px-3 py-2 hover:border-white/40 aria-[current=page]:border-[#EAF54F]">
                            <span className="text-sm">
                                <span className="block font-semibold">{o.title}</span>
                                {o.provider && <span className="block text-xs text-[#A9B6D6]">{o.provider}</span>}
                            </span>
                            {o.price && (
                                <span className="shrink-0 text-right text-xs text-[#A9B6D6]">
                                    {c.from} <strong className="text-sm text-white"><MontoVisitante text={o.price.main} /></strong>
                                    {o.price.original ? <span className="block"><LineaVisitante text={o.price.original} main={o.price.main} /></span> : null}
                                </span>
                            )}
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
