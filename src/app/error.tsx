'use client';
import { useEffect } from 'react';
import { reportClientError } from '@/ops/reportClientError';
import { WHATSAPP_NUMBER } from '@/search/lib/suggest-copy';
import { reloadOnChunkError } from '@/ops/lib/chunk-reload';
import { Navbar } from '@/components/layout/Navbar';
/** INC-003 (regla 7): si una página falla, se avisa y se puede reintentar; nunca pantalla en blanco. */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportClientError(error, 'page', error.digest), [error]); // REQ-221
  useEffect(() => reloadOnChunkError(error), [error]); // REQ-11934
  return (
    <>
    {/* REQ-062: header del sitio también en la pantalla de error */}
    <Navbar />
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-bold">Algo tardó más de lo normal</h1>
      <p className="text-slate-600">Danos unos segundos y vuelve a intentarlo. Si sigue, escríbenos por WhatsApp y te ayudamos.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <button onClick={() => reset()} className="rounded-xl bg-orange-700 px-5 py-3 font-semibold text-white">Reintentar</button>
        {/* REQ-12271 */}
        <a href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noopener noreferrer" className="rounded-xl border px-5 py-3 font-semibold">WhatsApp</a>
        <a href="/" className="rounded-xl border px-5 py-3 font-semibold">Ir al inicio</a>
      </div>
    </main>
    </>
  );
}
