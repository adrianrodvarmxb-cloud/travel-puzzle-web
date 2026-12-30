'use client';

import { useState } from 'react';
import { ASISTENCIA_COPY, MOTIVOS } from '@/booking/lib/asistencia';
import type { ReservaLang } from '@/booking/lib/reserva-extras';

/** REQ-12446: «¿Fuiste a tu tour?». No se guarda nada al abrir el enlace, solo al tocar. */
export function Asistencia({ token, lang, wa }: { token: string; lang: ReservaLang; wa: string | null }) {
    const t = ASISTENCIA_COPY[lang];
    const [step, setStep] = useState<'ask' | 'why' | 'si' | 'no'>('ask');
    const [motivo, setMotivo] = useState('');
    const [nota, setNota] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(false);

    async function send(asistio: boolean) {
        setBusy(true);
        setError(false);
        const res = await fetch(`/api/reserva/${encodeURIComponent(token)}/asistencia`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ asistio, motivo, nota }) }).catch(() => null);
        setBusy(false);
        if (res?.ok) setStep(asistio ? 'si' : 'no');
        else setError(true);
    }

    const primary = 'flex-1 rounded-xl bg-[#C12909] px-4 py-3.5 font-bold text-white disabled:opacity-60';
    const secondary = 'flex-1 rounded-xl border border-[#E6EBF5] px-4 py-3.5 font-semibold text-[#0A1330] disabled:opacity-60';
    return (
        <section id="asistencia" className="px-6 pt-6 text-[#0A1330]">
            <div className="space-y-3 rounded-xl border border-[#E6EBF5] bg-[#F4F7FD] p-4">
                {(step === 'ask' || step === 'why') && <h2 className="text-lg font-bold">{step === 'ask' ? t.pregunta : t.porque}</h2>}
                {step === 'ask' && (
                    <div className="flex gap-2">
                        <button onClick={() => send(true)} disabled={busy} className={primary}>{t.si}</button>
                        <button onClick={() => setStep('why')} disabled={busy} className={secondary}>{t.no}</button>
                    </div>
                )}
                {step === 'why' && (
                    <>
                        {MOTIVOS.map((m) => (
                            <label key={m} className="flex min-h-11 items-center gap-3 text-base">
                                <input type="radio" name="motivo" value={m} checked={motivo === m} onChange={() => setMotivo(m)} className="size-5 accent-[#C12909]" />
                                {t.motivos[m]}
                            </label>
                        ))}
                        <textarea value={nota} onChange={(e) => setNota(e.target.value)} maxLength={500} aria-label={t.nota} placeholder={t.nota} className="w-full rounded-xl border border-[#E6EBF5] bg-white p-3 text-base" rows={3} />
                        <button onClick={() => send(false)} disabled={busy || !motivo} className={`w-full ${primary}`}>{t.enviar}</button>
                    </>
                )}
                {(step === 'si' || step === 'no') && <p role="status" className="font-semibold">{step === 'si' ? t.graciasSi : t.graciasNo}</p>}
                {step === 'no' && wa && <a href={wa} className="block rounded-xl border border-[#E6EBF5] bg-white px-4 py-3.5 text-center font-semibold">{t.wa}</a>}
                {error && <p role="alert" className="text-sm font-semibold text-[#C12909]">{t.error}</p>}
            </div>
        </section>
    );
}
