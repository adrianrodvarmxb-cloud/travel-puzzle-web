'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from '@/components/i18n/LocalizedLink';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@/lib/language-context';
import { useLocalizedHref } from '@/components/i18n/useLocalizedHref';
import { homeCopy } from '@/home/lib/copy';
import { ESCENAS, VER } from '@/home/lib/escenas';
import { destinationHref, nameIn, type DestinationCard } from '@/home/lib/destinations';
import { heroFocusStyle, type HeroSlide } from '@/home/lib/hero';
import { partirTitular } from '@/home/lib/titular';
import { PlatformTextLogo } from '@/components/layout/PlatformTextLogo';
import { ClearSearch, SearchIcon, SearchSuggestList, SuggestBackdrop, useSearchSuggest } from '@/components/search/SearchSuggest';
import { HeroVideo } from './HeroVideo';
import { heroSlidesToMount, imgLoading, transformedSrc, transformedSrcSet } from '@/perf/lib/image';

/** Respaldo si ninguna ciudad del carrusel tiene tours: una foto sin enlace. */
const FALLBACK: HeroSlide = { image: '/home/hero/venecia.webp', focus: '66% 50%', focusMobile: '64% 50%', href: '/tours', tours: 0, names: {} };

/** Hero: titular fijo, buscador, accesos a ciudades y la ciudad de la foto con sus tours reales. */
/** Línea amarilla sobre el titular: el logo ya trae el lema (decisión del PO, 3 nov 2026). */
const SHOW_HERO_EYEBROW = false;
// REQ-12534: logotipo y eslogan viven en el encabezado; aquí se repetían. Reversible.
const SHOW_HERO_BRAND = false;
// REQ-11772: la portada va centrada como la de wtm.com; la tarjeta «En pantalla» y sus puntos quedan ocultos (reversible).
const SHOW_HERO_CITY_CARD = false;
// REQ-11785: «que sean solo los videos» (PO, 22-12-2026): las fotos de destinos quedan ocultas (reversible).
const SHOW_HERO_PHOTOS = false;
// REQ-11806: en lugar de la fila fija de ciudades va el lugar que se ve en el video (reversible).
const SHOW_QUICK_CITIES = false;

