/* eslint-disable @next/next/no-img-element */
import { CobroEnPesos, LineaVisitante, MontoVisitante } from '@/components/precio/MonedaVisitante'; // REQ-11458
import Link from '@/components/i18n/LocalizedLink';
import type { ItineraryView } from '@/cart/lib/itinerary-view';
import type { PiezaAutorizable } from '@/cart/autorizar';
import { pasosDelViaje, type EstadoLinea, type Paso } from '@/cart/lib/pasos';
import { resumenCarrito } from '@/cart/lib/resumen';
import { cartCopy, cartLang, type CartCopy, type CartLang } from '@/cart/lib/copy';
import { TablaCancelacion } from '@/components/ficha/TablaCancelacion';
import { LO_QUIERO } from '@/ficha/lib/lo-quiero';
import { imgLoading, transformedSrc } from '@/perf/lib/image';
import { AutorizarViaje } from './AutorizarViaje';
import { CTA } from './cta';
import { RemoveCartLine } from './RemoveCartLine';


const ENLACE = 'inline-flex min-h-11 min-w-11 items-center text-sm text-sky-300 underline underline-offset-4 hover:text-white';
const TONO = { toca: 'text-white', sigue: 'text-slate-300', confirmando: 'text-[#EAF54F]', reservado: 'text-[#34d399]', aparte: 'text-slate-300' } as const;
const DISCO = { toca: 'bg-white text-[#0A1330]', sigue: 'border-[1.5px] border-slate-400 text-slate-300', confirmando: 'bg-[#EAF54F] text-[#0A1330]', reservado: 'bg-[#34d399] text-[#06281c]' } as const;

interface Props {
    view: ItineraryView; /** REQ-11428 */ lang?: string;
    /** REQ-11431: enlace a Mila con el código de lectura oculto (solo con CART_ADD_ENABLED = "mila"). */ milaHref?: string | null;
    /** REQ-12398: en qué va cada pieza, por `key`. */ estados?: Record<string, EstadoLinea>;
    /** Lo que se autoriza en su propia tarjeta; vacío = cobro apagado. */ piezas?: PiezaAutorizable[];
    /** AAAA-MM-DD */ hoy: string; email?: string | null;
}

/**
 * REQ-12398 (PO, 26-12-2026, «Sí, construirlo así»; reemplaza la lista de REQ-11737): el carrito por pasos. Una tarjeta por
 * tour, en orden, con un solo botón rojo: el del que toca. Al lado, lo que cuesta. Solo pinta `pasosDelViaje` y `resumenCarrito`.
 */
