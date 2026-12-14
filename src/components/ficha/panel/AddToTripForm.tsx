'use client';
import { useState } from 'react';
import type { AddToTripView } from '@/ficha/lib/panel-view';
// REQ-11396: textos y aviso sin zod; la validación de la ruta (add-request → zod) se pide al enviar, no al abrir la ficha.
import { addFormCopy, addResultMessage, type AddLocator } from '@/cart/lib/add-form';
import { guardianText } from '@/trips/lib/guardian';

/**
 * REQ-11163 (ola 10) · «Agregar a mi viaje» conectado al carrito en servidor. Como en los referentes (GetYourGuide,
 * Viator), al tocarlo pide fecha y personas y luego agrega; el precio lo pone el servidor. La lógica (cuerpo de la
 * petición y aviso) vive en `src/cart/lib/add-request.ts`; aquí solo el estado del formulario y el `fetch`. Solo se
 * monta cuando `panel.addToTrip` existe, es decir, con CART_ADD_ENABLED encendida. Sin reloj ni `Intl` al pintar (INC-001).
 */
export function AddToTripForm({ view, locator }: { view: AddToTripView | null; locator: AddLocator }) {
    const [open, setOpen] = useState(false);
    const [form, setForm] = useState({ date: '', adults: '2', children: '0', guardian: false });
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
    if (!view) return null;
    const c = addFormCopy(locator.lang);

    async function submit() {
        let addRequestBody: typeof import('@/cart/lib/add-request').addRequestBody;
        try {
            ({ addRequestBody } = await import('@/cart/lib/add-request')); // REQ-11396
        } catch {
            setMsg(addResultMessage(0, null, locator.lang));
            return;
        }
        const req = addRequestBody(locator, view!.ref, form);
        if (!req.ok) { setMsg({ ok: false, text: req.error }); return; }
        setBusy(true);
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

    const field = 'mt-1 w-full rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-white';
    return (
        <div data-agregar={view.quote ? 'por-cotizar' : 'con-precio'} data-carrito="servidor">
            {!open ? (
                <button type="button" data-ref={view.ref} onClick={() => setOpen(true)} className="inline-flex w-full items-center justify-center rounded-xl border border-[#008DFF] px-5 py-3 font-semibold text-white hover:bg-[#008DFF]/20">
                    {view.label}
                </button>
            ) : (
                <form className="space-y-3 rounded-xl border border-white/15 p-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
                    <label className="block text-sm text-white/80">{c.date}
                        <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={field} />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                        <label className="block text-sm text-white/80">{c.adults}
                            <input type="number" min={1} max={20} inputMode="numeric" value={form.adults} onChange={(e) => setForm({ ...form, adults: e.target.value })} className={field} />
                        </label>
                        <label className="block text-sm text-white/80">{c.children}
                            <input type="number" min={0} max={20} inputMode="numeric" value={form.children} onChange={(e) => setForm({ ...form, children: e.target.value })} className={field} />
                        </label>
                    </div>
                    {/* REQ-11410: con menores, la confirmación del padre, madre o tutor (obligatoria). */}
                    {Number(form.children) > 0 && (
                        <label data-confirma-tutor="" className="flex items-start gap-2 text-sm text-white/80">
                            <input type="checkbox" required checked={form.guardian} onChange={(e) => setForm({ ...form, guardian: e.target.checked })} className="mt-1" />
                            <span>{guardianText(locator.lang)}</span>
                        </label>
                    )}
                    <div className="flex gap-2">
                        <button type="submit" disabled={busy} className="flex-1 rounded-xl bg-[#008DFF] px-4 py-2 font-semibold text-white disabled:opacity-60">{busy ? c.sending : c.confirm}</button>
                        <button type="button" onClick={() => { setOpen(false); setMsg(null); }} className="rounded-xl border border-white/20 px-4 py-2 text-white/80">{c.cancel}</button>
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
