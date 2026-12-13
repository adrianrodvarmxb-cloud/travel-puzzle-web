'use client';

import { useState } from 'react';

// REQ-11405: textos en español (como hoy) y en inglés (viajeros que reservaron en inglés).
const COPY = {
  es: {
    labels: ['Malo', 'Regular', 'Bueno', 'Muy bueno', 'Excelente'], thanks: '¡Gracias por tu reseña!',
    sorry: 'Sentimos que no haya sido perfecto. Un asesor te escribirá para saber qué pasó.', helps: 'Tu opinión ayuda a otros viajeros a elegir su próxima experiencia.',
    whatsapp: 'Contarnos por WhatsApp', stars: '1. Tus estrellas', rating: 'Calificación', text: '2. Tu reseña (opcional)',
    placeholder: '¿Qué te gustó del guía, del recorrido, de la ciudad? ¿Qué le recomendarías a otro viajero?',
    consent: 'Acepto que Travel Puzzle publique mi reseña en su sitio como', error: 'No pudimos guardar tu reseña. Intenta de nuevo en un momento.',
    sending: 'Enviando…', send: 'Enviar reseña →',
  },
  en: {
    labels: ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'], thanks: 'Thank you for your review!',
    sorry: "We're sorry it wasn't perfect. An advisor will write to you to find out what happened.", helps: 'Your feedback helps other travelers choose their next experience.',
    whatsapp: 'Tell us on WhatsApp', stars: '1. Your stars', rating: 'Rating', text: '2. Your review (optional)',
    placeholder: 'What did you like about the guide, the itinerary, the places? What would you tell another traveler?',
    consent: 'I agree that Travel Puzzle may publish my review on its site as', error: "We couldn't save your review. Please try again in a moment.",
    sending: 'Sending…', send: 'Send review →',
  },
} as const;

interface ReviewFormProps {
  /** Token privado de la reserva (FREETOUR). Con `body`, no se usa. */
  token?: string;
  /** REQ-11405: a dónde se manda y qué identifica la reserva (viajes: enlace firmado). Sin ellos, como hoy. */
  endpoint?: string;
  body?: Record<string, string | number>;
  lang?: 'es' | 'en';
  initialRate: number | null;
  initialContent?: string;
  displayName: string;
  whatsappUrl?: string | null;
}

/** Formulario de reseña: estrellas, texto opcional y permiso para publicar como "Ana G.". */
export function ReviewForm({ token, endpoint = '/api/reviews', body, lang = 'es', initialRate, initialContent = '', displayName, whatsappUrl }: ReviewFormProps) {
  const t = COPY[lang];
  const [rate, setRate] = useState<number | null>(initialRate);
  const [content, setContent] = useState(initialContent);
  const [consent, setConsent] = useState(true);
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rate) return;
    setState('sending');
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...(body ?? { token }), rate, content, consent }),
    }).catch(() => null);
    setState(res?.ok ? 'done' : 'error');
  };

  if (state === 'done') {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center">
        <p className="font-display text-2xl font-bold text-white">{t.thanks}</p>
        <p className="mt-2 text-[#A9B6D6]">
          {rate && rate <= 3
            ? t.sorry
            : t.helps}
        </p>
        {rate && rate <= 3 && whatsappUrl && (
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="mt-5 inline-block rounded-full bg-[#EAF54F] px-5 py-3 font-semibold text-[#0A1330]">
            {t.whatsapp}
          </a>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <fieldset>
        <legend className="font-data mb-3 text-xs uppercase tracking-[0.25em] text-[#008DFF]">{t.stars}</legend>
        <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label={t.rating}>
          {[1, 2, 3, 4, 5].map((n) => {
            const on = rate !== null && n <= rate;
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rate === n}
                onClick={() => setRate(n)}
                className={`rounded-xl border py-3 text-center transition-colors ${rate === n ? 'border-[#EAF54F] bg-[#EAF54F]/10' : 'border-white/15 hover:border-white/40'}`}
              >
                <span className={`block text-2xl leading-none ${on ? 'text-[#F5B301]' : 'text-white/25'}`}>★</span>
                <span className="font-data mt-1.5 block text-[10px] uppercase tracking-wider text-[#A9B6D6]">{t.labels[n - 1]}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <label className="block">
        <span className="font-data mb-3 block text-xs uppercase tracking-[0.25em] text-[#008DFF]">{t.text}</span>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value.slice(0, 2000))}
          rows={5}
          placeholder={t.placeholder}
          className="w-full rounded-2xl border border-white/15 bg-white/5 p-4 text-base text-white placeholder:text-[#7F8DB0] focus:border-[#008DFF] focus:outline-none focus:ring-2 focus:ring-[#008DFF]/40"
        />
        <span className="mt-1 block text-right text-xs text-[#7F8DB0]">{content.length}/2000</span>
      </label>

      <label className="flex items-start gap-3 text-sm text-[#D5DCEE]">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-4 w-4 accent-[#008DFF]" />
        <span>{t.consent} <strong className="text-white">{displayName}</strong></span>
      </label>

      {state === 'error' && <p className="rounded-xl border border-[#C12909]/50 bg-[#C12909]/10 px-4 py-3 text-sm text-white">{t.error}</p>}

      <button type="submit" disabled={!rate || state === 'sending'} className="w-full rounded-xl bg-[#C12909] px-6 py-4 text-lg font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40">
        {state === 'sending' ? t.sending : t.send}
      </button>
    </form>
  );
}
