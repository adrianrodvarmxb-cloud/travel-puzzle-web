import Link from '@/components/i18n/LocalizedLink';
import { atraccionCopy, atraccionNombre, type AtraccionPagina } from '@/destinations/lib/atracciones';
import type { SupportedLanguage } from '@/types';

const CHIP = 'inline-flex min-h-11 shrink-0 items-center rounded-full border border-white/20 px-4 text-sm font-medium text-white hover:border-white/50';

/** REQ-11579: atracciones de una ciudad con 3 o más tours. REQ-11731: en la página de una atracción enlaza a las demás y a la guía de la ciudad. REQ-11956: `guias` admite varios enlaces. */
export function AtraccionesNav({ lugares, lang, guias = [], nombre }: { lugares: AtraccionPagina[]; lang: SupportedLanguage; guias?: { href: string; label: string }[]; nombre?: (a: AtraccionPagina) => string }) {
    if (!lugares.length && !guias.length) return null;
    // REQ-11956: las guías van en su propio renglón; mezcladas, «Atracciones:» quedaba a media línea.
    if (lugares.length && guias.length) return <><AtraccionesNav lugares={[]} lang={lang} guias={guias} /><AtraccionesNav lugares={lugares} lang={lang} nombre={nombre} /></>;
    // REQ-11799: los tipos de actividad van en su propio renglón, después de los lugares.
    const actividades = lugares.filter((a) => a.atraccion.actividad);
    if (actividades.length && actividades.length < lugares.length) return <><AtraccionesNav lugares={lugares.filter((a) => !a.atraccion.actividad)} lang={lang} nombre={nombre} /><AtraccionesNav lugares={actividades} lang={lang} nombre={nombre} /></>;
    const titulo = lugares.length ? atraccionCopy(lugares[0], lang, '').seccion : '';
    return (
        <nav aria-label={titulo || guias[0].label} className="mt-6 flex items-center gap-2 overflow-x-auto pb-2 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {guias.map((g) => <Link key={g.href} href={g.href} className={CHIP}>{g.label}</Link>)}
            {titulo && <span className="mr-1 shrink-0 text-sm font-semibold text-white">{titulo}:</span>}
            {lugares.map((a) => <Link key={a.href} href={a.href} className={CHIP}>{nombre?.(a) ?? atraccionNombre(a.atraccion, lang)}</Link>)}
        </nav>
    );
}
