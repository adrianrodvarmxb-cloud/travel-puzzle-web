'use client';
import { useRef, useState } from 'react';
import { Stepper } from '@/components/ui/Stepper';
import type { AddToTripView } from '@/ficha/lib/panel-view';
// REQ-11396: textos y aviso sin zod; la validación de la ruta (add-request → zod) se pide al enviar, no al abrir la ficha.
import { addFormCopy, addFormFromFicha, addResultMessage, pasoAgregar, type AddLocator } from '@/cart/lib/add-form';
import { leerEleccion } from '@/trips/eleccion';
import { guardianText } from '@/trips/lib/guardian';
import { addonChoices, pickedAddons, type AddonTexts } from '@/trips/lib/addon-pick';
import { addonCopy, tripCopy } from '@/trips/lib/copy';
import { priceDisplay, type FxRates } from '@/trips/lib/money';
import { AdicionalesOpcionales } from '@/components/trips/AdicionalesOpcionales';

/** REQ-11723: lo que se elige de un viaje de agencia al agregarlo: su opción (si hay varias) y sus adicionales. */
export interface ViajeParaAgregar { options: { id: string; name: string }[]; currency: 'MXN' | 'USD' | 'EUR'; rates?: FxRates | null; lang: string; addons?: { extras: unknown; texts: AddonTexts[] } }

/**
 * REQ-11163 (ola 10) · «Agregar a mi viaje» conectado al carrito en servidor. Como en los referentes (GetYourGuide,
 * Viator), al tocarlo pide fecha y personas y luego agrega; el precio lo pone el servidor. La lógica (cuerpo de la
 * petición y aviso) vive en `src/cart/lib/add-request.ts`; aquí solo el estado del formulario y el `fetch`. Solo se
 * monta cuando `panel.addToTrip` existe, es decir, con CART_ADD_ENABLED encendida. Sin reloj ni `Intl` al pintar (INC-001).
 */
