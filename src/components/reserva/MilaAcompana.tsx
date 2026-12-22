import type { FichaLang } from '@/ficha/lib/model';
import type { AdvisorLinkView } from '@/ficha/lib/panel-view';

// REQ-11760: solo lo que Mila hace hoy: dudas del tour (ver_viaje) y atención con folio (consultar_reserva, gestionar_reserva).
const COPY: Record<FichaLang, { title: string; text: string; ready: string }> = {
    es: { title: 'Mila te acompaña en esta reserva', text: 'Asistente con IA por WhatsApp: resuelve tus dudas del tour y, con tu folio, te atiende también después de reservar.', ready: 'Tu mensaje ya lleva lo que elegiste aquí.' },
    en: { title: 'Mila is with you on this booking', text: 'AI assistant on WhatsApp: she answers your questions about the tour and, with your reference, keeps helping after you book.', ready: 'Your message already includes what you chose here.' },
    pt: { title: 'A Mila acompanha você nesta reserva', text: 'Assistente com IA no WhatsApp: tira suas dúvidas do tour e, com seu código, também atende você depois de reservar.', ready: 'Sua mensagem já leva o que você escolheu aqui.' },
    fr: { title: 'Mila vous accompagne pour cette réservation', text: "Assistante IA sur WhatsApp : elle répond à vos questions sur la visite et, avec votre référence, vous aide aussi après la réservation.", ready: 'Votre message contient déjà ce que vous avez choisi ici.' },
    de: { title: 'Mila begleitet Sie bei dieser Buchung', text: 'KI-Assistentin auf WhatsApp: Sie beantwortet Ihre Fragen zur Tour und hilft Ihnen mit Ihrer Buchungsnummer auch nach der Buchung.', ready: 'Ihre Nachricht enthält bereits Ihre Auswahl.' },
    it: { title: 'Mila ti accompagna in questa prenotazione', text: 'Assistente con IA su WhatsApp: risponde ai tuoi dubbi sul tour e, con il tuo codice, ti segue anche dopo la prenotazione.', ready: 'Il tuo messaggio contiene già ciò che hai scelto qui.' },
};

/** REQ-11760 · Mila arriba de cada paso de la reserva. Toda la tarjeta es la liga; recibe solo la vista (ISP) y no pinta nada si la ayuda no es Mila. */
export function MilaAcompana({ view, lang }: { view: AdvisorLinkView | null; lang: FichaLang }) {
    if (view?.kind !== 'mila') return null;
    const c = COPY[lang] ?? COPY.es;
    return (
        <a data-ayuda="mila" href={view.href} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 rounded-2xl border border-[#EAF54F]/60 bg-[#EAF54F]/10 p-4 text-white transition-colors hover:bg-[#EAF54F]/20">
            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EAF54F] text-[#0A1330]">
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6"><path d="M10 3.5 11.6 8.4 16.5 10 11.6 11.6 10 16.5 8.4 11.6 3.5 10 8.4 8.4Z" /><path d="M18 14.5 18.8 16.7 21 17.5 18.8 18.3 18 20.5 17.2 18.3 15 17.5 17.2 16.7Z" /></svg>
            </span>
            <span className="min-w-0">
                <span className="block font-display font-bold leading-tight">{c.title}</span>
                <span className="mt-1 block text-sm text-white/85">{c.text}</span>
                <span className="mt-1 hidden text-sm text-white/85 md:block">{c.ready}</span>
                <span className="mt-2 block text-sm font-semibold text-[#EAF54F] underline underline-offset-4">{view.cta} <span aria-hidden="true">→</span></span>
            </span>
        </a>
    );
}
