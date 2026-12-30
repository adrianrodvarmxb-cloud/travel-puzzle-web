'use client';
import { PolicyLink } from './PolicyLink';
import { PhoneField } from '@/components/forms/PhoneField';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { addonCopy, tripCopy } from '@/trips/lib/copy';
import { AdicionalesOpcionales } from './AdicionalesOpcionales';
import { addonChoices, addonsTotal, pickedAddons, type AddonTexts } from '@/trips/lib/addon-pick';
import { datedExtrasOn } from '@/trips/lib/special-days';
import { daySupplement } from '@/trips/lib/day-price';
import { availableTimes, estimateFor } from '@/trips/lib/request';
import type { DayAvailability } from '@/trips/lib/day-price';
import { estimadoFormulario, priceDisplay, type FxRates } from '@/trips/lib/money';
import { LEGAL_PATHS } from '@/legal/lib/labels';
import { carriesMinor, guardianText } from '@/trips/lib/guardian';
import { ConfirmaTutor } from '@/components/reserva/ConfirmaTutor';
import { guardarEleccion } from '@/trips/eleccion';
import { credencialesView } from '@/legal/lib/credenciales-vista'; // REQ-11308: sin el texto de /terminos
import type { TripOption } from '@/trips/lib/pricing';
import { LoginToBook, useSessionEmail } from '@/components/account/LoginToBook';

interface Props {
    tripId: string;
    custom: boolean;
    currency: 'MXN' | 'USD' | 'EUR';
    options: TripOption[];
    availability: DayAvailability & { slots: { time: string; capacity: number | null }[] };
    minNoticeHours: number;
    hotelPickup: boolean;
    lang: string;
    returnPath: string;
    /** REQ-040: resumen de la política de cancelación que el cliente acepta al enviar. */
    policy?: string;
    /** REQ-060: detalle de la política (se abre en ventana desde la casilla). */
    policyItems?: string[];
    policyTitle?: string;
    closeLabel?: string;
    /** REQ-059: título y nota del formulario para viajes con precio. */
    bookTitle?: string;
    bookNote?: string;
    /** REQ-150: fecha y personas que manda el agente de WhatsApp en la liga (?fecha=&adultos=&ninos=). Opcional. */
    prellenado?: { fecha?: string; adultos?: number; ninos?: number; /** REQ-12398 */ opcion?: string };
    /** REQ-11147: fecha elegida en el calendario de la ficha; al cambiar, llena el campo «Fecha». Opcional. */
    fechaElegida?: string | null;
    /** REQ-11147: avisa cuando la persona cambia la fecha en el campo, para marcarla en el calendario. Opcional. */
    onFechaCambia?: (fecha: string) => void;
    /** REQ-11223: adicionales del proveedor (precio público) y sus textos traducidos; solo llegan con FICHA_ADDONS_ENABLED ("panel"/"panel-preview"). */
    addons?: { extras: unknown; texts: AddonTexts[]; durationDays?: number | null };
    /** REQ-11374: tipo de cambio de la ficha: el estimado y los adicionales en pesos finales con el colchón (como la ficha y Stripe). */
    rates?: FxRates | null;
    /** REQ-11374: con la retención encendida no se promete «tu asesor confirma precio» (la nota de la retención va arriba). */
    cardHold?: boolean;
    /** REQ-11962: el precio es del grupo entero, no por persona. */
    porGrupo?: boolean;
}

const field = 'w-full rounded-xl border border-white/15 bg-[#0A1330] px-3.5 py-2.5 text-sm text-white placeholder:text-[#5F73AD] focus:border-[#008DFF] focus:outline-none';
const label = 'mb-1 block text-xs font-semibold text-[#C9D6F5]';

