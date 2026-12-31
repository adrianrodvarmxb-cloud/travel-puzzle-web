'use client';
import { PhoneField } from '@/components/forms/PhoneField';
import { useEffect, useMemo, useState } from 'react';
import { LEGAL_PATHS } from '@/legal/lib/labels';
import { buildPurchaseBody, defaultQty, optionLabel, plainPrice, unitLabel, type PublicDay } from '@/octo/lib/public-view';
import type { CityPlan } from '@/octo/lib/catalog';
import { LoginToBook, useSessionEmail } from '@/components/account/LoginToBook';
import { AceptaTerminos } from '@/components/reserva/AceptaTerminos';
import { carriesMinor, guardianText } from '@/trips/lib/guardian';
import { paxCounts } from '@/octo/lib/units';

const COPY = {
    es: {
        title: 'Compra tu boleto', option: 'Opción', date: 'Fecha', people: 'Personas', less: 'Quitar', more: 'Agregar', from: 'Desde', first: 'Nombre', last: 'Apellido',
        email: 'Correo', phone: 'Teléfono', consent: 'Acepto el', privacy: 'aviso de privacidad', pay: 'Ir al pago', paying: 'Abriendo el pago…',
        note: 'Pagas en pesos con tarjeta. Apartamos tu lugar mientras pagas y te mandamos el boleto por correo.', noDates: 'Sin fechas disponibles en los próximos días.',
    },
    en: {
        title: 'Buy your ticket', option: 'Option', date: 'Date', people: 'People', less: 'Remove', more: 'Add', from: 'From', first: 'First name', last: 'Last name',
        email: 'Email', phone: 'Phone', consent: 'I accept the', privacy: 'privacy notice', pay: 'Go to payment', paying: 'Opening payment…',
        note: 'You pay in Mexican pesos by card. We hold your spot while you pay and email your ticket.', noDates: 'No dates available in the coming days.',
    },
    pt: {
        title: 'Compre seu ingresso', option: 'Opção', date: 'Data', people: 'Pessoas', less: 'Remover', more: 'Adicionar', from: 'A partir de', first: 'Nome', last: 'Sobrenome', email: 'E-mail', phone: 'Telefone', consent: 'Aceito o', privacy: 'aviso de privacidade', pay: 'Ir para o pagamento', paying: 'Abrindo o pagamento…', note: 'Você paga em pesos mexicanos com cartão. Reservamos sua vaga enquanto você paga e enviamos o ingresso por e-mail.', noDates: 'Sem datas disponíveis nos próximos dias.',
    },
    fr: {
        title: 'Achetez votre billet', option: 'Option', date: 'Date', people: 'Personnes', less: 'Retirer', more: 'Ajouter', from: 'À partir de', first: 'Prénom', last: 'Nom', email: 'E-mail', phone: 'Téléphone', consent: 'J’accepte l’', privacy: 'avis de confidentialité', pay: 'Aller au paiement', paying: 'Ouverture du paiement…', note: 'Vous payez en pesos mexicains par carte. Nous gardons votre place pendant le paiement et vous envoyons le billet par e-mail.', noDates: 'Aucune date disponible dans les prochains jours.',
    },
    de: {
        title: 'Ticket kaufen', option: 'Option', date: 'Datum', people: 'Personen', less: 'Entfernen', more: 'Hinzufügen', from: 'Ab', first: 'Vorname', last: 'Nachname', email: 'E-Mail', phone: 'Telefon', consent: 'Ich akzeptiere den', privacy: 'Datenschutzhinweis', pay: 'Zur Zahlung', paying: 'Zahlung wird geöffnet…', note: 'Du zahlst in mexikanischen Pesos per Karte. Wir halten deinen Platz während der Zahlung und schicken das Ticket per E-Mail.', noDates: 'In den nächsten Tagen sind keine Termine verfügbar.',
    },
    it: {
        title: 'Acquista il biglietto', option: 'Opzione', date: 'Data', people: 'Persone', less: 'Rimuovi', more: 'Aggiungi', from: 'Da', first: 'Nome', last: 'Cognome', email: 'Email', phone: 'Telefono', consent: 'Accetto l’', privacy: 'informativa sulla privacy', pay: 'Vai al pagamento', paying: 'Apertura del pagamento…', note: 'Paghi in pesos messicani con carta. Teniamo il tuo posto mentre paghi e ti inviamo il biglietto via email.', noDates: 'Nessuna data disponibile nei prossimi giorni.',
    },
} as const;