export function TripByDay({ view, lang: l = 'es', milaHref = null, estados = {}, piezas = [], hoy, email = null }: Props) {
    if (view.empty) return null;
    const lang = cartLang(l), c = cartCopy(lang), r = resumenCarrito(view);
    const { pasos, frase, total, viajes } = pasosDelViaje(view, { estados, aqui: new Set(piezas.map((p) => p.itemId)), hoy, c });
    const corto = view.totals.length === 1; // con una sola moneda, el código va solo en el total
    const empezado = pasos.some((p) => p.hecho);
    const pagos = total - pasos.filter((p) => p.item.segundo?.eur === 0).length; // REQ-12539: el free tour no es un pago
    return (
        <div data-viaje-por-dia>
            {frase && <p data-frase className="mt-3 max-w-[46ch] text-lg text-slate-200">{frase}</p>}
            <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-8">
                <div>
                    <h2 className="sr-only">{c.byDay}</h2>
                    <ol className="grid gap-4">
                        {pasos.map((p) => <Tarjeta key={p.item.key} p={p} c={c} lang={lang} email={email} empezado={empezado} pieza={piezas.find((x) => x.itemId === p.item.key)} />)}
                    </ol>
                    <Link href="/tours" className="mt-3 inline-flex min-h-11 items-center font-semibold text-sky-300 underline underline-offset-4 hover:text-white">{c.addMore}</Link>
                    {view.visa && view.visa.length > 0 && (
                        // REQ-11650: requisitos de los países del viaje (pasaporte mexicano), con la fuente de la ficha.
                        <details data-viaje-visa className="group mt-2 rounded-2xl border border-white/20 px-4">
                            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-2 text-[15px] font-semibold text-white [&::-webkit-details-marker]:hidden">
                                {c.visaFor(view.visaPaises ?? '')}<span aria-hidden className="group-open:rotate-180">▾</span>
                            </summary>
                            <ul className="space-y-1 pb-4 text-sm text-slate-300">
                                {view.visa.map((v, i) => <li key={i}>{v}</li>)}
                            </ul>
                        </details>
                    )}
                </div>
                <aside data-viaje-total aria-labelledby="resumen-viaje" className="rounded-3xl bg-[#141F4E] p-6 text-white lg:sticky lg:top-24">
                    <h2 id="resumen-viaje" className="text-xl font-semibold">{c.summary}</h2>
                    <ul className="mt-4 space-y-3 text-[15px] text-slate-200">
                        {pasos.map((p) => <li key={p.item.key} className="flex justify-between gap-4"><span className="line-clamp-2">{p.n && `${p.n}. `}{p.item.title}</span><span className="shrink-0"><MontoVisitante text={p.item.price} corto={corto} /></span></li>)}
                    </ul>
                    {r.total && <p className="mt-4 flex items-baseline justify-between gap-4 border-t border-white/20 pt-4 text-lg font-semibold"><span>{c.total}</span> <span><MontoVisitante text={r.total} />{r.aprox && <span className="text-sm font-normal text-slate-300"> {c.approx}</span>}</span></p>}
                    <CobroEnPesos text={r.total} lang={lang} aprox={r.aprox ? c.approx : undefined} className="mt-1 block text-right text-sm text-slate-300" />
                    {pagos > 1 && <p className="mt-2 text-sm text-slate-300">{c.payCount(pagos, viajes)}</p>}
                    {r.cobran && (
                        // REQ-11738 (dictamen 22-12-2026, condiciones 1 y 3): quién cobra cada parte, cuánto, en qué moneda y cuándo.
                        <div data-quien-cobra className="mt-4 rounded-2xl border border-white/20 p-4 text-sm text-slate-200">
                            {r.cobran.nuestro && <p>{c.toUs}: <strong className="whitespace-nowrap font-semibold text-white">{r.cobran.nuestro}</strong></p>}
                            <p>{c.toOperator}: <strong className="whitespace-nowrap font-semibold text-white">{r.cobran.operador}</strong></p>
                            <p className="mt-2 text-slate-300">{c.secondNote}</p>
                        </div>
                    )}
                    {view.quotes > 0 && <p className="mt-2 text-sm text-slate-300">{c.quotes(view.quotes)}</p>}
                    {/* REQ-11431 (decisión 44): Mila lee este viaje (solo lectura) con el código que va oculto en el mensaje. */}
                    {milaHref && <a data-viaje-mila href={milaHref} target="_blank" rel="noopener noreferrer" className="mt-5 flex min-h-12 items-center justify-center rounded-full border-[1.5px] border-[#25D366] px-5 text-center text-[15px] font-semibold text-white hover:bg-[#25D366]/15">{c.milaHelp}</a>}
                </aside>
            </div>
        </div>
    );
}

