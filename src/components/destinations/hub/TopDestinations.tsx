import Link from '@/components/i18n/LocalizedLink';
import { destinosHubCopy } from '@/destinations/lib/destinos-hub-copy';
import type { HubCity } from '@/destinations/lib/destinos-hub';
import { experiencesCount } from '@/tours/lib/catalog-name';
import { formatCount } from '@/home/lib/format';
import { CardImage } from '@/components/ui/CardImage'; // REQ-11013

/** REQ-3475 (gate B): las 8 ciudades del inicio, en mosaico con foto; la primera grande. */
// REQ-11609: `title`, `sub` e `id` opcionales para reusar el mosaico en las regiones (por defecto, igual que /destinos).
export function TopDestinations({ lang, cities, title, sub, id = 'mas-buscados' }: { lang: string; cities: HubCity[]; title?: string; sub?: string; id?: string }) {
    const c = destinosHubCopy(lang);
    if (!cities.length) return null;
    const subtitle = sub ?? (title ? null : c.topSub);
    return (
        <section aria-labelledby={id} className="mt-12">
            <h2 id={id} className="font-display text-2xl font-bold text-white md:text-3xl">{title ?? c.topTitle}</h2>
            {subtitle && <p className="mt-1 text-sm text-[#A9B6D6]">{subtitle}</p>}
            <ul className={`mt-5 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4 ${cities.length === 1 || cities.length > 4 ? 'md:grid-rows-[220px_220px]' : 'md:grid-rows-[220px]'}`}>
                {cities.map((d, k) => {
                    const big = k === 0 && (cities.length === 1 || cities.length > 4); // REQ-11736: con 2 a 4 ciudades, tarjetas iguales
                    return (
                        <li key={d.href} className={big ? 'col-span-2 md:row-span-2' : ''}>
                            <Link href={d.href} className={`group relative block h-full overflow-hidden rounded-2xl bg-[#121D45] ${big ? 'aspect-[4/3] md:aspect-auto' : 'aspect-square md:aspect-auto'}`}>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <CardImage src={d.image} alt={d.name} loading={k < 2 ? 'eager' : 'lazy'} sizes="(max-width: 640px) 50vw, 25vw" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                                <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_40%,rgba(10,19,48,0.92))]" />
                                <div className="absolute inset-x-4 bottom-4">
                                    {d.country && <p className="font-data text-[11px] uppercase tracking-[0.2em] text-[#EAF54F]">{d.country}</p>}{/* REQ-11600 */}
                                    <p className={`font-display font-bold text-white ${big ? 'text-3xl md:text-4xl' : 'text-lg md:text-xl'}`}>{d.name}</p>
                                    <p className="font-data mt-0.5 text-[11px] uppercase tracking-widest text-[#DCE4F5]">{experiencesCount(formatCount(d.tours, lang), lang)}</p>
                                </div>
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
