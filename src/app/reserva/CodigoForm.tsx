'use client';

import { useState } from 'react';

const CAMPO = 'min-h-11 w-full rounded-lg border border-gray-400 px-3';
const BOTON = 'min-h-11 w-full rounded-lg bg-[#D7263D] px-4 font-semibold text-white disabled:opacity-60';

// REQ-3405: primer paso folio, segundo código. Solo en español mientras esté apagada.
export function CodigoForm() {
    const [folio, setFolio] = useState('');
    const [codigo, setCodigo] = useState('');
    const [paso, setPaso] = useState<'folio' | 'codigo'>('folio');
    const [error, setError] = useState('');
    const [enviando, setEnviando] = useState(false);

    async function enviar(e: React.FormEvent) {
        e.preventDefault();
        setEnviando(true);
        setError('');
        try {
            const r = await fetch('/api/reserva/codigo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(paso === 'folio' ? { folio } : { folio, codigo }) });
            const d = (await r.json()) as { url?: string; error?: string };
            if (d.url) location.assign(d.url);
            else if (r.ok) setPaso('codigo');
            else setError(r.status === 401 ? 'El código no es correcto o ya venció.' : d.error ?? 'No se pudo. Intenta de nuevo.');
        } catch {
            setError('No se pudo. Revisa tu conexión e intenta de nuevo.');
        } finally {
            setEnviando(false);
        }
    }

    return (
        <form onSubmit={enviar} className="space-y-4">
            <label className="block">
                Folio de tu reserva
                <input className={CAMPO} value={folio} onChange={(e) => setFolio(e.target.value)} readOnly={paso === 'codigo'} required autoCapitalize="characters" />
            </label>
            {paso === 'codigo' && (
                <label className="block">
                    Código de 6 dígitos
                    <input className={CAMPO} value={codigo} onChange={(e) => setCodigo(e.target.value)} required inputMode="numeric" autoComplete="one-time-code" maxLength={6} />
                    <span className="text-sm">Si el folio es correcto, te llegó por WhatsApp. Vale 10 minutos.</span>
                </label>
            )}
            {error && <p role="alert">{error}</p>}
            <button type="submit" className={BOTON} disabled={enviando}>{paso === 'folio' ? 'Enviarme el código' : 'Entrar'}</button>
        </form>
    );
}
