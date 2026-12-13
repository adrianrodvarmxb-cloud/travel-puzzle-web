/** REQ-10802 · §J: aviso de traducción de cortesía, con enlace a la versión en español (la que obliga). Solo presenta. */
export interface AvisoTraduccionProps {
  lang: string;
  aviso: string;
  enlaceEspanol: string;
  hrefEspanol: string;
  /** "inicio" o "pie": el mismo texto va en los dos lugares (dictamen, punto 18). */
  lugar: 'inicio' | 'pie';
}

// REQ-10802
export function AvisoTraduccion({ lang, aviso, enlaceEspanol, hrefEspanol, lugar }: AvisoTraduccionProps) {
  return (
    <aside
      lang={lang}
      data-aviso-traduccion={lugar}
      className={`${lugar === 'inicio' ? 'mt-4' : 'mx-auto w-full max-w-3xl px-4 pb-16'}`}
    >
      <div className="rounded-xl border border-[#EAF54F]/30 bg-[#EAF54F]/10 px-4 py-3 text-sm leading-relaxed text-[#EAF54F]">
        <p>{aviso}</p>
        <p className="mt-2">
          {/* La versión en español no lleva prefijo de idioma: enlace normal, sin localizar. */}
          <a href={hrefEspanol} hrefLang="es" lang="es" className="underline underline-offset-2 hover:text-white">
            <span lang={lang}>{enlaceEspanol}</span>
          </a>
        </p>
      </div>
    </aside>
  );
}
