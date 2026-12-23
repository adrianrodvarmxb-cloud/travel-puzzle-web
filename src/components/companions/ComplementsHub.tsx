'use client';
import { useState } from 'react';
import type { HubGroup } from '@/companions/lib/registry';
import type { HubLabels } from '@/transfers/lib/hub-copy';
import { TransferPanel } from './TransferPanel';

/**
 * REQ-121: sección independiente de complementos (p. ej. «Transporte»), armada desde el registro.
 * Mismas tarjetas que el carrusel; el buscador de traslados solo se abre en un panel al tocar el botón.
 */
export function ComplementsHub({ groups, transferWidgetSrc, labels, lang = 'es' }: { groups: HubGroup[]; transferWidgetSrc: string; /** REQ-11784 */ labels: HubLabels; lang?: string }) {
    const [panel, setPanel] = useState<string | null>(null);
    return (
        <>
            {groups.map((g) => (
                <section key={g.group} aria-labelledby={`grupo-${g.group}`} className="mt-10">
                    <h2 id={`grupo-${g.group}`} className="text-xl font-bold text-white md:text-2xl">{g.title}</h2>
                    <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {g.cards.map((c) => (
                            <li key={c.id} className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/5 transition hover:-translate-y-0.5 hover:border-sky-400/40 hover:shadow-lg hover:shadow-sky-500/10">
                                {/* REQ-11572: foto arriba y sellos cortos en lugar del párrafo, como las tarjetas de los referentes. */}
                                <div className="relative aspect-video overflow-hidden bg-slate-800">
                                    {c.image ? (
                                        <img
                                            src={`${c.image}-640.webp`}
                                            srcSet={`${c.image}-640.webp 640w, ${c.image}-1200.webp 1200w`}
                                            sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw"
                                            alt=""
                                            width={640}
                                            height={360}
                                            loading="lazy"
                                            decoding="async"
                                            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                                        />
                                    ) : null}
                                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/10 to-transparent" aria-hidden="true" />
                                    <span className="absolute left-3 top-3 rounded-full bg-slate-950/70 px-3 py-1 text-xs font-semibold text-white backdrop-blur">{c.provider}</span>
                                    {c.price ? <span className="absolute right-3 top-3 rounded-full bg-tp-cta px-3 py-1 text-xs font-semibold text-white">{c.price}</span> : null}
                                    <p className="absolute inset-x-3 bottom-3 text-lg font-bold leading-snug text-white">{c.title}</p>
                                </div>
                                <div className="flex flex-1 flex-col p-4">
                                    {c.highlights.length > 0 ? (
                                        <ul className="flex flex-wrap gap-2" aria-label={labels.includes}>
                                            {c.highlights.map((h) => (
                                                <li key={h} className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs text-slate-200">
                                                    <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5 text-sky-400" aria-hidden="true"><path fillRule="evenodd" d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4L8 12.6l7.3-7.3a1 1 0 0 1 1.4 0Z" clipRule="evenodd" /></svg>
                                                    {h}
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p className="text-sm text-slate-300">{c.description}</p>
                                    )}
                                    {c.cities.length > 0 ? (
                                        <details className="mt-3 text-xs text-slate-400">
                                            <summary className="cursor-pointer select-none text-sky-300 hover:text-sky-200">{c.cities.length === 1 ? labels.cityOne : labels.cityMany.replace('{n}', String(c.cities.length))}</summary>
                                            <p className="mt-2 leading-relaxed">{c.cities.join(' · ')}</p>
                                        </details>
                                    ) : null}
                                    <p className="mt-3 text-xs text-slate-400">{c.chargedByLabel}</p>
                                    <div className="mt-auto pt-4">
                                        {c.cta.kind === 'widget' ? (
                                            <button
                                                type="button"
                                                onClick={() => setPanel(c.chargedByLabel)}
                                                className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-tp-cta px-4 text-sm font-semibold text-white hover:bg-tp-cta-hover"
                                            >
                                                {c.cta.label}
                                            </button>
                                        ) : (
                                            <a
                                                href={c.cta.url}
                                                {...(c.cta.kind === 'catalog' ? {} : { target: '_blank' })} /* REQ-11595: catálogo = página del sitio */
                                                rel={c.cta.kind === 'deeplink' ? 'sponsored noopener noreferrer' : c.cta.kind === 'catalog' ? undefined : 'noopener noreferrer'}
                                                className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-tp-cta px-4 text-sm font-semibold text-white hover:bg-tp-cta-hover"
                                            >
                                                {c.cta.label}
                                            </a>
                                        )}
                                    </div>
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
            {panel ? <TransferPanel src={transferWidgetSrc} chargedBy={panel} lang={lang} onClose={() => setPanel(null)} /> : null}
        </>
    );
}