export function HeroSearch({ slides, quickCities, sceneHrefs, suggest = false }: { slides: HeroSlide[]; quickCities: DestinationCard[]; sceneHrefs: string[]; /** REQ-11820: las mismas sugerencias que /tours (SEARCH_SUGGEST_ENABLED). */ suggest?: boolean }) {
  const { language } = useLanguage();
  const localize = useLocalizedHref();
  const c = homeCopy(language);
  const titular = partirTitular(c.heroHeadline); // REQ-11604
  const router = useRouter();
  const [q, setQ] = useState('');
  const pick = (item: { href: string }) => router.push(item.href);
  const s = useSearchSuggest(q, language, suggest, pick);
  const [i, setI] = useState(0);
  const [escena, setEscena] = useState(0); // REQ-11806
  const hold = useRef(false); // con el puntero o el foco encima no cambia de destino antes del clic
  const onScene = useCallback((i: number) => { if (!hold.current) setEscena(i); }, []);
  const [want, setWant] = useState(0); // REQ-1564: la foto siguiente se pide al llegar su turno
  const list = slides.length ? slides : [FALLBACK];
  const n = i % list.length;
  const current = list[n];
  const city = nameIn(current.names, language);

  useEffect(() => {
    if (!SHOW_HERO_PHOTOS || list.length < 2) return;
    const id = setInterval(() => setWant((x) => (x + 1) % list.length), 6000);
    return () => clearInterval(id);
  }, [list.length]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    s.close();
    const v = q.trim();
    router.push(localize(v ? `/tours?search=${encodeURIComponent(v)}` : '/tours')); // REQ-655
  };

  return (
    <section className={`relative -mt-16 flex min-h-[640px] items-center ${s.open ? 'z-10' : 'overflow-hidden'} bg-[#0A1330] md:-mt-20 md:min-h-[max(720px,92svh)]`}>{/* REQ-11772: el menú va encima */}
      {/* REQ-1564: solo se monta la foto visible y la que se pide; cambia cuando la nueva ya cargó (sin hueco). */}
      {SHOW_HERO_PHOTOS && heroSlidesToMount(list.length, n, want).map((k) => {
        const s = list[k];
        return (
          // Foto vertical solo en celular cuando la ciudad tiene una (PO, 17-12-2026: Santorini).
          <picture key={s.image}>
            {s.imageMobile && <source media="(max-width: 767px)" srcSet={transformedSrcSet(s.imageMobile, [480, 828, 1200])} sizes="100vw" />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={transformedSrc(s.image, 1600)}
            srcSet={transformedSrcSet(s.image, [480, 828, 1200, 1600])} // REQ-1563
            sizes="100vw"
            alt={nameIn(s.names, language) || 'Travel Puzzle'}
            className={`absolute inset-x-0 top-0 h-[55%] w-full object-cover [object-position:var(--hero-focus-m)] md:inset-0 md:h-full transition-opacity duration-1000 md:[object-position:var(--hero-focus)] ${k === n ? 'opacity-100' : 'opacity-0'}`}
            style={heroFocusStyle(s.focus, s.focusMobile ?? s.focus) as React.CSSProperties}
            {...imgLoading(k === 0)}
            onLoad={k !== n && k === want ? () => setI(want) : undefined}
          />
          </picture>
        );
      })}
      {/* En celular la foto ocupa la franja de arriba (55 %), con menos zoom y su motivo a la vista; el texto y la tarjeta van sobre azul (PO, 17-12-2026). */}
      {SHOW_HERO_PHOTOS && (
        <>
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,19,48,0.15)_0%,rgba(10,19,48,0.25)_30%,rgba(10,19,48,0.75)_50%,#0A1330_55%,#0A1330_100%)] md:hidden" />
          <div className="absolute inset-0 hidden bg-[linear-gradient(180deg,rgba(10,19,48,0.25)_0%,rgba(10,19,48,0.6)_55%,#0A1330_100%)] md:block" />
        </>
      )}

      <HeroVideo onScene={onScene} pauseLabel={c.heroPause} playLabel={c.heroPlay} />

      <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-20 pt-24 text-center md:px-8 md:pt-28">
        <div className="min-w-0">
          {/* REQ-11772: logotipo grande al centro, como en el video. */}
          {SHOW_HERO_BRAND && (
            <div className="mb-5 flex flex-col items-center gap-2 [text-shadow:0_2px_18px_rgba(10,19,48,0.85)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/icono-tp-320.webp" alt="" width={128} height={128} className="h-24 w-auto md:h-32" />
              <PlatformTextLogo size="xl" layout="brand" onPhoto />
            </div>
          )}
          {SHOW_HERO_EYEBROW && <p className="font-data mb-4 text-[11px] uppercase tracking-[0.3em] text-[#EAF54F] md:text-xs">{c.heroEyebrow}</p>}
          {/* REQ-11604: dos pesos como el logotipo (ligera + seminegrita) y el eslogan de marca en Caveat. */}
          <h1 className="font-display mb-7 text-[42px] leading-[1.02] tracking-[-0.02em] text-white [text-shadow:0_2px_18px_rgba(10,19,48,0.85)] md:text-6xl lg:text-7xl">
            {titular.ligera && <span className="font-extralight">{titular.ligera}</span>}<span className="font-semibold">{titular.fuerte}</span>
          </h1>
          {SHOW_HERO_BRAND && <p className="font-slogan mb-7 mt-2 text-3xl text-[#EAF54F] md:text-4xl">{c.heroSlogan}</p>}
          <SuggestBackdrop open={s.open} />
          <form onSubmit={submit} role="search" className="relative z-30 mx-auto flex max-w-2xl gap-2 rounded-2xl border border-white/20 bg-white/10 p-2 backdrop-blur-xl">
            <label htmlFor="home-search" className="sr-only">{c.searchPlaceholder}</label>
            <div className="relative flex min-w-0 flex-1 items-center gap-3 rounded-xl bg-white pl-4 text-left focus-within:ring-4 focus-within:ring-[#008DFF]" /* REQ-11976 */>
              <SearchIcon className="text-[#304A9F] max-sm:hidden" />
              <input id="home-search" value={s.value} onChange={(e) => { s.onInput(); setQ(e.target.value); }} {...s.inputProps} placeholder={c.searchPlaceholder} className="peer min-w-0 flex-1 bg-transparent py-4 text-base text-[#0A1330] outline-none placeholder:text-transparent sm:placeholder:text-gray-500" />
              {/* REQ-173: en celular, frase corta para que no se corte; solo CSS, mismo HTML en servidor y navegador (INC-001). */}
              <span aria-hidden="true" data-testid="home-search-short" className="pointer-events-none absolute left-4 hidden text-base text-gray-500 peer-placeholder-shown:block sm:peer-placeholder-shown:hidden">{c.searchPlaceholderShort}</span>
              <ClearSearch q={q} language={language} onClear={() => setQ('')} />
            </div>
            {/* REQ-11820 (UX-89): en celular, la lupa junto al campo; así las sugerencias no la tapan. */}
            <button type="submit" className="flex min-w-14 items-center justify-center rounded-xl bg-[#C12909] px-4 py-4 font-semibold text-white transition-opacity hover:opacity-90 sm:px-7">
              <SearchIcon className="sm:hidden" /><span className="max-sm:sr-only">{c.searchCta}</span>
            </button>
            {suggest && <SearchSuggestList state={s} language={language} onPick={pick} />}
          </form>
          {/* REQ-11806: el lugar que se ve en el video, con su enlace. */}
          <div className="mt-4 flex justify-center">
            <Link href={sceneHrefs[escena]} prefetch={false} onPointerEnter={() => { hold.current = true; }} onPointerLeave={() => { hold.current = false; }} onFocus={() => { hold.current = true; }} onBlur={() => { hold.current = false; }} className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/60 bg-[#0A1330]/60 px-4 py-2 text-sm font-semibold text-white transition hover:border-[#008DFF] active:scale-95">
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#EAF54F" strokeWidth="2"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z" /><circle cx="12" cy="10" r="2.5" /></svg>
              {VER[language] ?? VER.en} {ESCENAS[escena].lugar[language] ?? ESCENAS[escena].lugar.en}
              <span aria-hidden="true">→</span>
            </Link>
          </div>
          {SHOW_QUICK_CITIES && quickCities.length > 0 && (
            <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
              {quickCities.map((d) => (
                <Link key={d.cityId} href={destinationHref(d)} className="shrink-0 whitespace-nowrap rounded-full border border-white/25 px-3.5 py-2 text-sm text-[#DCE4F5] transition-colors hover:border-[#008DFF] hover:text-white">
                  {nameIn(d.names, language)}
                </Link>
              ))}
            </div>
          )}
        </div>

        {SHOW_HERO_CITY_CARD && current.tours > 0 && (
          <div className="mx-auto mt-6 flex max-w-sm flex-col gap-3 text-left">
            <div className="rounded-2xl border border-white/20 bg-[#0A1330]/55 px-5 py-4 backdrop-blur-xl">
              <p className="font-display text-2xl font-semibold text-white">{city}</p>
              <p className="mb-3 text-sm text-[#A9B6D6]">{c.tours(current.toursText ?? String(current.tours)) /* REQ-3380 */}</p>
              <Link href={current.href} className="text-sm font-semibold text-[#EAF54F] hover:text-white">{c.seeToursIn(city)}</Link>
            </div>
            {list.length > 1 && (
              <div className="flex gap-1.5">
                {list.map((s, k) => (
                  <button key={s.image} type="button" onClick={() => setI(k)} aria-label={nameIn(s.names, language)} className="flex h-6 flex-1 items-center" style={{ flexGrow: k === n ? 2 : 1 }}>
                    <span className={`block h-[3px] w-full rounded ${k === n ? 'bg-white' : 'bg-white/30'}`} />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