export function AddToTripForm({ view, locator, viaje }: { view: AddToTripView | null; locator: AddLocator; viaje?: ViajeParaAgregar }) {
    const [open, setOpen] = useState(false);
    const [form, setForm] = useState({ date: '', adults: '2', children: '0', guardian: false });
    const [optionId, setOptionId] = useState(viaje?.options[0]?.id ?? '');
    const [addonIds, setAddonIds] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
    const volver = useRef(false); // REQ-12359: al cancelar, el foco regresa al botón.
    if (!view) return null;
    const c = addFormCopy(locator.lang);
    // REQ-11723: solo los adicionales de la fecha elegida; el total lo pone el servidor.
    const { choices, notices } = addonChoices(viaje?.addons?.extras, { texts: viaje?.addons?.texts, date: form.date || null });
    const picked = pickedAddons(choices, addonIds);
    const money = (n: number) => (viaje ? priceDisplay(n, viaje.currency, viaje.rates ?? null, viaje.lang)?.main ?? '' : '');

    /** REQ-11728: lo elegido en la ficha (boleto, fecha, personas y adicionales), en la forma del formulario. */
    function deFicha(e: NonNullable<ReturnType<typeof leerEleccion>>) {
        const f = addFormFromFicha(e, viaje?.options.map((o) => o.id) ?? []);
        const elegidos = pickedAddons(addonChoices(viaje?.addons?.extras, { texts: viaje?.addons?.texts, date: f.date || null }).choices, f.addonIds);
        return { date: f.date, adults: f.adults, children: f.children, optionId: f.optionId ?? optionId, addonIds: elegidos.map((a) => a.id) };
    }

    // REQ-12363: con el formulario de la ficha arriba no se vuelve a pedir fecha ni personas.
    function abrir() {
        const e = leerEleccion();
        const paso = pasoAgregar(e);
        setMsg(null);
        if (!e) return setOpen(true);
        if (paso === 'falta-fecha') {
            setMsg({ ok: false, text: c.pickAbove });
            const fecha = document.querySelector<HTMLInputElement>('#solicitar input[type="date"]');
            fecha?.focus();
            fecha?.reportValidity(); // el aviso sale junto al campo (UX-26)
            return;
        }
        if (paso === 'tutor') { setForm({ ...form, guardian: false }); return setOpen(true); }
        void submit(deFicha(e));
    }

    async function submit(datos: { date: string; adults: string; children: string; guardian?: boolean; optionId: string; addonIds: string[] }) {
        setBusy(true); // REQ-12363: el botón cambia al momento y no se agrega dos veces
        let addRequestBody: typeof import('@/cart/lib/add-request').addRequestBody;
        try {
            ({ addRequestBody } = await import('@/cart/lib/add-request')); // REQ-11396
        } catch {
            setBusy(false);
            setMsg(addResultMessage(0, null, locator.lang));
            return;
        }
        const { optionId: boleto, ...resto } = datos;
        const req = addRequestBody(locator, view!.ref, { ...resto, ...(viaje && viaje.options.length > 1 ? { optionId: boleto } : {}) });
        if (!req.ok) { setBusy(false); setMsg({ ok: false, text: req.error }); return; }
        setMsg(null);
        try {
            const res = await fetch('/api/arma-tu-viaje/carrito', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(req.body), credentials: 'same-origin' });
            const body = res.status === 404 && res.headers.get('content-length') === '0' ? null : await res.json().catch(() => null);
            setMsg(addResultMessage(res.status, body, locator.lang));
        } catch {
            setMsg(addResultMessage(0, null, locator.lang));
        } finally {
            setBusy(false);
        }
    }

    const eleccion = open ? leerEleccion() : null; // REQ-12363: abierto con lo de la ficha, solo falta el tutor
    const field = 'mt-1 w-full rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-white';
    return (
        <div data-agregar={view.quote ? 'por-cotizar' : 'con-precio'} data-carrito="servidor">
            {!open ? (
                <button type="button" data-ref={view.ref} onClick={abrir} disabled={busy} ref={(b) => { if (b && volver.current) { volver.current = false; b.focus(); } }} className="inline-flex w-full items-center justify-center rounded-xl border border-[#008DFF] px-5 py-3 font-semibold text-white hover:bg-[#008DFF]/20">
                    {busy ? c.sending : view.label}
                </button>
            ) : (
                <form className="space-y-3 rounded-xl border border-white/15 p-3" onSubmit={(e) => {
                    e.preventDefault();
                    const ficha = leerEleccion(); // lo último que dice el formulario de arriba
                    void submit(ficha ? { ...deFicha(ficha), guardian: form.guardian } : { ...form, optionId, addonIds: picked.map((a) => a.id) });
                }}>
                    {!eleccion && (<>
                    <label className="block text-sm text-white/80">{c.date}
                        <input type="date" required autoFocus /* REQ-12359 */ value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={field} />
                    </label>
                    <div className="flex flex-wrap justify-between gap-3">
                        <div className="text-sm text-white/80">{c.adults}
                            <Stepper className="mt-1" label={c.adults} min={1} max={20} value={form.adults} onChange={(e) => setForm({ ...form, adults: e.target.value })} />
                        </div>
                        <div className="text-sm text-white/80">{c.children}
                            <Stepper className="mt-1" label={c.children} min={0} max={20} value={form.children} onChange={(e) => setForm({ ...form, children: e.target.value })} />
                        </div>
                    </div>
                    {viaje && viaje.options.length > 1 && (
                        <label className="block text-sm text-white/80">{tripCopy(viaje.lang).option}
                            <select value={optionId} onChange={(e) => setOptionId(e.target.value)} className={`${field} bg-[#121D45]`}>{viaje.options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
                        </label>
                    )}
                    {viaje && choices.length + notices.length > 0 && (
                        <fieldset data-adicionales-carrito className="space-y-2 rounded-xl border border-white/10 p-3">
                            <legend className="px-1 text-xs font-semibold text-[#C9D6F5]">{addonCopy(viaje.lang).title}</legend>
                            <AdicionalesOpcionales choices={choices} picked={addonIds} onToggle={(id) => setAddonIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))} money={money} lang={viaje.lang} />
                            {picked.some((a) => a.price === null || a.from) && <p role="status" className="text-xs text-[#EAF54F]">{addonCopy(viaje.lang).toQuote}</p>}
                            {notices.length > 0 && <p data-puede-aplicar className="text-xs text-[#C9D6F5]">{addonCopy(viaje.lang).mayApply}: {notices.map((n) => `${n.name}${n.condition ? ` (${n.condition})` : ''}`).join('; ')}</p>}
                        </fieldset>
                    )}
                    </>)}
                    {/* REQ-11410: con menores, la confirmación del padre, madre o tutor (obligatoria). */}
                    {(eleccion ? eleccion.children : Number(form.children)) > 0 && (
                        <label data-confirma-tutor="" className="flex items-start gap-2 text-sm text-white/80">
                            <input type="checkbox" required checked={form.guardian} onChange={(e) => setForm({ ...form, guardian: e.target.checked })} className="mt-1" />
                            <span>{guardianText(locator.lang)}</span>
                        </label>
                    )}
                    <div className="flex gap-2">
                        <button type="submit" disabled={busy} className="flex-1 rounded-xl bg-tp-cta px-4 py-2 font-semibold text-white disabled:opacity-60">{busy ? c.sending : c.confirm}</button>
                        <button type="button" onClick={() => { volver.current = true; setOpen(false); setMsg(null); }} className="rounded-xl border border-white/20 px-4 py-2 text-white/80">{c.cancel}</button>
                    </div>
                </form>
            )}
            {msg && (
                <p role="status" className={`mt-2 text-center text-sm ${msg.ok ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {msg.text}{msg.ok && <> <a href={c.href} className="underline">{c.view}</a></>}
                </p>
            )}
            {view.note && <p className="mt-1 text-center text-xs text-white/60">{view.note}</p>}
        </div>
    );
}
