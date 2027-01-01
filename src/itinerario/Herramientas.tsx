'use client';
/** REQ-12530: guardar PDF, instalar en el celular y copia sin internet. Los textos llegan del servidor. */
import { useEffect, useState } from "react";

type Instalable = Event & { prompt(): Promise<unknown> };

export function Herramientas({ pdf, instalar, ios, sinRed }: { pdf: string; instalar: string; ios: string; sinRed: string }) {
  const [evento, setEvento] = useState<Instalable | null>(null);
  const [esIos, setIos] = useState(false);
  useEffect(() => {
    navigator.serviceWorker?.register("/sw-itinerario.js", { scope: "/itinerario/" }).catch(() => {});
    setIos(/iPhone|iPad/.test(navigator.userAgent) && !window.matchMedia("(display-mode: standalone)").matches);
    const guardar = (e: Event) => { e.preventDefault(); setEvento(e as Instalable); };
    window.addEventListener("beforeinstallprompt", guardar);
    return () => window.removeEventListener("beforeinstallprompt", guardar);
  }, []);
  return (
    <div className="it-herramientas">
      <button type="button" className="it-ghost" onClick={() => window.print()}>{pdf}</button>
      {evento && <button type="button" className="it-ghost" onClick={() => { void evento.prompt(); setEvento(null); }}>{instalar}</button>}
      {esIos && <p className="it-gray">{ios}</p>}
      <p className="it-gray">{sinRed}</p>
    </div>
  );
}
