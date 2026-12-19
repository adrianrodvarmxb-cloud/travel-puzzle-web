'use client';

import { useMemo, useState } from 'react';
import { Eyebrow, mono } from '@/components/booking/email-ui';
import { modificarCopy, dayLabelIn } from '@/booking/lib/modificar-copy';
import type { ReservaLang } from '@/booking/lib/reserva-extras';

export interface EditOption {
    id: number;
    /** "2026-11-12 16:00" (hora local del tour). */
    date: string;
    language: string;
}

interface EditBookingFormProps {
    token: string;
    events: EditOption[];
    current: { eventId: number; adults: number; children: number };
    /** REQ-11540: idioma de la página (los textos viven en lib/modificar-copy.ts). */
    lang?: ReservaLang;
}

/** Elegir otro horario del mismo tour y las personas. Solo presenta y envía. */
export function EditBookingForm({ token, events, current, lang = 'es' }: EditBookingFormProps) {
    const t = modificarCopy(lang);
    const [eventId, setEventId] = useState(current.eventId);
    const [adults, setAdults] = useState(current.adults);
    const [children, setChildren] = useState(current.children);
    const [state, setState] = useState<'idle' | 'sending' | 'error'>('idle');
    const [message, setMessage] = useState<string | null>(null);

    const days = useMemo(() => {
        const map = new Map<string, EditOption[]>();
        for (const e of events) map.set(e.date.slice(0, 10), [...(map.get(e.date.slice(0, 10)) ?? []), e]);
        return [...map.entries()];
    }, [events]);

    const changed = eventId !== current.eventId || adults !== current.adults || children !== current.children;

    const submit = async () => {
        setState('sending');
        setMessage(null);
        const res = await fetch(`/api/reserva/${token}/modificar`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ eventId, adults, children }),
        }).catch(() => null);
        const data = res ? ((await res.json().catch(() => ({}))) as { result?: string }) : {};
        if (data.result === 'modified') {
            window.location.href = `/reserva/${token}?cambio=ok`;
            return;
        }
        setState('error');
        setMessage(t.messages[(data.result ?? '') as keyof typeof t.messages] ?? t.genericError);
    };

    return (
        <div className="space-y-7">
            <section className="px-6 pt-7">
                <Eyebrow n={1}>{t.sec1}</Eyebrow>
                <h2 className="mb-3 text-[21px] font-bold tracking-tight text-[#0A1330]">{t.h1}</h2>
                {days.length === 0 && <p className="text-sm text-gray-600">{t.noEvents}</p>}
                <div className="space-y-4">
                    {days.map(([day, list]) => (
                        <div key={day}>
                            <p className={`${mono} mb-2 text-[10px] text-gray-500 first-letter:uppercase`}>{dayLabelIn(t, day)}</p>
                            <div className="flex flex-wrap gap-2">
                                {list.map((e) => (
                                    <button
                                        key={e.id}
                                        type="button"
                                        onClick={() => setEventId(e.id)}
                                        aria-pressed={eventId === e.id}
                                        className={`rounded-[10px] border px-4 py-2.5 text-[13px] font-semibold ${eventId === e.id ? 'border-[#008DFF] bg-[#008DFF] text-white' : 'border-[#E6EBF5] bg-white text-[#0A1330] hover:bg-[#F4F7FD]'}`}
                                    >
                                        {e.date.slice(11, 16)}{e.id === current.eventId ? ` · ${t.currentTag}` : ''}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            <section className="px-6">
                <Eyebrow n={2}>{t.sec2}</Eyebrow>
                <h2 className="mb-3 text-[21px] font-bold tracking-tight text-[#0A1330]">{t.h2}</h2>
                <Counter label={t.adults} value={adults} min={1} onChange={setAdults} less={t.less} more={t.more} />
                <Counter label={t.children} value={children} min={0} onChange={setChildren} less={t.less} more={t.more} />
            </section>

            <section className="px-6">
                {message && <p role="alert" className="mb-3 rounded-xl border border-[#C12909]/30 bg-[#C12909]/5 px-4 py-3 text-sm text-[#0A1330]">{message}</p>}
                <button type="button" onClick={submit} disabled={!changed || state === 'sending'} className="block w-full rounded-xl bg-[#C12909] px-5 py-4 text-center text-base font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40">
                    {state === 'sending' ? t.saving : t.save}
                </button>
                <p className="mt-3 text-center text-[13px] text-gray-500">{t.mailNote}</p>
            </section>
        </div>
    );
}

function Counter({ label, value, min, onChange, less, more }: { label: string; value: number; min: number; onChange: (v: number) => void; less: string; more: string }) {
    return (
        <div className="flex items-center justify-between border-b border-[#E6EBF5] py-3">
            <span className="font-semibold text-[#0A1330]">{label}</span>
            <div className="flex items-center gap-3">
                <button type="button" aria-label={`${less} ${label}`} onClick={() => onChange(Math.max(min, value - 1))} className="h-9 w-9 rounded-full border border-[#E6EBF5] text-lg font-bold text-[#0A1330] hover:bg-[#F4F7FD]">−</button>
                <span className="w-6 text-center font-mono text-lg font-bold text-[#0A1330]">{value}</span>
                <button type="button" aria-label={`${more} ${label}`} onClick={() => onChange(Math.min(30, value + 1))} className="h-9 w-9 rounded-full border border-[#E6EBF5] text-lg font-bold text-[#0A1330] hover:bg-[#F4F7FD]">+</button>
            </div>
        </div>
    );
}