const DAYS_AHEAD = 60;

/**
 * REQ-3423: compra directa de Big Bus en la ficha. Se muestra solo si la API responde (BIGBUS_OCTO_ENABLED
 * encendida y la ciudad en el plan); si no, no pinta nada y queda el formulario de solicitud de siempre.
 */
export function BigBusBuyBox({ cityRef, lang, today }: { cityRef: string; lang: string; today: string }) {
    const c = COPY[lang as keyof typeof COPY] ?? COPY.en; // REQ-11948
    const sessionEmail = useSessionEmail(); // REQ-11075
    const [city, setCity] = useState<CityPlan | null>(null);
    const [key, setKey] = useState('');
    const [days, setDays] = useState<PublicDay[]>([]);
    const [date, setDate] = useState('');
    const [qty, setQty] = useState<Record<string, number>>({});
    const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', consent: false, guardian: false });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        fetch(`/api/bigbus/opciones?ref=${encodeURIComponent(cityRef)}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((j: { city?: CityPlan | null } | null) => {
                const first = j?.city?.products[0];
                if (!j?.city || !first) return;
                setCity(j.city);
                setKey(`${first.productId}|${first.options[0]?.optionId ?? ''}`);
            })
            .catch(() => {});
    }, [cityRef]);

    const [productId, optionId] = key.split('|');
    const option = useMemo(() => city?.products.find((p) => p.productId === productId)?.options.find((o) => o.optionId === optionId) ?? null, [city, productId, optionId]);

    useEffect(() => {
        if (!option) return;
        setQty(defaultQty(option.units));
        const end = new Date(`${today}T12:00:00Z`);
        end.setUTCDate(end.getUTCDate() + DAYS_AHEAD);
        const q = new URLSearchParams({ ref: cityRef, productId, optionId, from: today, to: end.toISOString().slice(0, 10) });
        fetch(`/api/bigbus/opciones?${q}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((j: { calendar?: PublicDay[] } | null) => {
                const open = (j?.calendar ?? []).filter((d) => d.available);
                setDays(open);
                setDate(open[0]?.date ?? '');
            })
            .catch(() => setDays([]));
    }, [option, cityRef, productId, optionId, today]);

    if (!city || !option) return null;

    const total = Object.values(qty).reduce((n, v) => n + v, 0);
    // REQ-11410: con un boleto de niño o de bebé, la confirmación del padre, madre o tutor es obligatoria.
    const minor = carriesMinor(paxCounts(option, Object.entries(qty).map(([id, quantity]) => ({ id, quantity }))));
    const canPay = !busy && !!date && total > 0 && total <= 20 && form.consent && (!minor || form.guardian) && form.firstName && form.lastName && (sessionEmail ?? form.email) && form.phone.length >= 6;

    async function pay() {
        setBusy(true);
        setError('');
        try {
            const res = await fetch('/api/bigbus/compra', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(buildPurchaseBody({ ref: cityRef, productId, optionId, date, qty, ...form, email: sessionEmail ?? form.email, language: lang === 'es' ? 'es' : 'en' })),
            });
            const j = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
            if (res.ok && j.url) window.location.assign(j.url);
            else setError(j.error ?? 'Error');
        } catch {
            setError('Error');
        } finally {
            setBusy(false);
        }
    }

    const input = 'min-h-11 w-full rounded-lg border border-white/15 bg-[#0B1430] px-3 py-2 text-white';
    return (
        <section className="rounded-2xl border border-white/10 bg-[#121D45] p-5 text-sm text-[#D5DCEE]" data-compra="bigbus">
            <h2 className="mb-3 text-lg font-semibold text-white">{c.title}</h2>
            <label className="mb-3 block">
                <span className="mb-1 block text-xs uppercase tracking-wide">{c.option}</span>
                <select className={input} value={key} onChange={(e) => setKey(e.target.value)}>
                    {city.products.flatMap((p) =>
                        p.options.map((o) => (
                            <option key={`${p.productId}|${o.optionId}`} value={`${p.productId}|${o.optionId}`}>
                                {optionLabel(p.name, o.name)}
                                {o.from ? ` · ${c.from} ${plainPrice(o.from)}` : ''}
                            </option>
                        )),
                    )}
                </select>
            </label>
            <label className="mb-3 block">
                <span className="mb-1 block text-xs uppercase tracking-wide">{c.date}</span>
                {days.length ? (
                    <select className={input} value={date} onChange={(e) => setDate(e.target.value)}>
                        {days.map((d) => (
                            <option key={d.date} value={d.date}>
                                {d.date}
                                {d.from ? ` · ${plainPrice(d.from)}` : ''}
                            </option>
                        ))}
                    </select>
                ) : (
                    <p>{c.noDates}</p>
                )}
            </label>
            <fieldset className="mb-3">
                <legend className="mb-1 text-xs uppercase tracking-wide">{c.people}</legend>
                {option.units.map((u) => (
                    <div key={u.id} className="mb-2 flex items-center justify-between gap-3">
                        <span>{unitLabel(u, lang)}</span>
                        {/* UX-18 (Baymard) y UX-01: − y + de 44 px. */}
                        <span className="flex items-center gap-2">
                            {([-1, 1] as const).map((step) => (
                                <button key={step} type="button" aria-label={`${step < 0 ? c.less : c.more} ${unitLabel(u, lang)}`}
                                    onClick={() => setQty({ ...qty, [u.id]: Math.max(0, Math.min(20, (qty[u.id] ?? 0) + step)) })}
                                    className={`h-11 w-11 rounded-full border border-white/30 text-lg font-bold text-white ${step < 0 ? 'order-1' : 'order-3'}`}>
                                    {step < 0 ? '−' : '+'}
                                </button>
                            ))}
                            <output className="order-2 w-6 text-center text-lg font-bold text-white">{qty[u.id] ?? 0}</output>
                        </span>
                    </div>
                ))}
            </fieldset>
            {/* REQ-11075: sin sesión, «Entra para reservar» en lugar de los datos y el pago. */}
            <LoginToBook lang={lang}>
            <div className="mb-3 grid grid-cols-2 gap-2">
                <label><span className="mb-1 block text-xs">{c.first}</span><input className={input} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} autoComplete="given-name" /></label>
                <label><span className="mb-1 block text-xs">{c.last}</span><input className={input} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} autoComplete="family-name" /></label>
                <label className="col-span-2"><span className="mb-1 block text-xs">{c.email}</span><input className={input} type="email" value={sessionEmail ?? form.email} readOnly={!!sessionEmail} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" /></label>
                {/* Selector de lada (PO, 16-12-2026): el número llega en E.164 (vacío si no es válido). */}
                <span className="col-span-2 -mb-1 text-xs">{c.phone}</span>
                <PhoneField lang={lang} required placeholder={c.phone} fieldClassName={input} className="col-span-2" onValueChange={(phone) => setForm((f) => ({ ...f, phone }))} />
            </div>
            <label className="mb-3 flex items-start gap-2">
                <input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} className="mt-1" />
                <span>
                    {c.consent}{' '}
                    <a href={LEGAL_PATHS.privacy} className="text-[#7CC4FF] underline" target="_blank" rel="noopener">
                        {c.privacy}
                    </a>
                </span>
            </label>
            {minor && (
                <label data-confirma-tutor="" className="mb-3 flex items-start gap-2">
                    <input type="checkbox" checked={form.guardian} onChange={(e) => setForm({ ...form, guardian: e.target.checked })} className="mt-1" />
                    <span>{guardianText(lang)}</span>
                </label>
            )}{/* REQ-11410 */}
            <AceptaTerminos lang={lang} className="mb-3 text-xs text-[#C9D6F5]" />{/* REQ-11363 */}
            {error && <p className="mb-3 rounded-lg bg-red-500/15 p-2 text-red-200" role="alert">{error}</p>}
            <button type="button" disabled={!canPay} onClick={pay} className="w-full min-h-12 rounded-xl bg-[#C12909] px-4 py-3 font-semibold text-white disabled:opacity-50">
                {busy ? c.paying : c.pay}
            </button>
            <p className="mt-2 text-xs">{c.note}</p>
            </LoginToBook>
        </section>
    );
}