function Tarjeta({ p, c, lang, email, empezado, pieza }: { p: Paso; c: CartCopy; lang: CartLang; email: string | null; empezado: boolean; pieza?: PiezaAutorizable }) {
    const { item: i, estado, hecho } = p, toca = estado === 'toca';
    const titulo = { toca: p.n ? (empezado ? c.nextOne : c.startHere) : null, sigue: c.later, confirmando: c.confirming, reservado: c.booked, aparte: null }[estado];
    const enlaces = (
        <div className={`flex flex-wrap items-center gap-x-6 sm:col-span-1 sm:col-start-2 ${toca ? 'col-span-full' : 'col-start-2'}`}>
            {hecho ? <Link href={hecho.href} aria-label={`${c.seeBooking}: ${i.title}`} className={ENLACE}>{c.seeBooking}</Link> : (
                <>
                    {i.href && <Link href={i.href} aria-label={`${c.edit}: ${i.title}`} className={ENLACE}>{c.edit}</Link>}
                    <RemoveCartLine refId={i.ref} date={i.date} label={c.remove} error={c.removeError} />
                </>
            )}
        </div>
    );
    const boton = `${CTA} col-span-full mt-2 sm:mt-0 sm:col-span-1 sm:col-start-3 sm:row-start-2 sm:self-start sm:justify-self-end`;
    return (
        <li data-pieza={i.ref} data-estado={estado} className={`rounded-[20px] p-4 sm:p-5 ${toca ? 'border-[1.5px] border-white bg-[#141F4E]' : 'border border-white/20'}`}>
            {titulo && (
                <p className={`mb-3.5 flex items-center gap-2.5 font-semibold ${TONO[estado]}`}>
                    {estado !== 'aparte' && (p.n || hecho) && <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[15px] font-bold ${DISCO[estado]}`}>{hecho ? <Icono listo={estado === 'reservado'} /> : p.n}</span>}
                    {titulo}
                </p>
            )}
            <div className="grid grid-cols-[80px_minmax(0,1fr)] gap-x-4 gap-y-2 sm:grid-cols-[132px_minmax(0,1fr)_auto] sm:grid-rows-[auto_1fr]">
                <div className="h-20 overflow-hidden rounded-xl bg-[#1B2A63] sm:row-span-2 sm:h-28">
                    {i.image && <img src={transformedSrc(i.image, 320)} alt="" {...imgLoading(false)} className="h-full w-full object-cover" />}
                </div>
                <div className="text-sm leading-[21px] text-slate-300 sm:row-span-2">
                    <p className="mb-1 text-lg font-semibold leading-snug text-white">{i.title}</p>
                    {i.option && <p>{i.option}</p>}
                    <p className="first-letter:uppercase">{p.dia}</p>
                    <p>{i.people}</p>
                    {i.operated && <p>{i.operated}</p>}
                    {i.segundo && i.segundo.eur > 0 && !hecho && <p data-segundo-pago>{c.toOperator}: {`EUR €${i.segundo.eur}`}</p>}
                    {i.empalme && !hecho && <p data-empalme className="font-semibold text-[#FFD66B]">{i.empalme}</p>}
                    <Precio i={i} className="mt-2 sm:hidden" />
                    {toca && pieza && (pieza.tabla ? <TablaCancelacion v={pieza.tabla} /> : <Politica texto={pieza.politica} c={c} />)}
                    {hecho?.nota ? <p className="mt-2 text-white">{hecho.nota}</p> : hecho?.plazo && <p data-plazo className="mt-2 text-slate-200">{c.confirmBy(hecho.plazo)}</p>}
                </div>
                <Precio i={i} className="hidden sm:col-start-3 sm:row-start-1 sm:block sm:text-right" />
                {toca && pieza ? <AutorizarViaje pieza={pieza} titulo={i.title} precio={i.price} lang={lang} email={email}>{enlaces}</AutorizarViaje> : (
                    <>
                        {/* El pago del operador abre su propia página: sin prefijo de idioma. */}
                        {toca && p.href && (i.segundo
                            ? <a data-lo-quiero href={p.href} aria-label={`${LO_QUIERO[lang]}: ${i.title}`} className={boton}>{LO_QUIERO[lang]}</a>
                            : <Link data-lo-quiero href={p.href} aria-label={`${LO_QUIERO[lang]}: ${i.title}`} className={boton}>{LO_QUIERO[lang]}</Link>)}
                        {enlaces}
                    </>
                )}
            </div>
        </li>
    );
}

/** REQ-12398: lo primero a la vista y el resto a un toque, como en la ficha (REQ-060). Es HTML nativo: abre con teclado. */
function Politica({ texto, c }: { texto: string; c: CartCopy }) {
    const [primera, ...resto] = texto.split('. ');
    return (
        <div data-politica className="mt-2">
            <p className="font-semibold text-white">{c.ifCancel}</p>
            <p>{primera}</p>
            {resto.length > 0 && (
                <details>
                    <summary className={`cursor-pointer ${ENLACE}`}>{c.seeRules}</summary>
                    <ul className="mt-1 space-y-1">{resto.map((x) => <li key={x}>{x}</li>)}</ul>
                </details>
            )}
        </div>
    );
}

function Precio({ i, className }: { i: Paso['item']; className: string }) {
    return (
        <div className={className}>
            <p className="whitespace-nowrap text-xl font-semibold text-white"><MontoVisitante text={i.price} /></p>
            {i.sub && <p data-precio-proveedor className="text-[13px] text-[#a3b1cf]"><LineaVisitante text={i.sub} main={i.price} /></p> /* REQ-11458 */}
        </div>
    );
}

function Icono({ listo }: { listo: boolean }) {
    return (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            {listo ? <path d="M3 8.5l3.2 3.2L13 5" /> : <><circle cx="8" cy="8" r="6.5" /><path d="M8 4.5V8l2.3 1.6" /></>}
        </svg>
    );
}
