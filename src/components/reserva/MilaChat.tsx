'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { partesDeRespuesta, type MilaChatCopy, type MilaMensaje } from '@/booking/lib/mila-chat';
import { MILA_TARJETA, MilaIcono, MilaTarjeta } from './MilaAcompana';

interface Mensaje { yo: boolean; t: string }
interface Platica { sesion: string; mensajes: Mensaje[] }
// REQ-11823: una plática por tour (el paso va en la consulta, no en la ruta): lo dicho de un viaje no aparece en otro (UX-45).
const llave = (clave?: string) => `tp-mila-platica:${clave ?? location.pathname}`;

/** La plática sigue entre pasos (cada paso es otra página) y se borra al cerrar la pestaña. */
function leer(clave?: string): Platica {
    try {
        const p = JSON.parse(sessionStorage.getItem(llave(clave)) ?? '') as Platica;
        if (typeof p.sesion === 'string' && Array.isArray(p.mensajes)) return p;
    } catch { /* sin plática previa o sin almacenamiento */ }
    return { sesion: crypto.randomUUID(), mensajes: [] };
}

export interface MilaChatProps { copy: MilaChatCopy; compra: Pick<MilaMensaje, 'contexto' | 'firma'>; resumen: string; whatsappHref: string }

function ConLigas({ t }: { t: string }) {
    return <>{t.split(/(https:\/\/[^\s<>"]+[^\s<>".,;:!?)])/).map((x, i) => (i % 2 ? <a key={i} href={x} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-2">{x}</a> : x))}</>;
}

// REQ-11823 (UX-48): los puntos se leen como lista.
function Respuesta({ t }: { t: string }) {
    return <>{partesDeRespuesta(t).map((x, i) => (typeof x === 'string'
        ? <span key={i} className="block"><ConLigas t={x} /></span>
        : <ul key={i} className="list-disc space-y-1 pl-5 marker:text-[#EAF54F]">{x.map((y, j) => <li key={j}><ConLigas t={y} /></li>)}</ul>))}</>;
}

/**
 * REQ-11767 · Mila contesta en una ventana dentro de la compra: hoja inferior en celular y tableta (modal) y panel lateral en
 * escritorio, donde la página se recorre para no quedar tapada (globals.css; UX-30, UX-53). Solo se abre al tocar la tarjeta; cerrar regresa el foco al mismo paso. `<dialog>` nativo.
 * REQ-11807: `boton` la abre desde un botón con contorno (el relleno es «Lo quiero», UX-02). REQ-11808: `soloSinPlatica` no la ofrece a quien ya platicó (UX-40).
 */
export function MilaChat({ copy: c, compra, resumen, whatsappHref, boton = false, soloSinPlatica = false, abrirAlMontar = false, clave }: MilaChatProps & { boton?: boolean; soloSinPlatica?: boolean; abrirAlMontar?: boolean; clave?: string }) {
    const dialogo = useRef<HTMLDialogElement>(null);
    const idDuda = useId(); // en la ficha hay dos: el panel de escritorio y el de celular
    const lista = useRef<HTMLDivElement>(null);
    const caja = useRef<HTMLInputElement>(null);
    const [platica, setPlatica] = useState<Platica | null>(null);
    const [tarda, setTarda] = useState(false);
    const [texto, setTexto] = useState('');
    const [estado, setEstado] = useState<'listo' | 'escribiendo' | 'fallo'>('listo');

    const [visible, setVisible] = useState(!soloSinPlatica);
    useEffect(() => { if (soloSinPlatica && !leer(clave).mensajes.length) setVisible(true); }, [soloSinPlatica, clave]); // solo al llegar: si platica aquí, no desaparece

    // Al contestar se ve desde la pregunta: así la respuesta se lee desde su primera línea.
    useEffect(() => {
        const l = lista.current, pregunta = estado === 'listo' ? [...(l?.querySelectorAll<HTMLElement>('[data-yo]') ?? [])].at(-1) : null;
        l?.scrollTo({ top: pregunta ? pregunta.offsetTop - l.offsetTop - 12 : l.scrollHeight });
    }, [platica, estado]);

    useEffect(() => { // UX-60: pasados 10 segundos se dice qué pasa y que puede seguir con su compra.
        if (estado !== 'escribiendo') return;
        const t = setTimeout(() => setTarda(true), 10_000);
        return () => { clearTimeout(t); setTarda(false); };
    }, [estado]);

    const guardar = (p: Platica) => {
        setPlatica(p);
        try { sessionStorage.setItem(llave(clave), JSON.stringify({ ...p, mensajes: p.mensajes.slice(-40) })); } catch { /* sin almacenamiento: solo en memoria */ }
    };
    const abrir = () => {
        const d = dialogo.current;
        if (!d) return;
        if (d.open) return caja.current?.focus(); // REQ-11823: con la ventana ya abierta, el botón lleva a escribir (UX-05)
        const guardada = leer(clave); // en celular la ficha tiene dos botones: el otro pudo seguir la plática
        if (estado !== 'escribiendo' && (!platica || guardada.mensajes.length)) setPlatica(guardada);
        if (window.matchMedia('(min-width: 1280px)').matches) return d.show();
        d.showModal();
        // UX-31: en celular, el gesto de atrás cierra la hoja y deja a la persona en el mismo paso.
        history.pushState(null, '');
        let conAtras = false;
        const atras = () => { conAtras = true; d.close(); };
        window.addEventListener('popstate', atras, { once: true });
        d.addEventListener('close', () => {
            window.removeEventListener('popstate', atras);
            if (!conAtras) history.back();
        }, { once: true });
    };
    // REQ-12512: desde el botón del sitio la ventana se monta ya abierta, porque la persona la acaba de pedir (UX-40).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { if (abrirAlMontar && !dialogo.current?.open) abrir(); }, []);
    const enviar = async (t: string) => {
        const limpio = t.trim();
        if (!limpio || !platica || estado === 'escribiendo') return;
        const conMio = { ...platica, mensajes: [...platica.mensajes, { yo: true, t: limpio }] };
        setPlatica(conMio);
        setTexto('');
        setEstado('escribiendo');
        try {
            const r = await fetch('/api/reserva/mila', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sesion: platica.sesion, messageId: crypto.randomUUID(), texto: limpio, ...compra }) });
            const j = r.ok ? ((await r.json()) as { burbujas: string[] }) : null;
            if (!j?.burbujas.length) throw new Error('sin respuesta');
            guardar({ ...conMio, mensajes: [...conMio.mensajes, ...j.burbujas.map((b) => ({ yo: false, t: b }))] });
            setEstado('listo');
        } catch {
            setPlatica(platica); // lo escrito vuelve a la caja para reintentar
            setTexto(limpio);
            setEstado('fallo');
        }
    };

    const mensajes = platica?.mensajes ?? [];
    const porPreguntar = c.asks.filter((q) => !mensajes.some((m) => m.yo && m.t === q)); // REQ-11823 (UX-49): siguen a la mano tras cada respuesta
    const burbuja = 'max-w-[86%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-[15px] leading-snug';
    if (!visible) return null;
    return (
        <>
            {abrirAlMontar ? null : boton ? (
                <div data-mila-arma>
                    <button type="button" data-ayuda="mila" aria-haspopup="dialog" onClick={abrir} className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-white/40 px-5 py-3 font-semibold text-white transition-colors hover:bg-white/10">{c.cta}</button>
                    <p className="mt-2 text-center text-sm text-white/80">{c.text}</p>
                </div>
            ) : (
                <button type="button" data-ayuda="mila" aria-haspopup="dialog" onClick={abrir} className={MILA_TARJETA}>
                    <MilaTarjeta title={c.title} text={c.text} cta={c.cta} />
                </button>
            )}
            <dialog
                ref={dialogo} data-mila-chat aria-label={`Mila · ${c.role}`}
                onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); dialogo.current?.close(); } }}
                onClick={(e) => { if (e.target === dialogo.current) dialogo.current?.close(); }}
                className="fixed inset-x-0 bottom-0 top-auto z-[60] mx-auto mb-0 mt-0 h-[88dvh] max-h-none w-full max-w-[640px] flex-col overflow-hidden rounded-t-3xl border border-[#EAF54F]/45 bg-[#0F1A40] p-0 text-white shadow-2xl backdrop:bg-[#040816]/60 open:flex xl:bottom-6 xl:left-auto xl:right-6 xl:top-24 xl:h-auto xl:w-[380px] xl:rounded-3xl"
            >
                <div className="flex items-center gap-3 border-b border-white/15 px-4 py-3">
                    <MilaIcono />
                    <p className="min-w-0 flex-1"><span className="block font-display font-bold leading-tight">Mila</span><span className="block text-sm text-white/80">{c.role}</span></p>
                    <button type="button" aria-label={c.close} onClick={() => dialogo.current?.close()} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-2xl leading-none hover:bg-white/10"><span aria-hidden="true">×</span></button>
                </div>
                {resumen && <p data-mila-resumen className="bg-white/5 px-4 py-2 text-sm text-white/85">{resumen}</p>}
                <div ref={lista} role="log" aria-live="polite" tabIndex={0} className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain px-4 py-3">
                    <p className={`${burbuja} self-start bg-[#1B2A5E]`}>{c.hello}</p>
                    {mensajes.map((m, i) => <div key={i} data-yo={m.yo || undefined} className={`${burbuja} ${m.yo ? 'self-end bg-[#1D3FB8]' : 'self-start space-y-2 bg-[#1B2A5E]'}`}>{m.yo ? m.t : <Respuesta t={m.t} />}</div>)}
                    {estado === 'escribiendo' && <p className="animate-pulse text-sm text-white/80 motion-reduce:animate-none">{tarda ? c.slow : c.typing}</p>}
                    {estado === 'fallo' && <p role="alert" className="text-sm font-semibold text-[#FFB4A3]">{c.fail}</p>}
                    {estado !== 'escribiendo' && porPreguntar.length > 0 && (
                        <div className={`flex flex-wrap gap-2 pt-1 ${mensajes.length ? '' : 'mt-auto'}`}>
                            {porPreguntar.map((q) => <button key={q} type="button" onClick={() => { lista.current?.focus(); void enviar(q); }} className="min-h-11 rounded-full border border-[#EAF54F]/70 px-3.5 text-sm font-semibold text-[#EAF54F] hover:bg-[#EAF54F]/10">{q}</button>)}
                        </div>
                    )}
                </div>
                <form onSubmit={(e) => { e.preventDefault(); void enviar(texto); }} className="border-t border-white/15 px-4 pb-3 pt-2.5">
                    <label htmlFor={idDuda} className="mb-1.5 block text-sm font-semibold">{c.placeholder}</label>
                    <div className="flex gap-2">
                        <input ref={caja} id={idDuda} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1000} autoComplete="off" enterKeyHint="send" className="min-h-12 min-w-0 flex-1 rounded-full bg-white px-4 text-base text-[#0A1330]" />
                        <button type="submit" aria-label={c.send} disabled={!texto.trim() || estado === 'escribiendo'} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#EAF54F] text-xl font-bold text-[#EAF54F] hover:bg-[#EAF54F]/10 disabled:border-white/45 disabled:text-white/45"><span aria-hidden="true">↑</span></button>
                    </div>
                    <p className="mt-2 text-center text-xs text-white/80">{c.notice} <a href="/privacidad" target="_blank" rel="noopener" className="underline underline-offset-2">{c.privacy}</a></p>
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm">
                        <button type="button" onClick={() => dialogo.current?.close()} className="min-h-11 rounded-full border border-white/60 px-4 font-semibold hover:bg-white/10 xl:hidden">{c.back}</button>
                        <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center underline underline-offset-4">{c.whatsapp}</a>
                    </div>
                </form>
            </dialog>
        </>
    );
}
