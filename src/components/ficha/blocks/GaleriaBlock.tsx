import { imgLoading, transformedSrc, transformedSrcSet, HERO_WIDTHS } from '@/perf/lib/image';
import type { GalleryCell, GalleryLayout } from '@/ficha/lib/gallery';
import { GaleriaVisor } from './GaleriaVisor';
import { ariaMenores } from '@/i18n/lib/aria-menores-copy';

/** REQ-10896: clases literales por celda (Tailwind no compone nombres en tiempo de ejecución). */
const CELL: Record<`${GalleryCell['colSpan']}x${GalleryCell['rowSpan']}`, string> = {
    '1x1': 'md:col-span-1 md:row-span-1',
    '2x1': 'md:col-span-2 md:row-span-1',
    '1x2': 'md:col-span-1 md:row-span-2',
    '2x2': 'md:col-span-2 md:row-span-2',
};

/**
 * REQ-10809 · Bloque 2 «Galería» de la ficha única: 1 grande + 4; con una foto, foto única. Solo pinta el
 * (REQ-10896: con 2, 3, 4 o 5 fotos la rejilla no deja huecos; cada celda lateral trae su tamaño en `cells`)
 * `galleryLayout` ya calculado y el título para el texto alternativo (ISP). Sin hooks: sirve en servidor (DIP).
 * REQ-10927: cada foto es un botón `data-foto`; el visor lo pone `GaleriaVisor` (cliente).
 */
export function GaleriaBlock({ layout, title, lang = 'es' }: { layout: GalleryLayout; title: string; /** REQ-12364 */ lang?: string }) {
    const a = ariaMenores(lang);
    if (layout.kind === 'none') return null;
    const main = layout.main;
    const mainImg = (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src={transformedSrc(main.url, 1200)}
            srcSet={transformedSrcSet(main.url, HERO_WIDTHS /* REQ-1560 */)}
            sizes={layout.kind === 'single' ? '100vw' : '(max-width: 768px) 100vw, 50vw'}
            alt={main.alt ?? title}
            {...imgLoading(true)}
            className={layout.kind === 'single' ? 'h-72 w-full object-cover md:h-[450px] lg:h-[clamp(330px,calc(100dvh_-_410px),450px)]' : 'h-72 w-full object-cover md:h-full'} // REQ-10928
        />
    );
    // El nombre del botón incluye el texto que se ve en él (WCAG 2.5.3; el humo lo revisa con axe).
    const abre = (i: number, className: string, children: React.ReactNode, visto = '') => (
        <button type="button" data-foto={i} aria-label={`${a.foto(i + 1)}${visto && `, ${visto}`}`} className={`relative cursor-zoom-in ${className}`}>{children}</button>
    );
    const fotos = (layout.kind === 'single' ? [main] : layout.all).map((m) => ({ url: m.url, alt: m.alt ?? '' }));
    if (layout.kind === 'single') {
        return (
            <GaleriaVisor images={fotos} title={title}>
                <section data-bloque="galeria" className="mb-10 overflow-hidden rounded-3xl">{abre(0, 'block w-full', mainImg)}</section>
            </GaleriaVisor>
        );
    }
    return (
        <GaleriaVisor images={fotos} title={title}>
            <section data-bloque="galeria" className="mb-10 grid grid-cols-1 gap-2.5 overflow-hidden rounded-3xl md:grid-cols-4 md:grid-rows-[220px_220px] lg:grid-rows-[repeat(2,clamp(160px,calc((100dvh_-_420px)/2),220px))]">
                {abre(0, 'block md:col-span-2 md:row-span-2', <>
                    {mainImg}
                    <span className="absolute bottom-3 right-3 rounded-full bg-[#0A1330]/75 px-3 py-1.5 text-sm font-semibold text-white md:hidden">{`1 / ${fotos.length}`}</span>
                </>, `1 / ${fotos.length}`)}
                {layout.side.map((m, k) => {
                    const celda = `${layout.cells[k]?.colSpan ?? 1}x${layout.cells[k]?.rowSpan ?? 1}` as const;
                    const mas = k === layout.side.length - 1 && layout.more > 0 ? `+${layout.more}` : '';
                    return (
                        <button type="button" key={m.url} data-foto={k + 1} data-celda={celda} aria-label={`${a.foto(k + 2)}${mas && `, ${mas}`}`} className={`relative hidden cursor-zoom-in md:block ${CELL[celda as keyof typeof CELL]}`}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={transformedSrc(m.url, 640)} alt={m.alt ?? ''} {...imgLoading(false)} className="h-full w-full object-cover" />
                            {mas && (
                                <span className="absolute inset-0 flex items-center justify-center bg-[#0A1330]/55 text-sm font-semibold text-white">{mas}</span>
                            )}
                        </button>
                    );
                })}
            </section>
        </GaleriaVisor>
    );
}
