'use client';
import { useState, type ReactNode } from 'react';
import { GalleryViewer } from '@/components/trips/TripGallery';

/** REQ-10927: abre el visor al tocar (o activar con teclado) cualquier `[data-foto]` de la galería. */
export function GaleriaVisor({ images, title, children }: { images: { url: string; alt: string }[]; title: string; children: ReactNode }) {
    const [open, setOpen] = useState<number | null>(null);
    return (
        <>
            <div onClick={(e) => { const b = (e.target as HTMLElement).closest('[data-foto]'); if (b) setOpen(Number(b.getAttribute('data-foto'))); }}>{children}</div>
            {open !== null && <GalleryViewer images={images} title={title} start={open} onClose={() => setOpen(null)} />}
        </>
    );
}
