'use client';

import { useEffect, useState } from 'react';
import { alternarFavorito, enlaceConEleccion, leerFavoritos, urlWhatsapp } from '@/ficha/lib/compartir';
import { useOptionalLanguage } from '@/lib/language-context';
import { leerEleccion } from '@/trips/eleccion';

const CLAVE = 'tp-favoritos';
const TEXTOS = {
    es: { wa: 'Compartir por WhatsApp', copiar: 'Copiar enlace', copiado: 'Enlace copiado', guardar: 'Guardar', guardado: 'Guardado' },
    en: { wa: 'Share on WhatsApp', copiar: 'Copy link', copiado: 'Link copied', guardar: 'Save', guardado: 'Saved' },
    pt: { wa: 'Compartilhar no WhatsApp', copiar: 'Copiar link', copiado: 'Link copiado', guardar: 'Salvar', guardado: 'Salvo' },
    fr: { wa: 'Partager sur WhatsApp', copiar: 'Copier le lien', copiado: 'Lien copié', guardar: 'Enregistrer', guardado: 'Enregistré' },
    it: { wa: 'Condividi su WhatsApp', copiar: 'Copia link', copiado: 'Link copiato', guardar: 'Salva', guardado: 'Salvato' },
    de: { wa: 'Per WhatsApp teilen', copiar: 'Link kopieren', copiado: 'Link kopiert', guardar: 'Merken', guardado: 'Gemerkt' },
};
const BOTON = 'min-h-11 rounded-lg border border-white/20 px-4 text-sm font-semibold text-white';

// REQ-10930
export function CompartirGuardar() {
    const idioma = useOptionalLanguage()?.language ?? 'es';
    const t = TEXTOS[idioma as keyof typeof TEXTOS] ?? TEXTOS.en;
    const [copiado, setCopiado] = useState(false);
    const [guardado, setGuardado] = useState(false);

    useEffect(() => {
        try { setGuardado(leerFavoritos(localStorage.getItem(CLAVE)).includes(location.pathname)); } catch { /* sin almacenamiento */ }
    }, []);

    // El enlace se arma al tocar, con lo elegido en el panel en ese momento.
    const enlace = () => enlaceConEleccion(location.href, leerEleccion());
    const compartir = () => window.open(urlWhatsapp(document.title, enlace()), '_blank', 'noopener');
    const copiar = () => navigator.clipboard?.writeText(enlace()).then(() => setCopiado(true), () => setCopiado(false));
    const guardar = () => {
        try {
            const lista = alternarFavorito(leerFavoritos(localStorage.getItem(CLAVE)), location.pathname);
            localStorage.setItem(CLAVE, JSON.stringify(lista));
            setGuardado(lista.includes(location.pathname));
        } catch { /* sin almacenamiento: el botón no cambia */ }
    };

    return (
        <div data-compartir className="mb-6 flex flex-wrap gap-2">
            <button type="button" className={BOTON} onClick={compartir}>{t.wa}</button>
            <button type="button" className={BOTON} onClick={copiar} aria-live="polite">{copiado ? t.copiado : t.copiar}</button>
            <button type="button" className={BOTON} onClick={guardar} aria-pressed={guardado}>{guardado ? t.guardado : t.guardar}</button>
        </div>
    );
}
