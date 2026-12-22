import type React from 'react';
import type { FichaLang } from '@/ficha/lib/model';
import type { AdvisorLinkView } from '@/ficha/lib/panel-view';

// REQ-11760: solo lo que Mila hace hoy: dudas del tour (ver_viaje) y atención con folio (consultar_reserva, gestionar_reserva).
const COPY: Record<FichaLang, { title: string; text: string; ready: string }> = {
    es: { title: 'Mila te acompaña en esta reserva', text: 'Asistente con IA en WhatsApp: resuelve tus dudas antes y después de reservar.', ready: 'Tu compra sigue abierta aquí.' },
    en: { title: 'Mila is with you on this booking', text: 'AI assistant on WhatsApp: she answers your questions before and after you book.', ready: 'Your booking stays open here.' },
    pt: { title: 'A Mila acompanha você nesta reserva', text: 'Assistente com IA no WhatsApp: tira suas dúvidas antes e depois de reservar.', ready: 'Sua compra continua aberta aqui.' },
    fr: { title: 'Mila vous accompagne pour cette réservation', text: 'Assistante IA sur WhatsApp : elle répond à vos questions avant et après la réservation.', ready: 'Votre réservation reste ouverte ici.' },
    de: { title: 'Mila begleitet Sie bei dieser Buchung', text: 'KI-Assistentin auf WhatsApp: beantwortet Ihre Fragen vor und nach der Buchung.', ready: 'Ihre Buchung bleibt hier geöffnet.' },
    it: { title: 'Mila ti accompagna in questa prenotazione', text: 'Assistente con IA su WhatsApp: risponde ai tuoi dubbi prima e dopo la prenotazione.', ready: 'Il tuo acquisto resta aperto qui.' },
};

export const MILA_TARJETA = 'flex w-full items-start gap-3 rounded-2xl border border-[#EAF54F]/60 bg-[#EAF54F]/10 p-3 md:p-4 text-left text-white transition-colors hover:bg-[#EAF54F]/20';

export function MilaIcono() {
    return (
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EAF54F] text-[#0A1330]">
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6"><path d="M10 3.5 11.6 8.4 16.5 10 11.6 11.6 10 16.5 8.4 11.6 3.5 10 8.4 8.4Z" /><path d="M18 14.5 18.8 16.7 21 17.5 18.8 18.3 18 20.5 17.2 18.3 15 17.5 17.2 16.7Z" /></svg>
        </span>
    );
}

/** Contenido de la tarjeta; quien la usa pone la liga (WhatsApp) o el botón (plática en la página). */
export function MilaTarjeta({ title, text, ready, cta }: { title: string; text: string; ready?: string; cta: React.ReactNode }) {
    return (
        <>
            <MilaIcono />
            <span className="min-w-0">
                <span className="block font-display font-bold leading-tight">{title}</span>
                <span className="mt-1 block text-sm text-white/85">{text}</span>
                {ready && <span className="block text-sm font-semibold">{ready}</span>}
                <span className="mt-2 block text-sm font-semibold text-[#EAF54F] underline underline-offset-4">{cta}</span>
            </span>
        </>
    );
}

/** REQ-11760 · Mila arriba de cada paso de la reserva. Toda la tarjeta es la liga; recibe solo la vista (ISP) y no pinta nada si la ayuda no es Mila. */
export function MilaAcompana({ view, lang }: { view: AdvisorLinkView | null; lang: FichaLang }) {
    if (view?.kind !== 'mila') return null;
    return (
        <a data-ayuda="mila" href={view.href} target="_blank" rel="noopener noreferrer" className={MILA_TARJETA}>
            <MilaTarjeta {...(COPY[lang] ?? COPY.es)} cta={<>{view.cta} <span aria-hidden="true">→</span></>} />
        </a>
    );
}
