import type { ReactNode } from 'react';
import type { MeetingView } from '@/ficha/lib/practical-view';

/**
 * REQ-10829 · Bloque 11 «Punto de encuentro y mapa» de la ficha única (decisión 28). Recibe solo la vista del punto
 * (ISP). El mapa llega como `children` (OCP/DIP): quien compone la ficha pasa el mapa de cliente; el bloque no carga
 * mapas ni lee banderas. Punto exacto → «Cómo llegar»; «Zona aproximada» → sin botón; sin vista, no pinta nada.
 * REQ-11071 (pedido de ficha C3): con grupos (por temporada), una lista corta por grupo en lugar del bloque pegado.
 * REQ-10908: con recogida en hotel, la línea «También te recogemos en tu hotel» junto al punto (o sola si no hay punto).
 */
export function PuntoEncuentroBlock({ view, pickup, text, children }: {
    view: MeetingView | null;
    pickup?: string | null;
    text: { heading: string; directions: string; zone: string; zoneNote: string };
    children?: ReactNode;
}) {
    if (!view && !pickup) return null;
    if (!view) {
        return (
            <section data-bloque="punto-de-encuentro" data-punto="recogida" className="mb-8">
                <h2 className="mb-3 font-display text-xl font-bold text-white">{text.heading}</h2>
                <p data-recogida-hotel className="font-medium text-[#E3E9F7]">{pickup}</p>
            </section>
        );
    }
    return (
        <section data-bloque="punto-de-encuentro" data-punto={view.kind} className="mb-8">
            <h2 className="mb-3 font-display text-xl font-bold text-white">{text.heading}</h2>
            {view.groups ? (
                <div data-punto-grupos className="mb-3 grid gap-3 sm:grid-cols-2">
                    {view.groups.map((g, k) => (
                        <div key={`${g.heading ?? ''}-${k}`} className={g.heading ? '' : 'sm:col-span-2'}>
                            {g.heading && <h3 className="mb-1 font-semibold text-white">{g.heading}</h3>}
                            <ul className="space-y-1 text-[#E3E9F7]">
                                {g.items.map((it) => <li key={it}>{it}</li>)}
                            </ul>
                        </div>
                    ))}
                </div>
            ) : view.title && <p className="mb-3 font-medium text-[#E3E9F7]">{view.title}</p>}
            {view.kind !== 'text' && children}
            {view.kind === 'zone' && (
                <p className="mt-3 text-sm text-white/70">{text.zone}: {text.zoneNote}</p>
            )}
            {pickup && <p data-recogida-hotel className="mt-3 font-medium text-[#E3E9F7]">{pickup}</p>}
            {view.kind === 'exact' && (
                <a href={view.directionsUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#008DFF] px-5 py-3 font-semibold text-[#7CC4FF] hover:bg-[#008DFF] hover:text-white">
                    {text.directions} →
                </a>
            )}
        </section>
    );
}
