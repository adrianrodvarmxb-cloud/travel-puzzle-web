'use client';

import { useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '@/assets/svg';
import type { CalendarViewModel } from '@/tours/lib/calendar-view';

/**
 * Calendario de fechas y precios de un tour de proveedor (REQ-3469).
 *
 * Una sola responsabilidad: pintar el mes que trae el servidor y cambiar de mes. Todo lo que depende del
 * idioma (nombres de mes, días de la semana, textos) y el precio ya vienen formateados en `view`, así que
 * aquí no hay `Intl`, ni `toLocale*`, ni reloj: el html del servidor y el del cliente son idénticos (INC-001).
 *
 * Los días informan, no se eligen: mientras la reserva en línea de proveedor no exista, un día que parezca
 * un botón sería una fachada. Apartar sigue siendo el camino que ya tiene la ficha.
 *
 * REQ-10959 (ola 8, PR 3): en la página del paso de reserva, con `selectHref`, cada día ofrecido es un enlace
 * (`selectHref` + fecha) y `selected` marca el elegido. Sin esas props (la ficha), todo sigue igual (LSP).
 * REQ-11147: con `onSelect` (ficha del viaje), cada día ofrecido es un botón que avisa la fecha elegida al formulario.
 */
// REQ-3469, REQ-3471, REQ-10959, REQ-11147
export function ProviderDateCalendar({ view, selectHref, selected = null, onSelect }: { view: CalendarViewModel; selectHref?: string; selected?: string | null; onSelect?: (date: string) => void }) {
    const inicial = selected ? view.months.findIndex((m) => m.cells.some((c) => c?.date === selected)) : -1;
    const [i, setI] = useState(Math.min(Math.max(inicial >= 0 ? inicial : view.start, 0), view.months.length - 1));
    const mes = view.months[i];
    if (!mes) return null;

    return (
        <div className="space-y-3">
            <p className="font-display text-lg font-bold">{view.copy.title}</p>

            <div className="flex items-center justify-between">
                <button
                    type="button"
                    onClick={() => setI((n) => Math.max(0, n - 1))}
                    disabled={i === 0}
                    aria-label={view.copy.prev}
                    className="rounded-full p-2 transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-30"
                >
                    <ChevronLeftIcon className="h-5 w-5" />
                </button>
                {/* REQ-12270: solo la primera letra; la clase anterior escribía «Abril De 2027». */}
                <span aria-live="polite" /* REQ-12360 */ className="rounded-full bg-muted px-4 py-1.5 text-sm font-medium inline-block first-letter:uppercase">{mes.label}</span>
                <button
                    type="button"
                    onClick={() => setI((n) => Math.min(view.months.length - 1, n + 1))}
                    disabled={i === view.months.length - 1}
                    aria-label={view.copy.next}
                    className="rounded-full p-2 transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-30"
                >
                    <ChevronRightIcon className="h-5 w-5" />
                </button>
            </div>

            <div className="grid grid-cols-7 gap-1" aria-hidden="true">
                {view.weekdays.map((d) => (
                    <div key={d} className="py-1 text-center text-[11px] font-medium text-muted-foreground">{d}</div>
                ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
                {mes.cells.map((c, k) =>
                    c === null ? (
                        <div key={`v${k}`} className="min-h-12" />
                    ) : (
                        (() => {
                            const elegido = selected !== null && c.date === selected;
                            const enlace = !!selectHref && c.bookable;
                            const boton = !enlace && !!onSelect && c.bookable; // REQ-11147
                            const clase = `flex min-h-12 flex-col items-center justify-center rounded-lg px-0.5 py-1 text-center ${
                                elegido
                                    ? 'bg-[#C12909] text-white'
                                    : c.bookable
                                      ? `bg-muted text-foreground border-b-2 border-tp-blue-primary${enlace || boton ? ' cursor-pointer hover:bg-tp-blue-primary/10' : ''}`
                                      : 'text-muted-foreground line-through'
                            }`;
                            const contenido = (
                                <>
                                    <span className="sr-only">{`${view.weekdays[k % 7]} `}</span>
                                    <span className="text-sm font-medium leading-none">{c.day}</span>
                                    <span className="sr-only">{` ${mes.label}${c.bookable ? '' : `, ${view.copy.closed}`}`}</span>{/* REQ-11982 y REQ-12360: el nombre del día lleva el mes y si no hay salida */}
                                    {c.price && <span className={`mt-1 block text-[11px] leading-none ${elegido ? 'text-white/90' : 'text-muted-foreground'}`}>{c.price}</span>}
                                    {/* REQ-11458: la moneda del proveedor bajo los pesos finales; REQ-11599: a 11 px. */}
                                    {c.price && c.sub && <span data-precio-proveedor className={`mt-0.5 block text-[11px] leading-none ${elegido ? 'text-white/80' : 'text-muted-foreground/80'}`}>{c.sub}</span>}
                                    {/* REQ-10863 (G3): se ofrece sin precio publicado; se dice, no se inventa. */}
                                    {!c.price && c.quote && <span className="mt-1 block hyphens-auto break-words px-px text-[11px] leading-tight tracking-tighter text-muted-foreground">{view.copy.quote}</span>}
                                    {/* REQ-11228: puntito ligero en los días con recargo o adicional especial. */}
                                    {c.special && <span data-especial aria-hidden="true" className={`mt-0.5 block h-1.5 w-1.5 rounded-full ${elegido ? 'bg-white' : 'bg-[#EAF54F]'}`} />}
                                </>
                            );
                            const comunes = {
                                'data-ofrecido': c.bookable ? 'true' : 'false',
                                'data-elegido': elegido ? 'true' : undefined,
                                'aria-current': elegido ? ('date' as const) : undefined,
                                title: c.bookable ? [c.price ?? (c.quote ? view.copy.quote : undefined), c.special ? view.copy.special : undefined].filter(Boolean).join(' · ') || undefined : c.why ?? view.copy.closed,
                                className: clase,
                            };
                            if (boton) return <button key={c.date} type="button" data-fecha={c.date} onClick={() => onSelect!(c.date)} {...comunes}>{contenido}</button>;
                            return enlace ? (
                                <a key={c.date} href={`${selectHref}${c.date}`} {...comunes}>{contenido}</a>
                            ) : (
                                <div key={c.date} {...comunes}>{contenido}</div>
                            );
                        })()
                    ),
                )}
            </div>

            {/* REQ-10914: visible también en celular, donde no hay `title`. */}
            {mes.why && <p className="text-xs text-muted-foreground">{mes.why}</p>}
            {mes.quote && <p className="text-xs text-muted-foreground">{mes.quote}</p>}
            {view.terms && <p className="text-xs text-muted-foreground">{view.terms}</p>}
            <p className="text-xs text-muted-foreground">{view.copy.note}</p>
            {view.copy.special && (
                <p data-leyenda-especial className="flex items-center gap-2 text-xs text-muted-foreground"><span aria-hidden="true" className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#EAF54F]" />{view.copy.special}</p>
            )}
        </div>
    );
}
