'use client';

import { useState } from 'react';

/**
 * Botón de cancelar con confirmación (Freetour solo pide que el cliente confirme su intención).
 * REQ-934: en tours de pago, `confirmNotice` (calculado en el servidor) dice antes de confirmar si hay reembolso.
 */
const ES_UI = { btn: 'Cancelar mi reserva', sure: '¿Seguro que quieres cancelar? Tu lugar se libera para otro viajero y no se puede deshacer.', yes: 'Sí, cancelar →', sending: 'Cancelando…', no: 'No, conservarla', done: 'Listo, tu reserva quedó cancelada.', requested: 'Recibimos tu cancelación. Nuestro equipo la confirma y te avisamos por correo.', error: 'No pudimos cancelar en este momento. Intenta de nuevo o escríbenos por WhatsApp.' };

// REQ-10604: `ui` trae los textos en el idioma de la página (por omisión, español).
export function CancelBooking({ token, confirmNotice = null, ui = ES_UI }: { token: string; confirmNotice?: string | null; ui?: typeof ES_UI }) {
    const [step, setStep] = useState<'idle' | 'confirm' | 'sending' | 'done' | 'requested' | 'error'>('idle');

    async function cancel() {
        setStep('sending');
        const res = await fetch(`/api/reserva/${encodeURIComponent(token)}/cancelar`, { method: 'POST' }).catch(() => null);
        const body = res ? await res.json().catch(() => null) : null;
        // REQ-017: si el proveedor no la aceptó en línea, nuestro equipo la termina y se avisa por correo.
        const next = res?.ok ? (body?.result === 'requested' ? 'requested' : 'done') : 'error';
        setStep(next);
        if (res?.ok) setTimeout(() => window.location.reload(), 2500);
    }

    if (step === 'requested') {
        return <p role="status" className="rounded-xl border border-[#E6EBF5] bg-[#F4F7FD] p-4 text-sm font-semibold text-[#0A1330]">{ui.requested}</p>;
    }
    if (step === 'done') {
        return <p role="status" className="rounded-xl border border-[#E6EBF5] bg-[#F4F7FD] p-4 text-sm font-semibold text-[#0A1330]">{ui.done}</p>;
    }

    return (
        <div className="space-y-3">
            {step === 'idle' && (
                <button onClick={() => setStep('confirm')} className="w-full rounded-xl border border-[#C12909] px-5 py-3.5 font-semibold text-[#C12909] hover:bg-[#C12909] hover:text-white">
                    {ui.btn}
                </button>
            )}
            {(step === 'confirm' || step === 'sending') && (
                <div className="rounded-xl border border-[#E6EBF5] border-l-4 border-l-[#C12909] bg-white p-4">
                    {confirmNotice && <p data-testid="cancel-refund-rule" className="mb-2 text-sm font-semibold text-[#0A1330]">{confirmNotice}</p>}
                    <p className="text-sm text-[#0A1330]">{ui.sure}</p>
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                        <button onClick={cancel} disabled={step === 'sending'} className="flex-1 rounded-xl bg-[#C12909] px-4 py-3.5 font-bold text-white disabled:opacity-60">
                            {step === 'sending' ? ui.sending : ui.yes}
                        </button>
                        <button onClick={() => setStep('idle')} disabled={step === 'sending'} className="flex-1 rounded-xl border border-[#E6EBF5] px-4 py-3.5 font-semibold text-[#0A1330]">
                            {ui.no}
                        </button>
                    </div>
                </div>
            )}
            {step === 'error' && (
                <p role="alert" className="text-sm text-[#C12909]">{ui.error}</p>
            )}
        </div>
    );
}
