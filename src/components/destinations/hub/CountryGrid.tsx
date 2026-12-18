import Link from '@/components/i18n/LocalizedLink';
import type { HubCountry } from '@/destinations/lib/destinos-hub';
import { hubCopy } from '@/destinations/lib/hub-copy';
import { experiencesCount } from '@/tours/lib/catalog-name';
import { formatCount } from '@/home/lib/format';

/** REQ-3476: tarjetas de país con foto (las mismas de las pestañas de /destinos). REQ-11609: también en cada región. Sin hooks. */
export function CountryList({ lang, countries }: { lang: string; countries: HubCountry[] }) {
    const k = hubCopy(lang === 'es' ? 'es' : 'en');
    return (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {countries.map((x) => (
                <li key={x.href}>
                    <Link href={x.href} className="group block overflow-hidden rounded-2xl border border-white/10 bg-[#121D45] transition-colors hover:border-[#008DFF]/60">
                        <div className="relative aspect-[4/3] overflow-hidden bg-[linear-gradient(135deg,#16245A,#0E1A40)]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {x.image && <img src={x.image} alt={x.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />}
                        </div>
                        <div className="px-4 py-3">
                            <p className="font-display text-base font-semibold text-white">{x.name}</p>
                            <p className="mt-0.5 text-xs text-[#A9B6D6]">{k.cityCount(x.cities)} · {experiencesCount(formatCount(x.tours, lang), lang)}</p>
                        </div>
                    </Link>
                </li>
            ))}
        </ul>
    );
}

/** REQ-11609: sección «Países» de la región. */
export function CountryGrid({ lang, title, countries }: { lang: string; title: string; countries: HubCountry[] }) {
    if (!countries.length) return null;
    return (
        <section aria-labelledby="paises" className="mt-14">
            <h2 id="paises" className="mb-5 font-display text-2xl font-bold text-white md:text-3xl">{title}</h2>
            <CountryList lang={lang} countries={countries} />
        </section>
    );
}
