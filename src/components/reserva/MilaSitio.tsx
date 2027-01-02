'use client';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AVISO, milaSitioVisible, rutaConMila } from '@/booking/lib/mila-sitio-reglas';
import type { FichaUnicaMode } from '@/ficha/lib/flags';
import { useLanguage } from '@/lib/language-context';
import { MilaIcono } from './MilaAcompana';
import type { MilaChatProps } from './MilaChat';
import { useOfrecerAyuda } from './useOfrecerAyuda';

// La ventana se baja hasta que alguien la pide: no pesa en la carga de cada página.
const MilaChat = dynamic(() => import('./MilaChat').then((m) => m.MilaChat), { ssr: false });

/** REQ-12512, REQ-12513 · Mila en todas las secciones: su botón ocupa el lugar de la burbuja de WhatsApp, que queda dentro de la ventana. */
export function MilaSitio({ modo }: { modo: FichaUnicaMode }) {
    const ruta = usePathname() ?? '/';
    const { language } = useLanguage();
    const [visible, setVisible] = useState(false);
    const [datos, setDatos] = useState<(MilaChatProps & { ruta: string; toque: number }) | null>(null);
    useEffect(() => setVisible(milaSitioVisible(modo, window.location.hostname)), [modo]);
    const activo = visible && rutaConMila(ruta);
    const { ofrece, callar } = useOfrecerAyuda(ruta, activo);
    if (!activo) return null;
    const t = AVISO[language] ?? AVISO.es;

    const abrir = async () => {
        callar();
        const r = await fetch(`/api/reserva/mila/sitio?ruta=${encodeURIComponent(ruta)}&lang=${language}`).catch(() => null);
        if (!r?.ok) return; // sin datos no hay ventana; el botón se puede volver a tocar
        const d = (await r.json()) as Omit<MilaChatProps, 'resumen'>;
        setDatos((antes) => ({ ...d, resumen: '', ruta, toque: (antes?.toque ?? 0) + 1 }));
    };

    return (
        <div data-mila-sitio className="md:[body:has([data-aviso=cookies])_&]:hidden [body:has([data-menu-open])_&]:hidden">
            <button type="button" aria-label={t.boton} title={t.boton} aria-haspopup="dialog" onClick={() => void abrir()} className="fixed right-16 top-[10px] z-50 rounded-full shadow-[0_8px_24px_rgba(10,19,48,0.35)] transition-transform hover:scale-105 [body:has([data-mila-chat][open])_&]:invisible md:bottom-5 md:right-5 md:top-auto md:scale-125">
                <MilaIcono />
            </button>
            {ofrece && (
                <div role="status" className="fixed right-[112px] top-2 z-50 flex max-w-[calc(100vw-184px)] items-center gap-1 md:max-w-none rounded-full border border-[#EAF54F]/60 bg-[#0F1A40] py-1 pl-1 pr-1 text-white shadow-2xl md:bottom-24 md:right-5 md:top-auto">
                    <button type="button" onClick={() => void abrir()} className="min-h-11 rounded-full px-3 text-left text-sm font-semibold leading-tight hover:bg-white/10">{t.ofrece}</button>
                    <button type="button" aria-label={t.cerrar} onClick={callar} className="flex h-11 w-11 items-center justify-center rounded-full text-xl hover:bg-white/10"><span aria-hidden="true">×</span></button>
                </div>
            )}
            {datos?.ruta === ruta && <MilaChat key={datos.toque} {...datos} abrirAlMontar clave="sitio" />}
        </div>
    );
}
