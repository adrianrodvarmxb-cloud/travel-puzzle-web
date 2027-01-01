'use client';
import { useEffect, useState } from 'react';
import type { DetalleLang } from '@/acompanamiento/lib/detalle';
import type { Escena } from './lib/guion';

// [título, botón, creando, descargar, no se pudo]
const T: Record<DetalleLang, [string, string, string, string, string]> = {
    es: ['Video de tu viaje', 'Crear video', 'Creando el video, no cierres esta página', 'Descargar video', 'Tu navegador no pudo crear el video.'],
    en: ['Your trip video', 'Create video', 'Creating your video, keep this page open', 'Download video', 'Your browser could not create the video.'],
    pt: ['Vídeo da sua viagem', 'Criar vídeo', 'Criando o vídeo, não feche a página', 'Baixar vídeo', 'Seu navegador não conseguiu criar o vídeo.'],
    fr: ['La vidéo de votre voyage', 'Créer la vidéo', 'Création en cours, gardez la page ouverte', 'Télécharger la vidéo', 'Votre navigateur n’a pas pu créer la vidéo.'],
    de: ['Dein Reisevideo', 'Video erstellen', 'Video wird erstellt, Seite offen lassen', 'Video herunterladen', 'Dein Browser konnte das Video nicht erstellen.'],
    it: ['Il video del tuo viaggio', 'Crea video', 'Creazione in corso, non chiudere la pagina', 'Scarica video', 'Il tuo browser non è riuscito a creare il video.'],
};
const W = 720, H = 1280, SEGUNDOS = 2.5;

const imagen = (src: string) => new Promise<HTMLImageElement | null>((ok) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = src;
});

// REQ-12508: se arma en el teléfono del viajero; nada sale del aparato.
async function grabar(escenas: readonly Escena[]): Promise<Blob> {
    const fotos = (await Promise.all(escenas.map(async (e) => ({ e, img: await imagen(e.foto) })))).filter((x) => x.img);
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const ctx = canvas.getContext('2d')!;
    const tipo = ['video/mp4', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    if (!fotos.length || !tipo) throw new Error('sin soporte');
    const grabadora = new MediaRecorder(canvas.captureStream(30), { mimeType: tipo });
    const partes: Blob[] = [];
    grabadora.ondataavailable = (ev) => partes.push(ev.data);
    const fin = new Promise<void>((ok) => { grabadora.onstop = () => ok(); });
    grabadora.start();
    for (const { e, img } of fotos) {
        const inicio = performance.now();
        for (let t = 0; t < 1; t = (performance.now() - inicio) / (SEGUNDOS * 1000)) {
            const s = Math.max(W / img!.width, H / img!.height) * (1 + 0.08 * t);
            ctx.drawImage(img!, (W - img!.width * s) / 2, (H - img!.height * s) / 2, img!.width * s, img!.height * s);
            ctx.fillStyle = 'rgba(0,0,0,.55)';
            ctx.fillRect(0, H - 250, W, 250);
            ctx.fillStyle = '#fff';
            ctx.font = '600 40px sans-serif';
            ctx.fillText(e.titulo, 40, H - 160, W - 80);
            ctx.font = '30px sans-serif';
            ctx.fillText(e.fecha, 40, H - 105, W - 80);
            ctx.font = '22px sans-serif';
            ctx.fillText([e.credito, 'travelpuzzle.com.mx'].filter(Boolean).join(' · '), 40, H - 45, W - 80);
            await new Promise(requestAnimationFrame);
        }
    }
    grabadora.stop();
    await fin;
    return new Blob(partes, { type: tipo });
}

export function Video({ escenas, lang }: { escenas: Escena[]; lang: DetalleLang }) {
    const t = T[lang];
    const [url, setUrl] = useState<{ href: string; ext: string } | null>(null);
    const [estado, setEstado] = useState<'' | 'creando' | 'error'>('');
    useEffect(() => () => { if (url) URL.revokeObjectURL(url.href); }, [url]);
    async function crear() {
        setEstado('creando');
        try {
            const blob = await grabar(escenas);
            setUrl({ href: URL.createObjectURL(blob), ext: blob.type.includes('mp4') ? 'mp4' : 'webm' });
            setEstado('');
        } catch {
            setEstado('error');
        }
    }
    if (!escenas.length) return null;
    return (
        <section className="it-herramientas" aria-labelledby="it-video">
            <h2 id="it-video">{t[0]}</h2>
            {url
                ? <><video src={url.href} controls playsInline style={{ width: '100%', maxWidth: 320 }} /><p><a className="it-ghost" href={url.href} download={`travel-puzzle.${url.ext}`}>{t[3]}</a></p></>
                : <button type="button" className="it-ghost" disabled={estado === 'creando'} onClick={crear}>{t[1]}</button>}
            <p role="status">{estado === 'creando' ? t[2] : estado === 'error' ? t[4] : ''}</p>
        </section>
    );
}
