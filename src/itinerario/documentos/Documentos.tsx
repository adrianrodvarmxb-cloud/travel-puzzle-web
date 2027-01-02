'use client';
import { useCallback, useEffect, useState } from 'react';
import type { DetalleLang } from '@/acompanamiento/lib/detalle';
import { pedir } from '@/lib/pedir';
import { TEXTOS_DOCUMENTOS } from './lib/textos';
import type { Documento } from './repo';

/** REQ-12504: boletos y seguro del viajero; solo los ve el dueño del itinerario. */
export function Documentos({ folio, lang }: { folio: string; lang: DetalleLang }) {
    const t = TEXTOS_DOCUMENTOS[lang];
    const url = `/api/itinerario/${encodeURIComponent(folio)}/documentos`;
    const [docs, setDocs] = useState<Documento[]>([]);
    const [msg, setMsg] = useState('');
    const [busy, setBusy] = useState(false);
    const cargar = useCallback(async () => {
        const r = await pedir<{ documentos: Documento[] }>(url);
        if (r.ok) setDocs(r.data.documentos ?? []);
    }, [url]);
    useEffect(() => { void cargar(); }, [cargar]);
    async function subir(form: HTMLFormElement) {
        setBusy(true);
        const r = await pedir<{ error: keyof typeof t.error }>(url, { method: 'POST', body: new FormData(form) });
        setMsg(r.ok ? '' : t.error[r.data.error ?? 'otro'] ?? t.error.otro);
        if (r.ok) form.reset();
        await cargar();
        setBusy(false);
    }
    async function borrar(id: string) {
        if (!confirm(t.seguro)) return;
        await pedir(`${url}?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
        await cargar();
    }
    return (
        <section className="it-herramientas" aria-labelledby="it-docs">
            <h2 id="it-docs">{t.titulo}</h2>
            <p className="it-gray">{t.ayuda}</p>
            {docs.length ? (
                <ul style={{ listStyle: 'none', padding: 0 }}>
                    {docs.map((d) => (
                        <li key={d.id} style={{ display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #e5e7f0' }}>
                            <a href={`${url}?id=${encodeURIComponent(d.id)}`} style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', padding: '12px 0', textAlign: 'left', textDecoration: 'underline' }}>{d.nombre}</a>
                            <button type="button" onClick={() => borrar(d.id)} aria-label={`${t.borrar} ${d.nombre}`} style={{ minHeight: 44, minWidth: 44, textDecoration: 'underline' }}>{t.borrar}</button>
                        </li>
                    ))}
                </ul>
            ) : <p className="it-gray">{t.vacio}</p>}
            <form onSubmit={(e) => { e.preventDefault(); void subir(e.currentTarget); }} style={{ display: 'grid', gap: 12, justifyItems: 'center' }}>
                <input type="file" name="archivo" required accept="application/pdf,image/jpeg,image/png" aria-label={t.subir} />
                <label style={{ minHeight: 44 }}><input type="checkbox" name="acepto" value="si" required /> {t.acepto} <a href="/privacidad" style={{ textDecoration: 'underline' }}>{t.privacidad}</a></label>
                <button type="submit" className="it-ghost" disabled={busy}>{t.subir}</button>
                <p role="status">{msg}</p>
            </form>
        </section>
    );
}
