'use client';

import { useEffect, useState } from 'react';
import { useLanguage } from '@/lib/language-context';
import { sortOptions, type TourSort } from '@/tours/lib/sort';
import { ClearSearch, SearchIcon, SearchSuggestList, SuggestBackdrop, useSearchSuggest } from '@/components/search/SearchSuggest';
import type { SuggestItem } from '@/search/suggest';
import { BUS_HREF, soloBus } from '@/search/lib/bus-turistico';
import { useLocalizedHref } from '@/components/i18n/useLocalizedHref';
import { formatCount } from '@/home/lib/format';
import { Breadcrumbs } from '@/components/destinations/Breadcrumbs';

interface ToursHeaderProps {
  total: number;
  lastUpdated?: string;
  search: string;
  onSearch: (value: string) => void;
  sort: TourSort;
  onSort: (sort: TourSort) => void;
  /** REQ-290: autocompletado (SEARCH_SUGGEST_ENABLED, la decide el servidor). Apagado = el buscador de siempre. */
  suggest?: boolean;
  /** REQ-11274: migas visibles; el mismo arreglo que alimenta el BreadcrumbList de la página. */
  crumbs?: { name: string; href: string }[];
}

/** Encabezado oscuro de /tours: H1 = nombre del menú (REQ-174), buscador grande, conteo real y "Ordenar por". */
/** REQ-12464: la fecha de actualización no le sirve al viajero; oculta, se vuelve a prender aquí. */
const MOSTRAR_ULTIMA_ACTUALIZACION = false;

export function ToursHeader({ total, lastUpdated, search, onSearch, sort, onSort, suggest = false, crumbs }: ToursHeaderProps) {
  const { t, language } = useLanguage();
  const localize = useLocalizedHref();
  const [q, setQ] = useState(search);
  useEffect(() => setQ(search), [search]);
  // REQ-11826: el autobús turístico no está en /tours (REQ-172), sino en su sección de traslados.
  const buscar = () => { if (soloBus(q)) window.location.assign(localize(BUS_HREF)); else onSearch(q.trim()); };
  // REQ-11759: destino, atracción, tour o tipo de actividad → su página; un destino sin página se busca aquí mismo (REQ-122).
  const pick = (item: SuggestItem) => {
    if ((item.group === 'destination' || item.group === 'didYouMean') && item.href.includes('search=')) { setQ(item.label); onSearch(item.label); }
    else if (item.group === 'all') buscar(); // REQ-11820
    else window.location.assign(item.href);
  };
  const s = useSearchSuggest(q, language, suggest, pick);
  // REQ-173 (INC-001): separador fijo, sin Intl del navegador.
  const count = formatCount(total, language === 'en' ? 'en' : 'es');

  return (
    <section className="border-b border-white/10">
      <div className={`mx-auto max-w-[1280px] px-4 pb-10 md:px-8 ${crumbs?.length ? 'pt-8 md:pt-10' : 'pt-12 md:pt-16'}`}>
        {/* REQ-11274: migas como en destinos (mismo componente y la misma separación hasta el eyebrow). */}
        {crumbs?.length ? <div className="mb-6"><Breadcrumbs items={crumbs} /></div> : null}
        <p role="status" /* REQ-12357 */ className="font-data mb-3 text-xs uppercase tracking-[0.3em] text-[#EAF54F]">{t('tours.eyebrow', '{count} EXPERIENCES AVAILABLE').replace('{count}', count)}</p>
        <h1 className="font-display mb-6 text-4xl font-bold leading-[1.05] text-white md:text-6xl">{t('tours.headline', 'Experiences')}</h1>
        <SuggestBackdrop open={s.open} />
        <form
          role="search"
          onSubmit={(e) => { e.preventDefault(); s.close(); buscar(); }}
          className="relative z-30 flex max-w-3xl gap-2 rounded-2xl border border-white/20 bg-white/10 p-2 backdrop-blur-xl"
        >
          <label htmlFor="tours-search" className="sr-only">{t('tours.filters.search')}</label>
          <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl bg-white pl-4">
            <SearchIcon className="text-[#304A9F] max-sm:hidden" />
            <input id="tours-search" value={s.value} onChange={(e) => { s.onInput(); setQ(e.target.value); }} {...s.inputProps}
              placeholder={t('tours.filters.searchPlaceholder')} className="min-w-0 flex-1 bg-transparent py-3.5 text-base text-[#0A1330] outline-none placeholder:text-gray-500" />
            <ClearSearch q={q} language={language} onClear={() => setQ('')} />
          </div>
          <button type="submit" className="flex min-w-12 items-center justify-center rounded-xl bg-[#C12909] px-3 py-3.5 font-semibold text-white hover:opacity-90 sm:px-7">
            <SearchIcon className="sm:hidden" /><span className="max-sm:sr-only">{t('tours.searchCta', 'Search')} →</span>
          </button>
          {suggest && <SearchSuggestList state={s} language={language} onPick={pick} />}
        </form>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          {MOSTRAR_ULTIMA_ACTUALIZACION && lastUpdated && <p className="font-data text-[11px] uppercase tracking-[0.2em] text-[#7C8DBA]">{t('tours.lastUpdated')}: {lastUpdated}</p>}
          <label className="flex items-center gap-3 text-sm text-[#A9B6D6]">
            {t('tours.sort.label', 'Sort by')}
            <select
              value={sort}
              onChange={(e) => onSort(e.target.value as TourSort)}
              className="rounded-xl border border-white/20 bg-[#121D45] px-3 py-2.5 text-sm font-semibold text-white outline-none focus:border-[#008DFF]"
            >
              {sortOptions(sort === 'relevance' || !!search).map((o) => <option key={o} value={o}>{t(`tours.sort.${o}`)}</option>)}
            </select>
          </label>
        </div>
      </div>
    </section>
  );
}
