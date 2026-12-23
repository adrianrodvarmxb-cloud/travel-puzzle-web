'use client';

import { useEffect, useState } from 'react';
import Link from '@/components/i18n/LocalizedLink';
import { filtrarGuias } from '@/destinations/lib/guias-filtro';
import type { GuideCountry } from '@/destinations/lib/guias-index';

/** REQ-11942: buscador y un país plegado por fila; los enlaces siguen en el HTML para Google. */
export function GuiasList({ index, counts, label, none }: { index: GuideCountry[]; counts: Record<string, string>; label: string; none: string }) {
    const [q, setQ] = useState('');
    const found = filtrarGuias(index, q);
    // El pie enlaza /guias#mx: ese país se abre solo.
    useEffect(() => {
        const abrir = () => {
            const el = window.location.hash && document.getElementById(window.location.hash.slice(1));
            if (el instanceof HTMLDetailsElement) { el.open = true; el.scrollIntoView(); }
        };
        abrir();
        window.addEventListener('hashchange', abrir);
        return () => window.removeEventListener('hashchange', abrir);
    }, []);
    return (
        <div className="mx-auto max-w-6xl px-4">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={label} placeholder={label} className="min-h-12 w-full rounded-full border border-white/40 bg-[#121D45] px-5 text-base text-white placeholder:text-[#A9B6D6] sm:max-w-md" />
            <p role="status" className="mt-3 text-[#A9B6D6]">{found.length ? '' : none}</p>
            {found.map((country) => (
                <details key={`${country.pais}${q ? '-q' : ''}`} id={country.pais} open={q ? true : undefined} className="group scroll-mt-24 border-b border-white/10">
                    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                        <h2 className="font-display text-xl font-semibold text-white">{country.name}</h2>
                        <span className="flex items-center gap-3 text-sm text-[#A9B6D6]">{counts[country.pais]}<span aria-hidden="true" className="transition-transform group-open:rotate-180">▾</span></span>
                    </summary>
                    <ul className="grid grid-cols-1 gap-3 pb-5 sm:grid-cols-2 lg:grid-cols-3">
                        {country.cities.map((city) => (
                            <li key={city.ciudad}>
                                <Link href={city.href} className="flex min-h-16 flex-col justify-center gap-1 rounded-2xl border border-white/10 bg-[#121D45] px-5 py-4 text-white hover:border-[#008DFF]/60">
                                    <span className="font-display text-lg font-semibold">{city.nombre}</span>
                                    <span className="text-sm text-[#A9B6D6]">{city.titulo}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </details>
            ))}
        </div>
    );
}