/** Formulario de la ficha (documento 2024): reserva (fecha + horario + opción) o personalizado. */
export function TripRequestForm(p: Props) {
    const c = tripCopy(p.lang);
    const sessionEmail = useSessionEmail(); // REQ-11075
    const router = useRouter();
    const [date, setDate] = useState(p.custom ? '' : p.prellenado?.fecha ?? '');
    const [time, setTime] = useState('');
    // REQ-11147: un clic en el calendario llena la fecha (y borra el horario elegido para otra fecha).
    useEffect(() => { if (p.fechaElegida && !p.custom) { setDate(p.fechaElegida); setTime(''); } }, [p.fechaElegida, p.custom]);
    const [optionId, setOptionId] = useState((p.options.find((o) => o.id === p.prellenado?.opcion) ?? p.options[0])?.id ?? '');
    const [pax, setPax] = useState({ adults: p.prellenado?.adultos ?? 2, children: p.prellenado?.ninos ?? 0, infants: 0 });
    const [ages, setAges] = useState<number[]>(() => Array.from({ length: p.prellenado?.ninos ?? 0 }, () => 7));
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // REQ-11382: de regreso de Stripe sin tarjeta (cancel_url ?tarjeta=falta), el aviso arriba del formulario (tras montar: render determinista).
    const [faltaTarjeta, setFaltaTarjeta] = useState(false);
    useEffect(() => { setFaltaTarjeta(new URLSearchParams(window.location.search).get('tarjeta') === 'falta'); }, []);
    // REQ-11374: en pesos finales (misma regla que la ficha: src/trips/lib/money.ts); sin tipo de cambio, la moneda original con su nota.
    const money = (n: number) => priceDisplay(n, p.currency, p.rates ?? null, p.lang)?.main ?? '';

    const now = useMemo(() => new Date(), []);
    const times = date ? availableTimes(date, p.availability, p.minNoticeHours, now) : [];
    const option = p.options.find((o) => o.id === optionId) ?? null;
    const base = !p.custom && date ? estimateFor(option, pax, date, p.availability, p.porGrupo) : null; // REQ-3454
    // REQ-11223 / REQ-11224: adicionales elegibles para la fecha; los elegidos con precio suman al estimado.
    const [addonIds, setAddonIds] = useState<string[]>([]);
    const ac = addonCopy(p.lang);
    const offer = useMemo(() => (p.addons && !p.custom ? addonChoices(p.addons.extras, { texts: p.addons.texts, date: date || null }) : { choices: [], notices: [] }), [p.addons, p.custom, date]);
    const picked = pickedAddons(offer.choices, addonIds);
    // REQ-11228: lo especial de la fecha elegida (el recargo ya va en el precio; los obligatorios con fecha, a la vista).
    const recargo = p.addons && date && option ? daySupplement(date, p.availability, option.id) : 0;
    const enTuFecha = p.addons && date ? datedExtrasOn(date, p.addons.extras, p.addons.durationDays).filter((x) => x.required).map((x) => x.name) : [];
    const est = base !== null ? base + addonsTotal(picked, pax) : null;
    // REQ-11728: «Agregar a mi viaje» parte de lo elegido aquí; al salir de la ficha se olvida.
    useEffect(() => {
        if (p.custom) return;
        guardarEleccion({ date, optionId, adults: pax.adults, children: pax.children + pax.infants, addonIds }); // el carrito solo pregunta «Menores»: un bebé cuenta
        return () => guardarEleccion(null);
    }, [p.custom, date, optionId, pax, addonIds]);
    const toggleAddon = (id: string) => setAddonIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
    const setChildren = (n: number) => { setPax({ ...pax, children: n }); setAges((a) => Array.from({ length: n }, (_, i) => a[i] ?? 7)); };

    async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError(null);
        const f = new FormData(e.currentTarget);
        const common = {
            tripId: p.tripId, firstName: f.get('firstName'), lastName: f.get('lastName'), email: f.get('email'), phone: f.get('phone'),
            adults: pax.adults, children: pax.children, infants: pax.infants, childAges: ages, hotel: f.get('hotel') ?? '', comments: f.get('comments') ?? '',
            consent: f.get('consent') === 'on', guardian: f.get('tutor') === 'on' /* REQ-11410 */, language: p.lang, website: f.get('website') ?? '', volver: p.returnPath, // REQ-11382
        };
        const body = p.custom
            ? { kind: 'personalizado', startDate: f.get('startDate'), endDate: f.get('endDate'), serviceType: f.get('serviceType'), ...common }
            : { kind: 'reserva', date, time, optionId, addonIds: picked.map((a) => a.id), ...common };
        setBusy(true);
        const res = await fetch('/api/viajes/solicitud', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const json = await res.json().catch(() => ({}));
        setBusy(false);
        if (!res.ok) return setError(json.error ?? 'No se pudo enviar');
        // REQ-3482: con la retención encendida el servidor devuelve el checkout de Stripe (solo https://checkout.stripe.com).
        if (typeof json.checkoutUrl === 'string' && json.checkoutUrl.startsWith('https://checkout.stripe.com/')) { window.location.assign(json.checkoutUrl); return; }
        // REQ-11227: con adicionales encendidos, la página de gracias ofrece «Arma tu viaje» con el viaje, la fecha y las personas.
        const arma = p.addons && !p.custom && date ? `&viaje=${encodeURIComponent(p.tripId)}&fecha=${date}&adultos=${pax.adults}&ninos=${pax.children}` : '';
        router.push(`/viajes/gracias?folio=${encodeURIComponent(json.ref)}&volver=${encodeURIComponent(p.returnPath)}${arma}`);
    }

    const counter = (key: 'adults' | 'children' | 'infants', min: number) => (
        // REQ-10641: el contador va dentro de su <label> para que el lector de pantalla lo anuncie (mismo aspecto).
        <label className="block">
            <span className={label}>{c[key]}</span>
            <input type="number" min={min} max={99} value={pax[key]} className={field}
                onChange={(e) => { const n = Math.max(min, Number(e.target.value) || 0); if (key === 'children') setChildren(n); else setPax({ ...pax, [key]: n }); }} />
        </label>
    );

    return (
        <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-white/10 bg-[#121D45] p-5" id="solicitar">
            <h2 className="font-display text-xl font-semibold text-white">{p.custom ? c.formTitleCustom : p.bookTitle ?? c.formTitle}</h2>
            {!p.custom && p.bookNote && <p className="mt-1 text-sm font-semibold text-[#7EE2A8]">{p.bookNote}</p>}
            {faltaTarjeta && <p role="alert" data-falta-tarjeta className="rounded-xl border border-[#FF8A73]/50 bg-[#FF8A73]/10 p-3 text-sm text-[#FFD2C8]">{c.cardMissing}</p>}
            {p.custom ? (
                <div className="grid grid-cols-2 gap-2">
                    <label><span className={label}>{c.start}</span><input name="startDate" type="date" required className={field} defaultValue={p.prellenado?.fecha} /></label>
                    <label><span className={label}>{c.end}</span><input name="endDate" type="date" required className={field} /></label>
                    <label className="col-span-2"><span className={label}>{c.serviceType}</span>
                        <select name="serviceType" className={field}><option value="group">{c.group}</option><option value="private">{c.private}</option></select></label>
                </div>
            ) : (
                <>
                    <label className="block"><span className={label}>{c.date}</span>
                        <input type="date" required value={date} min={now.toISOString().slice(0, 10)} onChange={(e) => { setDate(e.target.value); setTime(''); p.onFechaCambia?.(e.target.value); }} className={field} /></label>
                    {date && p.availability.slots.length > 0 && (
                        times.length ? (
                            <div><span className={label}>{c.time}</span>
                                <div className="flex flex-wrap gap-2">{times.map((t) => (
                                    <button key={t} type="button" aria-pressed={time === t} onClick={() => setTime(t)} className={`rounded-full border px-3 py-1 text-sm ${time === t ? 'border-[#EAF54F] bg-[#EAF54F] text-[#0A1330]' : 'border-white/20 text-white'}`}>{t}</button>
                                ))}</div></div>
                        ) : <p className="text-xs text-[#FF8A73]">{c.noTimes}</p>
                    )}
                    {p.options.length > 1 && (
                        <label className="block"><span className={label}>{c.option}</span>
                            <select value={optionId} onChange={(e) => setOptionId(e.target.value)} className={field}>{p.options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
                    )}
                </>
            )}
            {(offer.choices.length > 0 || offer.notices.length > 0 || recargo > 0) && (
                // REQ-11223: los opcionales se marcan (como GetYourGuide y Viator); los obligatorios con condición, como aviso.
                <fieldset data-adicionales-panel className="space-y-2 rounded-xl border border-white/10 p-3">
                    <legend className="px-1 text-xs font-semibold text-[#C9D6F5]">{ac.title}</legend>
                    <AdicionalesOpcionales choices={offer.choices} picked={addonIds} onToggle={toggleAddon} money={money} lang={p.lang} />
                    {recargo > 0 && <p data-recargo-fecha className="text-xs text-[#EAF54F]">{ac.surchargeIncluded}: {money(recargo)} {p.porGrupo ? ac.perGroup : ac.perPerson}</p>}
                    {enTuFecha.length > 0 && <p data-aplica-fecha className="text-xs text-[#EAF54F]">{ac.onYourDate}: {enTuFecha.join('; ')}</p>}
                    {offer.notices.some((n) => !enTuFecha.includes(n.name)) && (
                        <p className="text-xs text-[#C9D6F5]">{ac.mayApply}: {offer.notices.filter((n) => !enTuFecha.includes(n.name)).map((n) => (n.condition ? `${n.name} (${n.condition})` : n.name)).join('; ')}</p>
                    )}
                </fieldset>
            )}
            <div className="grid grid-cols-3 gap-2">{counter('adults', 1)}{counter('children', 0)}{counter('infants', 0)}</div>
            {ages.length > 0 && (
                <div className="grid grid-cols-3 gap-2">{ages.map((a, i) => (
                    <label key={i}><span className={label}>{c.childAge(i + 1)}</span><input type="number" min={0} max={17} value={a} onChange={(e) => setAges(ages.map((x, j) => (j === i ? Number(e.target.value) : x)))} className={field} /></label>
                ))}</div>
            )}
            {/* REQ-11075: sin sesión, «Entra para reservar» en lugar de los datos y el envío. */}
            <LoginToBook lang={p.lang}>
            <div className="grid grid-cols-2 gap-2">
                <input name="firstName" required placeholder={c.firstName} className={field} autoComplete="given-name" />
                <input name="lastName" required placeholder={c.lastName} className={field} autoComplete="family-name" />
            </div>
            <input name="email" type="email" required placeholder={c.email} className={field} autoComplete="email" defaultValue={sessionEmail ?? undefined} readOnly={!!sessionEmail} key={sessionEmail ?? "sin-sesion"} />
            {/* Selector de lada (PO, 16-12-2026): el campo oculto «phone» lleva el número en E.164. */}
            <PhoneField name="phone" lang={p.lang} required placeholder={c.phone} fieldClassName={field} />
            {p.hotelPickup && <input name="hotel" placeholder={c.hotelName} className={field} />}
            <textarea name="comments" rows={2} placeholder={c.comments} className={field} />
            <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
            {carriesMinor(pax) && <ConfirmaTutor text={guardianText(p.lang)} className="text-xs text-[#C9D6F5]" />}{/* REQ-11410 */}
            <label className="flex items-start gap-2 text-xs text-[#C9D6F5]">
                <input name="consent" type="checkbox" required className="mt-0.5" />
                <span>{c.consentA} <a href={LEGAL_PATHS.terms} target="_blank" className="underline">{c.terms}</a>{p.policyItems?.length ? <>, <PolicyLink label={c.policyAccept} title={p.policyTitle ?? c.policyAccept} items={p.policyItems} closeLabel={p.closeLabel ?? "OK"} /></> : p.policy ? <>, <a href="#cancelacion" className="underline">{c.policyAccept}</a> ({p.policy})</> : null} {c.consentB} <a href={LEGAL_PATHS.privacy} target="_blank" className="underline">{c.privacy}</a>.</span>
            </label>
            {/* REQ-11242 / REQ-11243 (dictamen punto 13): el contrato de adhesión y el RNT, a la vista en el flujo de compra de circuitos. */}
            <CredencialesSolicitud lang={p.lang} />
            {est !== null && (() => {
                // REQ-11374: pesos finales (con el 3 % incluido) y su nota; «Tu asesor confirma precio» solo sin retención.
                const v = estimadoFormulario(est, p.currency, p.rates ?? null, p.lang, { cardHold: !!p.cardHold, asesorNote: c.estimateNote });
                return <p data-estimado className="text-sm text-[#D5DCEE]">{picked.some((a) => a.price !== null) ? ac.total : c.estimate}: <strong className="text-white">{v.main}</strong>{v.note && <span className="block text-xs text-[#7F8DB0]">{v.note}</span>}</p>;
            })()}
            {error && <p className="text-sm text-[#FF8A73]">{error}</p>}
            <button type="submit" disabled={busy || (!p.custom && (!date || (p.availability.slots.length > 0 && !time)))} className="w-full rounded-full bg-tp-cta px-5 py-3 text-sm font-bold text-white disabled:opacity-40">{busy ? c.sending : c.send}</button>
            </LoginToBook>
        </form>
    );
}

/** REQ-11242: «RNT … · Contrato de adhesión Profeco No. … (PDF)», informativo; no dice que el contrato cubra este viaje (REQ-10991). */
function CredencialesSolicitud({ lang }: { lang: string }) {
    const v = credencialesView(lang);
    if (!v.rnt && !v.pdf) return null;
    return (
        <p data-credenciales="solicitud" className="text-xs text-[#C9D6F5]">
            {v.rnt}
            {v.rnt && v.contrato && ' · '}
            {v.contrato && v.pdf && <a href={v.pdf.href} target="_blank" rel="noopener" className="underline">{v.contrato.label} (PDF)</a>}
        </p>
    );
}
