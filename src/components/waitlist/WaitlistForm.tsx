'use client';

import { cabecerasTurnstile } from '@/ops/lib/turnstile-client';
import { useState } from 'react';
import { Input } from '@/components/ui/Input';
import { PhoneField } from '@/components/forms/PhoneField';
import { Eyebrow } from '@/components/booking/email-ui';
import { PrivacyFormNotice } from '@/components/legal/PrivacyFormNotice';
import { waitlistCopy, waitlistMessage, type WaitlistUiState } from '@/waitlist/lib/messages';
import { useLanguage } from '@/lib/language-context';
import { idiomaCompra } from '@/i18n/lib/locales';

export interface WaitlistFormProps {
    eventId: string;
    /** Tour.id del catálogo (para el título del aviso); puede faltar. */
    tourId?: string | null;
    date: string;
    time: string;
    eventLanguage: string;
    /** Personas que ya había elegido. */
    adults: number;
    /** Solo con «lista-espera-whatsapp»: ofrece también el aviso por WhatsApp. */
    whatsapp: boolean;
}

/**
 * REQ-11408 (REQ-11165, PR 3 de 4): «Avísame si se libera». Sale en lugar del formulario de reserva cuando el evento
 * de FREETOUR está lleno y la lista de espera está encendida. Solo manda los datos; los textos viven en lib/messages.
 */
export function WaitlistForm({ eventId, tourId, date, time, eventLanguage, adults, whatsapp }: WaitlistFormProps) {
    const [nombre, setNombre] = useState('');
    const [email, setEmail] = useState('');
    const [personas, setPersonas] = useState(Math.min(Math.max(adults, 1), 20));
    const [conWhatsapp, setConWhatsapp] = useState(false);
    const [telefono, setTelefono] = useState('');
    const [sitio, setSitio] = useState('');
    const [sending, setSending] = useState(false);
    const [state, setState] = useState<WaitlistUiState | null>(null);
    const { language } = useLanguage();
    const c = waitlistCopy(language); // REQ-12298

    async function submit(e: React.FormEvent) {
        e.preventDefault();
        setSending(true);
        const pideWa = whatsapp && conWhatsapp;
        try {
            const res = await fetch('/api/lista-espera', {
                method: 'POST',
                headers: { 'content-type': 'application/json', ...(await cabecerasTurnstile()) },
                // REQ-11673: el aviso sale en el idioma del sitio en que se anotó.
                body: JSON.stringify({
                    proveedor: 'freetour', producto: eventId, tour: tourId || null, fecha: date, hora: time || null, lenguaTour: eventLanguage,
                    idioma: idiomaCompra(language), adultos: personas, menores: 0, nombre, email, aceptaWhatsapp: pideWa, whatsapp: pideWa ? telefono : null, sitio,
                }),
            });
            setState(waitlistMessage(res.status, await res.json().catch(() => null), pideWa, language));
        } catch {
            setState(waitlistMessage(0, null, pideWa, language));
        } finally {
            setSending(false);
        }
    }

    const done = state && state.tone !== 'error';
    return (
        <form onSubmit={submit} className="space-y-6 pt-7" data-testid="lista-espera">
            <section className="px-6">
                <Eyebrow n={1}>{c.eyebrow}</Eyebrow>
                <h2 className="mb-2 text-[21px] font-bold tracking-tight text-[#0A1330]">{c.full}</h2>
                <p className="text-sm text-gray-600">{c.intro}</p>
            </section>

            {state && (
                <p role={state.tone === 'error' ? 'alert' : 'status'} className={`mx-6 rounded-xl border px-4 py-3 text-sm text-[#0A1330] ${state.tone === 'error' ? 'border-[#C12909]/30 bg-[#C12909]/5' : 'border-[#008DFF]/30 bg-[#008DFF]/5'}`}>
                    {state.text}
                </p>
            )}

            {!done && (
                <>
                    <section className="px-6">
                        <Eyebrow n={2}>{c.data}</Eyebrow>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Input type="text" label={c.name} value={nombre} onChange={(e) => setNombre(e.target.value)} required minLength={2} maxLength={80} autoComplete="name" />
                            <Input type="email" label={c.email} value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={120} autoComplete="email" />
                            <label className="block text-sm font-medium text-[#0A1330]">
                                {c.people}
                                <select value={personas} onChange={(e) => setPersonas(Number(e.target.value))} className="field-wrapper-style mt-2 w-full">
                                    {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
                                </select>
                            </label>
                        </div>
                        {whatsapp && (
                            <div className="mt-4 space-y-3">
                                <label className="flex items-start gap-3 text-sm text-[#0A1330]">
                                    <input type="checkbox" checked={conWhatsapp} onChange={(e) => setConWhatsapp(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0" />
                                    <span>{c.wa}</span>
                                </label>
                                {/* Selector de lada (PO, 16-12-2026): el número llega en E.164 (vacío si no es válido). */}
                                {conWhatsapp && <PhoneField lang={language} label="WhatsApp" labelClassName="mb-(--tp-space-2) block text-sm font-medium text-(--tp-text-primary)" fieldClassName="field-wrapper-style w-full" required defaultValue={telefono || undefined} onValueChange={setTelefono} />}
                            </div>
                        )}
                        {/* Honeypot: invisible para personas. */}
                        <input type="text" name="sitio" value={sitio} onChange={(e) => setSitio(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
                    </section>
                    <section className="px-6">
                        <PrivacyFormNotice lang={language} />
                        <button type="submit" disabled={sending} className="mt-4 block w-full rounded-xl bg-[#C12909] px-5 py-4 text-center text-base font-bold text-white hover:opacity-90 disabled:opacity-60">
                            {sending ? c.sending : c.submit}
                        </button>
                    </section>
                </>
            )}
        </form>
    );
}
